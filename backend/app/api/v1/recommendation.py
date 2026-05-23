from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from uuid import UUID
from datetime import date

from app.api.v1.auth import require_role
from app.core.database import get_db
from app.core.permissions import ensure_patient_access
from app.models.recommendation import Recommendation
from app.models.ordonnance import Ordonnance
from app.schemas.recommendation import RecommendationResponse

router = APIRouter(prefix="/recommendations", tags=["Recommendations"])


@router.get("/patient/{patient_id}", response_model=List[RecommendationResponse])
def get_recommendations_patient(patient_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    ensure_patient_access(current_user, patient_id, db)
    return db.query(Recommendation).filter(Recommendation.patient_id == patient_id).all()


@router.get("/{recommendation_id}", response_model=RecommendationResponse)
def get_recommendation(recommendation_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    rec = db.query(Recommendation).filter(Recommendation.id == recommendation_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Recommendation introuvable")
    ensure_patient_access(current_user, rec.patient_id, db)
    return rec


@router.delete("/{recommendation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_recommendation(recommendation_id: UUID, db: Session = Depends(get_db), current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))):
    rec = db.query(Recommendation).filter(Recommendation.id == recommendation_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Recommendation introuvable")
    ensure_patient_access(current_user, rec.patient_id, db)
    db.delete(rec)
    db.commit()


# ✅ AJOUTÉ — analyser ordonnance par IA
@router.post("/analyser-ordonnance/{ordonnance_id}", response_model=RecommendationResponse, status_code=status.HTTP_201_CREATED)
def analyser_ordonnance(
    ordonnance_id: UUID,
    prompt: str,
    patient_id: UUID,
    consultation_id: UUID = None,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
):
    """IA analyse l'ordonnance et retourne des recommandations."""
    ordonnance = db.query(Ordonnance).filter(Ordonnance.id == ordonnance_id).first()
    if not ordonnance:
        raise HTTPException(status_code=404, detail="Ordonnance introuvable")
    ensure_patient_access(current_user, patient_id, db)

    contexte = f"""
    Ordonnance à analyser:
    Médicament: {ordonnance.medicament}
    Dosage: {ordonnance.dosage}
    Durée: {ordonnance.duree} jours

    Question du médecin: {prompt}
    """

    # 🔲 PLACEHOLDER — remplacer par ton modèle IA
    contenu_recommendation = f"""
    ANALYSE DE L'ORDONNANCE
    =======================
    Médicament: {ordonnance.medicament}
    Dosage: {ordonnance.dosage}
    Durée: {ordonnance.duree} jours

    Prompt médecin: {prompt}

    [Recommandations de l'IA ici]
    """

    recommendation = Recommendation(
        patient_id=patient_id,
        consultation_id=consultation_id,
        type="ORDONNANCE",
        contenu=contenu_recommendation,
        date_creation=date.today(),
    )
    db.add(recommendation)
    db.commit()
    db.refresh(recommendation)
    return recommendation


# ✅ AJOUTÉ — analyser texte en temps réel
@router.post("/analyser-texte", status_code=status.HTTP_200_OK)
def analyser_texte_realtime(
    texte: str,
    prompt: str = "Analyse ce texte médical et donne des recommandations",
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
):
    """Analyse un texte en temps réel pendant que le docteur écrit."""

    # 🔲 PLACEHOLDER — remplacer par ton modèle IA
    recommandations = f"""
    ANALYSE EN TEMPS RÉEL
    =====================
    Texte analysé: {texte}

    [Recommandations de l'IA ici]
    """

    return {"recommandations": recommandations}