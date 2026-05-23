from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text
from uuid import UUID
from datetime import datetime, timezone
import logging

from app.core.database import get_db
from app.models.utilisateur import Utilisateur
from app.models.docteur import Docteur
from app.models.notification import Notification
from app.api.v1.auth import get_current_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/admin", tags=["Admin"])


# ── Dépendance Admin ───────────────────────────────────────────────────────────

def require_admin(current_user: dict = Depends(get_current_user)):
    if current_user.get("role", "").upper() != "ADMIN":
        raise HTTPException(status_code=403, detail="Accès réservé à l'administrateur.")
    return current_user


# ── GET /admin/utilisateurs ────────────────────────────────────────────────────

@router.get("/utilisateurs", summary="Lister tous les utilisateurs")
def get_all_utilisateurs(
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_admin),
):
    users = db.query(Utilisateur).all()
    return [{"id": u.id, "nom": u.nom, "prenom": u.prenom,
             "email": u.email, "role": u.role} for u in users]


# ── DELETE /admin/utilisateurs/{user_id} ──────────────────────────────────────

@router.delete("/utilisateurs/{user_id}", summary="Supprimer un utilisateur")
def delete_utilisateur(
    user_id: UUID,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_admin),
):
    uid = str(user_id)

    current_admin_id = str(
        current_user.get("user_id")
        or current_user.get("id")
        or current_user.get("sub")
        or ""
    )

    if current_admin_id == uid:
        raise HTTPException(
            status_code=400,
            detail="Vous ne pouvez pas supprimer votre propre compte admin.",
        )

    row = db.execute(
        text("SELECT role FROM utilisateurs WHERE id = :id"),
        {"id": uid},
    ).fetchone()

    if not row:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")

    role = str(row[0]).upper()

    def delete_assistant(aid: str) -> None:
        db.execute(text("DELETE FROM rendez_vous WHERE assistant_id = :id"), {"id": aid})
        db.execute(text("DELETE FROM messages WHERE sender_id = :id OR recipient_id = :id"), {"id": aid})
        db.execute(text("DELETE FROM notifications WHERE recipient_id = :id"), {"id": aid})
        db.execute(text("DELETE FROM assistants WHERE id = :id"), {"id": aid})
        db.execute(text("DELETE FROM utilisateurs WHERE id = :id"), {"id": aid})

    try:
        if role == "DOCTEUR":
            assistant_ids = [
                str(r[0])
                for r in db.execute(
                    text("SELECT id FROM assistants WHERE doctor_related_id = :id"),
                    {"id": uid},
                ).fetchall()
            ]

            for aid in assistant_ids:
                delete_assistant(aid)

            db.execute(text("DELETE FROM messages WHERE sender_id = :id OR recipient_id = :id"), {"id": uid})
            db.execute(text("DELETE FROM notifications WHERE recipient_id = :id"), {"id": uid})
            db.execute(text("DELETE FROM rendez_vous WHERE docteur_id = :id"), {"id": uid})
            db.execute(text("DELETE FROM notifications_sms WHERE docteur_id = :id"), {"id": uid})

            db.execute(text("""
                DELETE FROM rapport_medicaux
                WHERE consultation_id IN (
                    SELECT id FROM consultations WHERE docteur_id = :id
                )
            """), {"id": uid})

            db.execute(text("""
                DELETE FROM rapport_medicaux
                WHERE patient_id IN (
                    SELECT id FROM patients WHERE docteur_id = :id
                )
            """), {"id": uid})

            db.execute(text("""
                DELETE FROM documents
                WHERE consultation_id IN (
                    SELECT id FROM consultations WHERE docteur_id = :id
                )
            """), {"id": uid})

            db.execute(text("""
                DELETE FROM documents
                WHERE patient_id IN (
                    SELECT id FROM patients WHERE docteur_id = :id
                )
            """), {"id": uid})

            db.execute(text("""
                DELETE FROM ordonnance_lignes
                WHERE ordonnance_id IN (
                    SELECT id FROM ordonnances
                    WHERE docteur_id = :id
                       OR patient_id IN (
                            SELECT id FROM patients WHERE docteur_id = :id
                       )
                )
            """), {"id": uid})

            db.execute(text("""
                DELETE FROM ordonnances
                WHERE docteur_id = :id
                   OR patient_id IN (
                        SELECT id FROM patients WHERE docteur_id = :id
                   )
            """), {"id": uid})

            db.execute(text("DELETE FROM message_ai WHERE docteur_id = :id"), {"id": uid})

            db.execute(text("""
                DELETE FROM message_ai
                WHERE patient_id IN (
                    SELECT id FROM patients WHERE docteur_id = :id
                )
            """), {"id": uid})

            db.execute(text("""
                DELETE FROM dossiers_medical
                WHERE consultation_id IN (
                    SELECT id FROM consultations WHERE docteur_id = :id
                )
            """), {"id": uid})

            db.execute(text("DELETE FROM dossiers_medical WHERE docteur_id = :id"), {"id": uid})
            db.execute(text("DELETE FROM consultations WHERE docteur_id = :id"), {"id": uid})
            db.execute(text("DELETE FROM avis WHERE docteur_id = :id"), {"id": uid})
            db.execute(text("DELETE FROM patients WHERE docteur_id = :id"), {"id": uid})
            db.execute(text("DELETE FROM docteurs WHERE id = :id"), {"id": uid})
            db.execute(text("DELETE FROM utilisateurs WHERE id = :id"), {"id": uid})

        elif role == "ASSISTANT":
            delete_assistant(uid)

        else:
            db.execute(text("DELETE FROM messages WHERE sender_id = :id OR recipient_id = :id"), {"id": uid})
            db.execute(text("DELETE FROM notifications WHERE recipient_id = :id"), {"id": uid})
            db.execute(text("DELETE FROM utilisateurs WHERE id = :id"), {"id": uid})

        db.commit()
        return {"message": "Utilisateur supprimé avec succès."}

    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Erreur pendant la suppression de l'utilisateur: {str(exc)}",
        )




