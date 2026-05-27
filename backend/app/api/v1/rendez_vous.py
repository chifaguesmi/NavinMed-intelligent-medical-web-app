from datetime import date, datetime, timezone
import uuid as uuid_lib

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from uuid import UUID
from pydantic import BaseModel  

from app.services.rdv_service import RDVService
from app.schemas.rendez_vous import (
    RendezVousCreate,
    RendezVousUpdate,
    RendezVousOut,
    RendezVousListOut,
    CreneauxLibresOut,
)
from app.repositories.rdv_repo import RdvRepo
from app.core.database import get_db
from app.api.v1.auth import require_role
from app.core.permissions import ensure_docteur_access, ensure_patient_access
from app.models.notification import Notification
from app.models.assistant import Assistant, StatutAssistant
from app.models.utilisateur import Utilisateur  # ✅ Pour récupérer le nom du docteur
from app.services.patient_auto_service import (
    creer_fiche_si_nouveau,
    supprimer_fiche_si_seul_rdv,
)
from app.services.sms import send_sms_cancellation  # ✅ Import SMS d'annulation (sms.py)


router = APIRouter(prefix="/rendez-vous", tags=["Rendez-Vous"])


# ── Schema annulation ──────────────────────────────────────────────────────────

class AnnulationRequest(BaseModel):  
    motif_annulation: str


def get_rdv_service() -> RDVService:
    return RDVService(RdvRepo())


def _assert_rdv_access(db: Session, svc: RDVService, rdv_id: str, current_user: dict):
    rdv = svc.get_rdv(db, rdv_id)
    ensure_docteur_access(current_user, rdv.docteur_id, db)
    return rdv


# ── Helper : créer une notification ───────────────────────────────────────────

def _create_notif(db: Session, recipient_id, message: str, type_: str):
    # ✅ CORRECTION : Utiliser datetime.now(timezone.utc) au lieu de date.today()
    db.add(Notification(
        id=uuid_lib.uuid4(),
        recipient_id=recipient_id,
        message=message,
        type=type_,
        date_envoi=datetime.now(timezone.utc),  # ✅ BON !
        lu=False,
    ))


# ── Créer un rendez-vous (médecin / assistant) ────────────────────────────────

@router.post("/", response_model=RendezVousOut)
def create_rendez_vous(
    payload: RendezVousCreate,
    db: Session = Depends(get_db),
    svc: RDVService = Depends(get_rdv_service),
    current_user: dict = Depends(require_role("ASSISTANT", "DOCTEUR")),
):
    ensure_docteur_access(current_user, payload.docteur_id, db)
    return svc.create_rdv(db, payload)


# ── Demande patient → notifier médecin + assistante ──────────────────────────

@router.post("/patient/demande", response_model=RendezVousOut)
def create_rendez_vous_by_patient(
    payload: RendezVousCreate,
    db: Session = Depends(get_db),
    svc: RDVService = Depends(get_rdv_service),
):
    payload.statut = "EN_ATTENTE"
    rdv = svc.create_rdv(db, payload)

    date_str = rdv.date_heure.strftime("%d/%m/%Y à %H:%M")
    message = (
        f"Nouvelle demande de rendez-vous de {rdv.patient_nom} "
        f"pour le {date_str}."
    )

    _create_notif(db, rdv.docteur_id, message, "NOUVELLE_DEMANDE_RDV")

    assistante = (
        db.query(Assistant)
        .filter(
            Assistant.doctor_related_id == rdv.docteur_id,
            Assistant.statut == StatutAssistant.ACTIF,
        )
        .first()
    )
    if assistante:
        _create_notif(db, assistante.id, message, "NOUVELLE_DEMANDE_RDV")

    db.commit()
    return rdv


# ── Rendez-vous d'un docteur ───────────────────────────────────────────────────

@router.get("/docteur/{docteur_id}", response_model=RendezVousListOut)
def get_rdvs_by_docteur(
    docteur_id: UUID,
    db: Session = Depends(get_db),
    svc: RDVService = Depends(get_rdv_service),
    current_user: dict = Depends(require_role("ASSISTANT", "DOCTEUR")),
):
    ensure_docteur_access(current_user, docteur_id, db)
    return {"items": svc.get_rdvs_by_docteur(db, str(docteur_id))}


# ── Rendez-vous d'un patient ───────────────────────────────────────────────────

@router.get("/patient/{patient_id}", response_model=RendezVousListOut)
def get_rdvs_by_patient(
    patient_id: UUID,
    db: Session = Depends(get_db),
    svc: RDVService = Depends(get_rdv_service),
    current_user: dict = Depends(require_role("ASSISTANT", "DOCTEUR")),
):
    ensure_patient_access(current_user, patient_id, db)
    return {"items": svc.get_rdvs_by_patient(db, str(patient_id))}


# ── Créneaux libres d'un docteur ───────────────────────────────────────────────

