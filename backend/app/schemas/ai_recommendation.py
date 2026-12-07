from typing import Optional, List
from pydantic import BaseModel
from uuid import UUID


class RecommendationRequest(BaseModel):
    patient_id:      UUID
    consultation_id: UUID
    docteur_id:      UUID
    symptoms:        str
    current_meds:    Optional[List[str]] = []


class MedicationSuggestion(BaseModel):
    name:             str
    generic_name:     str
    dosage:           Optional[str]
    frequency:        Optional[str]
    duration_days:    Optional[int]
    justification:    str
    confidence_score: float
    source:           str
    added_by_ai:      bool = True
    priority:         Optional[str] = None
    priority_label:   Optional[str] = None


class AlertDetail(BaseModel):
    type:        str
    severity:    str
    message:     str
    alternative: Optional[str]


class RecommendationResponse(BaseModel):
    suggestions:       List[MedicationSuggestion]
    alerts:            List[AlertDetail]
    safe_to_prescribe: bool
    summary:           str
    ml_insights:       Optional[dict] = None
