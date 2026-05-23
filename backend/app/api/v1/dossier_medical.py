from datetime import datetime, timezone
from typing import List
from uuid import UUID
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.v1.auth import require_role
from app.api.v1.message import manager
from app.core.database import get_db
from app.core.permissions import ensure_docteur_access
from app.models.docteur import Docteur
from app.models.dossier_medical import DossierMedical
from app.models.message import Message
from app.models.utilisateur import Utilisateur
from app.schemas.dossier_medical import DossierCreate, DossierResponse
from app.services.notification_service import create_and_send_notification

router = APIRouter(prefix="/medecins", tags=["Dossiers Médicaux"])


def _guard(current_user: dict, docteur_id: UUID, db: Session):
    ensure_docteur_access(current_user, docteur_id, db)


@router.get("/{docteur_id}/dossiers", response_model=List[DossierResponse])
def get_dossiers(docteur_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    _guard(current_user, docteur_id, db)
    return db.query(DossierMedical).filter(DossierMedical.docteur_id == docteur_id).all()


@router.post("/{docteur_id}/dossiers", response_model=DossierResponse, status_code=status.HTTP_201_CREATED)
def create_dossier(docteur_id: UUID, data: DossierCreate, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    _guard(current_user, docteur_id, db)
    dossier = DossierMedical(patient_id=data.patient_id, docteur_id=docteur_id, consultation_id=data.consultation_id, titre=data.titre, description=data.description, traitement=data.traitement)
    db.add(dossier)
    db.commit()
    db.refresh(dossier)
    return dossier


@router.get("/{docteur_id}/dossiers/{dossier_id}", response_model=DossierResponse)
def get_dossier(docteur_id: UUID, dossier_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    _guard(current_user, docteur_id, db)
    dossier = db.query(DossierMedical).filter(DossierMedical.id == dossier_id, DossierMedical.docteur_id == docteur_id).first()
    if not dossier:
        raise HTTPException(status_code=404, detail="Dossier introuvable")
    return dossier


@router.put("/{docteur_id}/dossiers/{dossier_id}", response_model=DossierResponse)
def update_dossier(docteur_id: UUID, dossier_id: UUID, data: DossierCreate, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    _guard(current_user, docteur_id, db)
    dossier = db.query(DossierMedical).filter(DossierMedical.id == dossier_id, DossierMedical.docteur_id == docteur_id).first()
    if not dossier:
        raise HTTPException(status_code=404, detail="Dossier introuvable")
    dossier.titre = data.titre
    dossier.description = data.description
    if data.traitement is not None:
        dossier.traitement = data.traitement
    db.commit()
    db.refresh(dossier)
    return dossier


@router.delete("/{docteur_id}/dossiers/{dossier_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_dossier(docteur_id: UUID, dossier_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    _guard(current_user, docteur_id, db)
    dossier = db.query(DossierMedical).filter(DossierMedical.id == dossier_id, DossierMedical.docteur_id == docteur_id).first()
    if not dossier:
        raise HTTPException(status_code=404, detail="Dossier introuvable")
    db.delete(dossier)
    db.commit()


@router.post("/{docteur_id}/dossiers/{dossier_id}/partager")
async def partager_dossier(
    docteur_id: UUID,
    dossier_id: UUID,
    medecin_destinataire_id: UUID,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR")),
):
    _guard(current_user, docteur_id, db)
    dossier = db.query(DossierMedical).filter(DossierMedical.id == dossier_id, DossierMedical.docteur_id == docteur_id).first()
    if not dossier:
        raise HTTPException(status_code=404, detail="Dossier introuvable")

    destinataire = db.query(Docteur).filter(Docteur.id == medecin_destinataire_id, Docteur.statut == "ACCEPTE").first()
    if not destinataire:
        raise HTTPException(status_code=404, detail="Médecin destinataire introuvable")

    expediteur = db.query(Utilisateur).filter(Utilisateur.id == docteur_id).first()
    if not expediteur:
        raise HTTPException(status_code=403, detail="Médecin expéditeur introuvable")

    message = Message(
        id=uuid.uuid4(),
        sender_id=docteur_id,
        recipient_id=medecin_destinataire_id,
        content=(f"📋 Partage de dossier médical\nTitre : {dossier.titre}\nPatient ID : {dossier.patient_id}\nDossier ID : {dossier_id}\nPartagé par : Dr. {expediteur.prenom} {expediteur.nom}"),
        timestamp=datetime.now(timezone.utc),
        seen=False,
    )
    db.add(message)
    db.commit()
    db.refresh(message)

    await create_and_send_notification(db=db, recipient_id=medecin_destinataire_id, message=f"Dr. {expediteur.prenom} {expediteur.nom} vous a partagé le dossier : {dossier.titre}", type="document")
    await manager.send_to_user(str(medecin_destinataire_id), {"id": str(message.id), "sender_id": str(docteur_id), "recipient_id": str(medecin_destinataire_id), "content": message.content, "timestamp": message.timestamp.isoformat(), "seen": False, "type": "dossier_partage", "dossier_id": str(dossier_id)})

    return {"message": "Dossier partagé avec succès", "dossier_id": str(dossier_id), "destinataire": f"Dr. {destinataire.prenom} {destinataire.nom}", "titre": dossier.titre}
