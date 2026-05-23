from datetime import datetime
from pydantic import BaseModel, Field
from typing import Optional, List
from uuid import UUID


class OrdonnanceLigneCreate(BaseModel):
    medicament: str
    dosage: Optional[str] = None
    duree: Optional[int] = None


class OrdonnanceLigneResponse(BaseModel):
    id: UUID
    ordonnance_id: UUID
    medicament: str
    dosage: Optional[str] = None
    duree: Optional[int] = None

    class Config:
        from_attributes = True


class OrdonnanceCreate(BaseModel):
    consultation_id: Optional[UUID] = None
    patient_id: UUID
    notes: Optional[str] = None

    lignes: List[OrdonnanceLigneCreate] = Field(default_factory=list)

    # Legacy support
    medicament: Optional[str] = None
    dosage: Optional[str] = None
    duree: Optional[int] = None


class OrdonnanceUpdate(BaseModel):
    notes: Optional[str] = None
    lignes: Optional[List[OrdonnanceLigneCreate]] = None

    # Legacy support
    medicament: Optional[str] = None
    dosage: Optional[str] = None
    duree: Optional[int] = None


class OrdonnanceResponse(BaseModel):
    id: UUID
    consultation_id: Optional[UUID] = None
    patient_id: Optional[UUID] = None
    docteur_id: Optional[UUID] = None
    date_creation: Optional[datetime] = None
    notes: Optional[str] = None

    lignes: List[OrdonnanceLigneResponse] = []

    # Legacy fields
    medicament: Optional[str] = None
    dosage: Optional[str] = None
    duree: Optional[int] = None

    class Config:
        from_attributes = True