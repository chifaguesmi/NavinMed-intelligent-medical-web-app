from pydantic import BaseModel
from datetime import datetime
from uuid import UUID
from typing import Optional

class DocumentBase(BaseModel):
    patient_id: UUID
    consultation_id: Optional[UUID] = None
    nom: str
    type: str
    contenu: str
    fichier_url: Optional[str] = None  # ✅
    date_ajout: Optional[datetime] = None

class DocumentCreate(DocumentBase):
    pass

class DocumentResponse(DocumentBase):
    id: UUID

    class Config:
        from_attributes = True