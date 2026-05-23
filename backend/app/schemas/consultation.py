from pydantic import BaseModel
from datetime import datetime
from typing import Optional
from uuid import UUID


class ConsultationBase(BaseModel):
    patient_id: UUID
    docteur_id: UUID
    patient_nom: str
    patient_age: str
    date_consultation: datetime
    motif: str
    note: Optional[str] = None


class ConsultationCreate(ConsultationBase):
    pass


class ConsultationUpdate(BaseModel):
    patient_nom: Optional[str] = None
    patient_age: Optional[str] = None
    date_consultation: Optional[datetime] = None
    motif: Optional[str] = None
    note: Optional[str] = None
    statut: Optional[str] = None


class ConsultationResponse(ConsultationBase):
    id: UUID
    statut: Optional[str] = "En attente"

    class Config:
        from_attributes = True