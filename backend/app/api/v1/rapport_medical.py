import io
from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.api.v1.auth import require_role
from app.core.database import get_db
from app.core.permissions import ensure_docteur_access, ensure_patient_access
from app.models.consultation import Consultation
from app.models.dossier_medical import DossierMedical
from app.models.rapport_medical import RapportMedical
from app.schemas.rapport_medical import RapportResponse

router = APIRouter(prefix="/medecins", tags=["Rapports Médicaux"])


def _guard_docteur(current_user: dict, docteur_id: UUID, db: Session):
    ensure_docteur_access(current_user, docteur_id, db)


def _get_owned_rapport(db: Session, docteur_id: UUID, rapport_id: UUID, current_user: dict) -> RapportMedical:
    rapport = db.query(RapportMedical).filter(RapportMedical.id == rapport_id).first()
    if not rapport:
        raise HTTPException(status_code=404, detail="Rapport introuvable")
    if rapport.patient_id:
        patient = ensure_patient_access(current_user, rapport.patient_id, db)
        if str(patient.docteur_id) != str(docteur_id):
            raise HTTPException(status_code=403, detail="Rapport non rattaché à ce médecin")
    return rapport


@router.get("/{docteur_id}/rapports", response_model=List[RapportResponse])
def get_rapports(docteur_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    _guard_docteur(current_user, docteur_id, db)
    return db.query(RapportMedical).join(Consultation).filter(Consultation.docteur_id == docteur_id).all()


@router.get("/{docteur_id}/patients/{patient_id}/rapports", response_model=List[RapportResponse])
def get_rapports_patient(docteur_id: UUID, patient_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    _guard_docteur(current_user, docteur_id, db)
    patient = ensure_patient_access(current_user, patient_id, db)
    if str(patient.docteur_id) != str(docteur_id):
        raise HTTPException(status_code=403, detail="Patient non rattaché à ce médecin")
    return db.query(RapportMedical).filter(RapportMedical.patient_id == patient_id).all()


@router.get("/{docteur_id}/rapports/{rapport_id}", response_model=RapportResponse)
def get_rapport(docteur_id: UUID, rapport_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    _guard_docteur(current_user, docteur_id, db)
    return _get_owned_rapport(db, docteur_id, rapport_id, current_user)


@router.delete("/{docteur_id}/rapports/{rapport_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_rapport(docteur_id: UUID, rapport_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    _guard_docteur(current_user, docteur_id, db)
    rapport = _get_owned_rapport(db, docteur_id, rapport_id, current_user)
    db.delete(rapport)
    db.commit()


@router.get("/{docteur_id}/rapports/{rapport_id}/telecharger-pdf")
def telecharger_rapport_pdf(docteur_id: UUID, rapport_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    _guard_docteur(current_user, docteur_id, db)
    try:
        from reportlab.pdfgen import canvas
        from reportlab.lib.pagesizes import A4
    except ImportError:
        raise HTTPException(status_code=500, detail="pip install reportlab")

    rapport = _get_owned_rapport(db, docteur_id, rapport_id, current_user)
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=A4)
    _, height = A4
    c.setFont("Helvetica-Bold", 16)
    c.drawString(50, height - 50, "NavinMed — Rapport Médical")
    c.setFont("Helvetica", 12)
    c.drawString(50, height - 90, f"Date : {rapport.date_creation}")
    c.drawString(50, height - 110, "Contenu :")
    y = height - 140
    for line in (rapport.contenu or "").split("\n"):
        if y < 50:
            c.showPage()
            y = height - 50
        c.drawString(60, y, line[:100])
        y -= 20
    c.save()
    buffer.seek(0)
    return StreamingResponse(buffer, media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename=rapport_{rapport_id}.pdf"})


@router.post("/{docteur_id}/rapports/{rapport_id}/sauvegarder-dossier", status_code=status.HTTP_200_OK)
def sauvegarder_rapport_dossier(docteur_id: UUID, rapport_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    _guard_docteur(current_user, docteur_id, db)
    rapport = _get_owned_rapport(db, docteur_id, rapport_id, current_user)
    dossier = db.query(DossierMedical).filter(DossierMedical.patient_id == rapport.patient_id, DossierMedical.docteur_id == docteur_id).first()
    if not dossier:
        dossier = DossierMedical(patient_id=rapport.patient_id, docteur_id=docteur_id, consultation_id=rapport.consultation_id, titre="Dossier Medical", description=f"Rapport du {rapport.date_creation}")
        db.add(dossier)
        db.flush()
    rapport.dossier_id = dossier.id
    db.commit()
    db.refresh(rapport)
    return {"message": "Rapport sauvegardé dans le dossier médical", "dossier_id": str(dossier.id)}