# ── GET /admin/demandes-medecins ───────────────────────────────────────────────

@router.get("/demandes-medecins", summary="Liste des médecins en attente de vérification")
def get_demandes_medecins(
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_admin),
):
    docteurs = db.query(Docteur).filter(Docteur.statut == "SUSPENDU").all()
    return [
        {
            "id":                 str(d.id),
            "nom":                d.nom,
            "prenom":             d.prenom,
            "email":              d.email,
            "specialite":         d.specialite,
            "rpps":               d.rpps,
            "hopital":            d.hopital,
            "addresse":           d.addresse,
            "telephone":          getattr(d, "telephone", None),
            "ordre":              d.ordre,
            "experience":         d.experience,
            "description":        d.description,
            "statut":             d.statut,
            "created_at":         str(d.created_at) if d.created_at else None,
            "doc_diplome":        d.doc_diplome,
            "doc_ordre_medecins": d.doc_ordre_medecins,
            "doc_passeport":      d.doc_passeport,
            "doc_justificatif":   d.doc_justificatif,
        }
        for d in docteurs
    ]


# ── POST /admin/accepter-medecin/{id} ─────────────────────────────────────────

@router.post("/accepter-medecin/{docteur_id}", summary="Accepter un médecin")
async def accepter_medecin(
    docteur_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_admin),
):
    from app.services.email_service import send_compte_accepte_email

    docteur = db.query(Docteur).filter(Docteur.id == docteur_id).first()
    if not docteur:
        raise HTTPException(status_code=404, detail="Médecin introuvable.")
    if docteur.statut != "SUSPENDU":
        raise HTTPException(status_code=400, detail="Ce médecin n'est pas en attente.")

    docteur.statut = "ACCEPTE"
    db.add(Notification(
        recipient_id=docteur.id,
        message="✅ Votre compte a été vérifié et activé par l'équipe NavinMed. Vous pouvez maintenant vous connecter.",
        type="COMPTE_ACCEPTE",
        date_envoi=datetime.now(timezone.utc),
        lu=False,
    ))
    db.commit()

    try:
        await send_compte_accepte_email(
            email=docteur.email,
            prenom=docteur.prenom,
            nom=docteur.nom,
        )
        logger.info(f"📧 Email acceptation envoyé à {docteur.email}")
    except Exception as e:
        logger.error(f"❌ Erreur envoi email acceptation : {e}")

    return {"message": f"Dr. {docteur.prenom} {docteur.nom} accepté avec succès."}


# ── DELETE /admin/rejeter-medecin/{id} ────────────────────────────────────────

@router.delete("/rejeter-medecin/{docteur_id}", summary="Rejeter et supprimer un médecin")
async def rejeter_medecin(
    docteur_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_admin),
):
    from app.services.email_service import send_compte_rejete_email

    docteur = db.query(Docteur).filter(Docteur.id == docteur_id).first()

    if not docteur:
        raise HTTPException(status_code=404, detail="Médecin introuvable.")

    email_doc = docteur.email
    prenom_doc = docteur.prenom
    nom_doc = docteur.nom
    nom_complet = f"Dr. {prenom_doc} {nom_doc}"

    try:
        db.execute(
            text("""
                DELETE FROM notifications
                WHERE recipient_id::text = :id
            """),
            {"id": docteur_id},
        )

        db.execute(
            text("""
                DELETE FROM messages
                WHERE sender_id::text = :id
                   OR recipient_id::text = :id
            """),
            {"id": docteur_id},
        )

        db.execute(
            text("""
                DELETE FROM docteurs
                WHERE id::text = :id
            """),
            {"id": docteur_id},
        )

        db.execute(
            text("""
                DELETE FROM utilisateurs
                WHERE id::text = :id
            """),
            {"id": docteur_id},
        )

        db.commit()

    except Exception as e:
        db.rollback()
        logger.error(f"Erreur rejet médecin {docteur_id}: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Erreur pendant le rejet du médecin: {str(e)}",
        )

    try:
        await send_compte_rejete_email(
            email=email_doc,
            prenom=prenom_doc,
            nom=nom_doc,
        )
        logger.info(f"Email rejet envoyé à {email_doc}")
    except Exception as e:
        logger.error(f"Erreur envoi email rejet : {e}")

    return {"message": f"{nom_complet} rejeté et supprimé de la plateforme."}

