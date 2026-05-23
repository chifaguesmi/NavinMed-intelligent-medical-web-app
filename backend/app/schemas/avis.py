from pydantic import BaseModel, Field
from uuid import UUID
from datetime import datetime
from typing import Optional

class AvisCreate(BaseModel):
    docteur_id: UUID
    nom_patient: str
    note: int = Field(..., ge=1, le=5)

class AvisOut(BaseModel):
    id: UUID
    docteur_id: UUID
    nom_patient: str
    note: int
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True