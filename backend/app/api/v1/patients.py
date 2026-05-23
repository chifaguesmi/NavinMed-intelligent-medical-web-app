from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from uuid import UUID

from app.api.v1.auth import require_role
from app.core.database import get_db
from app.core.permissions import ensure_docteur_access, ensure_patient_access
from app.schemas.patient import PatientCreate, PatientUpdate, PatientResponse
from app.services.patient_service import PatientService

router = APIRouter(prefix="/patients", tags=["Patients"])


@router.post("", response_model=PatientResponse, status_code=status.HTTP_201_CREATED)
def create_patient(
    payload: PatientCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
):
    ensure_docteur_access(current_user, payload.docteur_id, db)
    service = PatientService(db)
    try:
        return service.create_patient(payload)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/medecin/{docteur_id}", response_model=List[PatientResponse])
def get_patients_by_docteur(
    docteur_id: UUID,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
):
    ensure_docteur_access(current_user, docteur_id, db)
    service = PatientService(db)
    return service.get_patients_by_docteur(docteur_id)


@router.get("/{patient_id}", response_model=PatientResponse)
def get_patient(
    patient_id: UUID,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
):
    return ensure_patient_access(current_user, patient_id, db)


@router.put("/{patient_id}", response_model=PatientResponse)
def update_patient(
    patient_id: UUID,
    payload: PatientUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
):
    ensure_patient_access(current_user, patient_id, db)
    service = PatientService(db)
    try:
        patient = service.update_patient(patient_id, payload)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if not patient:
        raise HTTPException(status_code=404, detail="Patient introuvable")
    return patient


@router.delete("/{patient_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_patient(
    patient_id: UUID,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
):
    ensure_patient_access(current_user, patient_id, db)
    service = PatientService(db)
    deleted = service.delete_patient(patient_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Patient introuvable")
    return None
