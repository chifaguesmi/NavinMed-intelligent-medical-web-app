from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.assistant import Assistant, StatutAssistant
from app.models.patient import Patient


def _same_id(a, b) -> bool:
    return str(a) == str(b)


def ensure_same_user_or_admin(current_user: dict, user_id: UUID | str) -> None:
    role = current_user.get("role", "").upper()
    if role != "ADMIN" and not _same_id(current_user.get("user_id"), user_id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Accès refusé")


def ensure_docteur_access(current_user: dict, docteur_id: UUID | str, db: Session) -> None:
    role = current_user.get("role", "").upper()
    if role == "ADMIN":
        return
    if role == "DOCTEUR" and _same_id(current_user.get("user_id"), docteur_id):
        return
    if role == "ASSISTANT":
        assistant = db.query(Assistant).filter(Assistant.id == current_user.get("user_id")).first()
        if assistant and assistant.statut == StatutAssistant.ACTIF and _same_id(assistant.doctor_related_id, docteur_id):
            return
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Accès refusé")


def ensure_patient_access(current_user: dict, patient_id: UUID | str, db: Session) -> Patient:
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient introuvable")
    ensure_docteur_access(current_user, patient.docteur_id, db)
    return patient
