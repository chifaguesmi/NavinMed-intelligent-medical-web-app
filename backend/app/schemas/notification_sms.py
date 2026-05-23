from pydantic import BaseModel
from typing import Optional, List
from datetime import date
from uuid import UUID


class SMSCreate(BaseModel):
    patient_id: UUID
    message: str


class SMSResponse(BaseModel):
    id: UUID
    destinataire: Optional[str]
    patient_id: Optional[UUID]
    docteur_id: Optional[UUID]
    message: Optional[str]
    date_envoi: Optional[date]
    statut: Optional[str]

    class Config:
        from_attributes = True


class HistoriqueSMSResponse(BaseModel):
    sms: List[SMSResponse]
    total: int