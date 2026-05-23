from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from uuid import UUID


class RapportResponse(BaseModel):
    id: UUID
    patient_id: Optional[UUID]
    consultation_id: Optional[UUID]
    dossier_id: Optional[UUID]
    contenu: str
    date_creation: Optional[datetime]

    class Config:
        from_attributes = True