from pydantic import BaseModel
from uuid import UUID
from datetime import datetime
from typing import Optional

class DossierMedicalBase(BaseModel):
    docteur_id:      UUID
    patient_id:      UUID
    consultation_id: UUID
    titre:           str
    description:     str
    traitement:      Optional[str]      = None
    date_creation:   Optional[datetime] = None

class DossierMedicalCreate(DossierMedicalBase):
    pass

class DossierMedicalResponse(DossierMedicalBase):
    id: UUID

    class Config:
        from_attributes = True

DossierCreate = DossierMedicalCreate
DossierResponse = DossierMedicalResponse