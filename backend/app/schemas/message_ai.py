from pydantic import BaseModel
from typing import List
from datetime import datetime
from uuid import UUID


class MessageAICreate(BaseModel):
    patient_id: UUID | None = None
    sujet: str
    content: str


class MessageAIResponse(BaseModel):
    id: UUID
    agent_ai_id: UUID
    docteur_id: UUID
    patient_id: UUID | None = None
    sujet: str
    content: str
    date_envoi: datetime

    class Config:
        from_attributes = True


class HistoriqueAIResponse(BaseModel):
    messages: List[MessageAIResponse]
    total: int

class GenerateReportRequest(BaseModel):
    patient_id: UUID
    conversation: str