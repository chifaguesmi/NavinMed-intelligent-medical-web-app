from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.schemas.ai_recommendation import RecommendationRequest, RecommendationResponse
from app.services.ai_recommendation_service import get_ai_recommendations
from app.services.openfda_service import sync_drug_recalls
from app.models.ai_audit_log import AiAuditLog
from app.api.v1.auth import require_role
from pydantic import BaseModel, field_validator
from typing import Optional
from uuid import UUID
import logging

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/ai", tags=["IA Recommandation"])

class AuditLogCreate(BaseModel):
    ordonnance_id:    Optional[str] = None
    patient_id:       Optional[str] = None
    docteur_id:       str  # REQUIS pour validation
    consultation_id:  Optional[str] = None
    alert_type:       Optional[str] = None
    alert_severity:   Optional[str] = None
    alert_message:    Optional[str] = None
    doctor_decision:  str
    doctor_note:      Optional[str] = None

    @field_validator("doctor_decision")
    @classmethod
    def validate_decision(cls, v: str) -> str:
        allowed = {"accepted", "overridden", "modified"}
        if v not in allowed:
            raise ValueError(f"doctor_decision doit être l'un de: {allowed}")
        return v

@router.post("/recommend", response_model=RecommendationResponse)
async def recommend_medications(
    request: RecommendationRequest,
    _: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
    db: Session = Depends(get_db)
):
    """
    Mode recommandation IA — suggère des médicaments adaptés au patient.
    Le médecin garde toujours la décision finale.
    """
    try:
        result = await get_ai_recommendations(request, db)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/sync-alerts", tags=["IA Recommandation"])
async def force_sync_alerts(
    _: dict = Depends(require_role("DOCTEUR", "ASSISTANT"))
):
    """Force la synchronisation OpenFDA manuellement."""
    count = await sync_drug_recalls()
    return {
        "message": "Sync terminée",
        "nouvelles_alertes": count
    }


@router.post("/audit-log", status_code=201)
async def create_audit_log(
    payload: AuditLogCreate,
    current_user: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
    db: Session = Depends(get_db)
):
    """
    Log la décision du médecin face à une alerte IA.
    SÉCURITÉ: Vérifie que l'utilisateur authentifié == docteur_id
    """
    import uuid as _uuid

    # Vérification de sécurité: l'utilisateur ne peut logger que sa propre décision
    user_id = current_user.get("id") or current_user.get("user_id")
    if str(payload.docteur_id) != str(user_id):
        logger.warning(
            f"Tentative audit-log non autorisée: user={user_id}, docteur_id={payload.docteur_id}"
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Vous ne pouvez enregistrer que vos propres décisions"
        )

    def to_uuid(val):
        try:
            return UUID(str(val)) if val else None
        except Exception as e:
            logger.error(f"UUID parse error: {e}")
            return None

    log = AiAuditLog(
        id              = _uuid.uuid4(),
        ordonnance_id   = to_uuid(payload.ordonnance_id),
        patient_id      = to_uuid(payload.patient_id),
        docteur_id      = to_uuid(payload.docteur_id),
        consultation_id = to_uuid(payload.consultation_id),
        alert_type      = payload.alert_type,
        alert_severity  = payload.alert_severity,
        alert_message   = payload.alert_message,
        doctor_decision = payload.doctor_decision,
        doctor_note     = payload.doctor_note,
    )
    db.add(log)
    db.commit()
    db.refresh(log)

    logger.info(f"Audit log créé: {log.id}, decision={payload.doctor_decision}")
    return {"id": str(log.id), "logged_at": log.logged_at}


@router.get("/audit-log/patient/{patient_id}")
async def get_audit_log_by_patient(
    patient_id: str,
    _: dict = Depends(require_role("DOCTEUR", "ASSISTANT")),
    db: Session = Depends(get_db)
):
    """Récupère l'historique des décisions pour un patient."""
    from uuid import UUID
    logs = db.query(AiAuditLog).filter(
        AiAuditLog.patient_id == UUID(patient_id)
    ).order_by(AiAuditLog.logged_at.desc()).limit(50).all()
    return [
        {
            "id":              str(l.id),
            "alert_type":      l.alert_type,
            "alert_severity":  l.alert_severity,
            "alert_message":   l.alert_message,
            "doctor_decision": l.doctor_decision,
            "doctor_note":     l.doctor_note,
            "logged_at":       l.logged_at,
        }
        for l in logs
    ]