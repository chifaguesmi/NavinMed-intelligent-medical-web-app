import io
from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.api.v1.auth import require_role
from app.core.database import get_db
from app.core.permissions import ensure_docteur_access
from app.schemas.consultation import ConsultationCreate, ConsultationUpdate, ConsultationResponse
from app.services.consultation_service import ConsultationService

router = APIRouter(prefix="/medecins", tags=["Consultations"])


def _guard(current_user: dict, docteur_id: UUID, db: Session):
    ensure_docteur_access(current_user, docteur_id, db)


@router.get("/{docteur_id}/consultations", response_model=List[ConsultationResponse])
def get_consultations(docteur_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    _guard(current_user, docteur_id, db)
    return ConsultationService(db).get_consultations(docteur_id)


@router.post("/{docteur_id}/consultations", response_model=ConsultationResponse, status_code=status.HTTP_201_CREATED)
def create_consultation(docteur_id: UUID, data: ConsultationCreate, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    _guard(current_user, docteur_id, db)
    try:
        return ConsultationService(db).create_consultation(docteur_id, data)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.put("/{docteur_id}/consultations/{consultation_id}", response_model=ConsultationResponse)
def update_consultation(docteur_id: UUID, consultation_id: UUID, data: ConsultationUpdate, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    _guard(current_user, docteur_id, db)
    consultation = ConsultationService(db).update_consultation(docteur_id, consultation_id, data)
    if not consultation:
        raise HTTPException(status_code=404, detail="Consultation introuvable")
    return consultation


@router.delete("/{docteur_id}/consultations/{consultation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_consultation(docteur_id: UUID, consultation_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    _guard(current_user, docteur_id, db)
    deleted = ConsultationService(db).delete_consultation(docteur_id, consultation_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Consultation introuvable")


@router.patch("/{docteur_id}/consultations/{consultation_id}/statut", response_model=ConsultationResponse)
def update_statut(docteur_id: UUID, consultation_id: UUID, statut: str, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    _guard(current_user, docteur_id, db)
    consultation = ConsultationService(db).update_statut(docteur_id, consultation_id, statut)
    if not consultation:
        raise HTTPException(status_code=404, detail="Consultation introuvable")
    return consultation


@router.get("/{docteur_id}/consultations/{consultation_id}/telecharger-pdf")
def telecharger_pdf(docteur_id: UUID, consultation_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    _guard(current_user, docteur_id, db)
    try:
        from reportlab.pdfgen import canvas
        from reportlab.lib.pagesizes import A4
    except ImportError:
        raise HTTPException(status_code=500, detail="pip install reportlab")

    c_obj = ConsultationService(db).get_consultation(docteur_id, consultation_id)
    if not c_obj:
        raise HTTPException(status_code=404, detail="Consultation introuvable")

    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=A4)
    _, height = A4
    c.setFont("Helvetica-Bold", 16)
    c.drawString(50, height - 50, "NavinMed — Compte rendu de consultation")
    c.setFont("Helvetica", 12)
    c.drawString(50, height - 90, f"Date : {c_obj.date_consultation.strftime('%d/%m/%Y %H:%M')}")
    c.drawString(50, height - 110, f"Patient : {c_obj.patient_nom}")
    c.drawString(50, height - 130, f"Motif : {c_obj.motif}")
    c.drawString(50, height - 160, "Notes :")
    y = height - 180
    for line in (c_obj.note or "Aucune note").split("\n"):
        c.drawString(60, y, line)
        y -= 20
    c.save()
    buffer.seek(0)
    return StreamingResponse(buffer, media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename=consultation_{consultation_id}.pdf"})


@router.get("/{docteur_id}/patients/{patient_id}/historique", response_model=List[ConsultationResponse])
def get_historique_patient(docteur_id: UUID, patient_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    _guard(current_user, docteur_id, db)
    return ConsultationService(db).get_historique_patient(docteur_id, patient_id)