# ── GET /admin/stats-utilisateurs ─────────────────────────────────────────────

# ── GET /admin/stats ──────────────────────────────────────────────────────────

@router.get("/stats", summary="Statistiques générales")
def get_stats(
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_admin),
):
    from app.models.assistant import Assistant
    from app.models.patient import Patient

    total_docteurs = db.query(Docteur).count()
    total_assistants = db.query(Assistant).count()
    total_patients = db.query(Patient).count()

    docteurs_suspendus = (
        db.query(Docteur)
        .filter(Docteur.statut == "SUSPENDU")
        .count()
    )

    docteurs_acceptes = (
        db.query(Docteur)
        .filter(Docteur.statut == "ACCEPTE")
        .count()
    )

    docteurs_rejetes = (
        db.query(Docteur)
        .filter(Docteur.statut == "REJETE")
        .count()
    )

    top_docteurs_query = (
        db.query(Docteur)
        .join(Patient, Patient.docteur_id == Docteur.id, isouter=True)
        .all()
    )

    top_docteurs = sorted(
        [
            {
                "id": str(d.id),
                "nom": d.nom,
                "prenom": d.prenom,
                "specialite": d.specialite,
                "hopital": d.hopital,
                "statut": d.statut,
                "avatar_url": d.avatar_url,
                "nb_patients": len(d.patients or []),
            }
            for d in top_docteurs_query
        ],
        key=lambda item: item["nb_patients"],
        reverse=True,
    )

    return {
        # names expected by dashboard
        "total_docteurs": total_docteurs,
        "total_assistants": total_assistants,
        "total_patients": total_patients,
        "docteurs_suspendus": docteurs_suspendus,
        "docteurs_acceptes": docteurs_acceptes,
        "docteurs_rejetes": docteurs_rejetes,
        "top_docteurs": top_docteurs,

        # aliases for other admin pages
        "medecins": total_docteurs,
        "assistants": total_assistants,
        "patients": total_patients,
        "en_attente": docteurs_suspendus,
    }


# ── GET /admin/stats-utilisateurs ─────────────────────────────────────────────

@router.get("/stats-utilisateurs", summary="Compteurs globaux indépendants des filtres")
def get_stats_utilisateurs(
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_admin),
):
    stats = get_stats(db=db, current_user=current_user)

    return {
        "medecins": stats["medecins"],
        "assistants": stats["assistants"],
        "en_attente": stats["en_attente"],
    }
@router.get("/utilisateurs-details", summary="Tous les utilisateurs avec détails")
def get_utilisateurs_details(
    role: str | None = None,
    specialite: str | None = None,
    statut: str | None = None,
    search: str | None = None,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_admin),
):
    from app.models.assistant import Assistant

    results = []

    role_filter = role.upper() if role else None

    # Docteurs
    if not role_filter or role_filter == "DOCTEUR":
        q = db.query(Docteur)

        if specialite:
            q = q.filter(Docteur.specialite == specialite)

        if statut:
            q = q.filter(Docteur.statut == statut)

        if search:
            q = q.filter(
                (Docteur.nom.ilike(f"%{search}%")) |
                (Docteur.prenom.ilike(f"%{search}%")) |
                (Docteur.email.ilike(f"%{search}%"))
            )

        for d in q.all():
            results.append({
                "id": str(d.id),
                "nom": d.nom,
                "prenom": d.prenom,
                "email": d.email,
                "role": "DOCTEUR",
                "specialite": d.specialite,
                "hopital": d.hopital,
                "statut": d.statut,
                "nb_patients": len(getattr(d, "patients", []) or []),
                "created_at": str(d.created_at) if d.created_at else None,
                "avatar_url": getattr(d, "avatar_url", None),
            })

    # Assistants
    if not role_filter or role_filter == "ASSISTANT":
        q = db.query(Assistant)

        if statut:
            q = q.filter(Assistant.statut == statut)

        if search:
            q = q.filter(
                (Assistant.nom.ilike(f"%{search}%")) |
                (Assistant.prenom.ilike(f"%{search}%")) |
                (Assistant.email.ilike(f"%{search}%"))
            )

        for a in q.all():
            results.append({
                "id": str(a.id),
                "nom": a.nom,
                "prenom": a.prenom,
                "email": a.email,
                "role": "ASSISTANT",
                "specialite": getattr(a, "specialite", None),
                "hopital": None,
                "statut": a.statut.value if hasattr(a.statut, "value") else str(a.statut),
                "nb_patients": 0,
                "created_at": str(a.created_at) if getattr(a, "created_at", None) else None,
                "avatar_url": getattr(a, "avatar_url", None),
            })

    return results