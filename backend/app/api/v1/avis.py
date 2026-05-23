from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.avis import Avis
from app.schemas.avis import AvisCreate, AvisOut
from typing import List

router = APIRouter(prefix="/avis", tags=["Avis"])


# ── POST — Soumettre un avis ──────────────────────────────────────────────────
@router.post("", response_model=AvisOut)
def create_avis(payload: AvisCreate, db: Session = Depends(get_db)):
    avis = Avis(
        docteur_id=payload.docteur_id,
        nom_patient=payload.nom_patient,
        note=payload.note,
    )
    db.add(avis)
    db.commit()
    db.refresh(avis)
    return avis


# ── GET — Récupérer les avis d'un médecin ────────────────────────────────────
@router.get("/{docteur_id}", response_model=List[AvisOut])
def get_avis_by_docteur(docteur_id: str, db: Session = Depends(get_db)):
    return db.query(Avis).filter(Avis.docteur_id == docteur_id).all()