@router.get("/creneaux-libres/{docteur_id}", response_model=CreneauxLibresOut)
def get_creneaux_libres(
    docteur_id: UUID,
    date_cible: date,
    db: Session = Depends(get_db),
    svc: RDVService = Depends(get_rdv_service),
    current_user: dict = Depends(require_role("ASSISTANT", "DOCTEUR")),
):
    ensure_docteur_access(current_user, docteur_id, db)
    creneaux = svc.get_creneaux_libres(db, str(docteur_id), date_cible)
    return {
        "docteur_id": docteur_id,
        "date": str(date_cible),
        "creneaux_libres": creneaux,
    }

# ── Annuler via token (public) ─────────────────────────────────────────────────

@router.get("/info-token/{cancel_token}")
def get_rdv_info_by_token(
    cancel_token: str,
    db: Session = Depends(get_db),
    svc: RDVService = Depends(get_rdv_service),
):
    return svc.get_rdv_info_by_token(db, cancel_token)

@router.post("/annuler/{cancel_token}")
def annuler_par_token_disabled():
    raise HTTPException(
        status_code=403,
        detail="L'annulation en ligne n'est pas autorisée. Veuillez appeler l'assistante.",
    )

# ── Récupérer un rendez-vous ───────────────────────────────────────────────────

@router.get("/{rdv_id}", response_model=RendezVousOut)
def get_rendez_vous(
    rdv_id: str,
    db: Session = Depends(get_db),
    svc: RDVService = Depends(get_rdv_service),
    current_user: dict = Depends(require_role("ASSISTANT", "DOCTEUR")),
):
    return _assert_rdv_access(db, svc, rdv_id, current_user)


# ── Modifier un rendez-vous ────────────────────────────────────────────────────

@router.patch("/{rdv_id}", response_model=RendezVousOut)
def update_rendez_vous(
    rdv_id: str,
    payload: RendezVousUpdate,
    db: Session = Depends(get_db),
    svc: RDVService = Depends(get_rdv_service),
    current_user: dict = Depends(require_role("ASSISTANT", "DOCTEUR")),
):
    _assert_rdv_access(db, svc, rdv_id, current_user)
    return svc.update_rdv(db, rdv_id, payload)


# ── Changer le statut ─────────────────────────────────────────────────────────

@router.patch("/{rdv_id}/statut", response_model=RendezVousOut)
def update_statut(
    rdv_id: str,
    statut: str,
    annule_par: str = "assistant",
    motif: str | None = None,
    db: Session = Depends(get_db),
    svc: RDVService = Depends(get_rdv_service),
    current_user: dict = Depends(require_role("ASSISTANT", "DOCTEUR")),
):
    _assert_rdv_access(db, svc, rdv_id, current_user)

    rdv = svc.update_statut(db, rdv_id, statut)

    # ── Gestion fiche patient automatique ──
    if statut == "CONFIRME":
        creer_fiche_si_nouveau(db, rdv)

    if statut == "ANNULE":
        supprimer_fiche_si_seul_rdv(db, rdv)

    # Only run cancellation notification logic when the status is ANNULE.
    # For CONFIRME, RDVService already handles SMS/email confirmation.
    if statut == "ANNULE":
        date_str = rdv.date_heure.strftime("%d/%m/%Y à %H:%M")
        
        # ✅ Message simple avec date/heure du RDV
        message = f"Le rendez-vous de {rdv.patient_nom} du {date_str} a été annulé."

        _create_notif(
            db,
            rdv.docteur_id,
            message,
            "RDV_ANNULE",
        )

        if getattr(rdv, "assistant_id", None):
            _create_notif(
                db,
                rdv.assistant_id,
                message,
                "RDV_ANNULE",
            )

        # ✅ Envoyer SMS d'annulation au patient
        if rdv.patient_telephone:
            docteur = db.query(Utilisateur).filter(Utilisateur.id == rdv.docteur_id).first()
            nom_docteur = f"{docteur.prenom} {docteur.nom}" if docteur else "Votre médecin"
            
            send_sms_cancellation(
                telephone=rdv.patient_telephone,
                nom_patient=rdv.patient_nom,
                nom_docteur=nom_docteur,
                date_heure=date_str,
                telephone_contact=docteur.telephone if docteur else "",
                contact_label="l'assistante"
            )

        db.commit()
        # ✅ Pas de db.refresh(rdv) - rdv n'est plus dans la session après commit !

    return rdv


# ── Supprimer un rendez-vous ───────────────────────────────────────────────────

@router.delete("/{rdv_id}")
def delete_rendez_vous(
    rdv_id: str,
    db: Session = Depends(get_db),
    svc: RDVService = Depends(get_rdv_service),
    current_user: dict = Depends(require_role("ASSISTANT", "DOCTEUR")),
):
    _assert_rdv_access(db, svc, rdv_id, current_user)
    return svc.delete_rdv(db, rdv_id)