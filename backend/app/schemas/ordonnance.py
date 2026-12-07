from datetime import datetime
from pydantic import BaseModel, Field
from typing import Optional, List
from uuid import UUID


class OrdonnanceLigneCreate(BaseModel):
    medicament: str
    dosage: Optional[str] = None
    frequence: Optional[str] = None
    duree: Optional[int] = None
    quantite: Optional[int] = None
    voie_administration: Optional[str] = None
    instructions: Optional[str] = None


class OrdonnanceLigneResponse(BaseModel):
    id: UUID
    ordonnance_id: UUID
    medicament: str
    dosage: Optional[str] = None
    frequence: Optional[str] = None
    duree: Optional[int] = None
    quantite: Optional[int] = None
    voie_administration: Optional[str] = None
    instructions: Optional[str] = None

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
    statut: Optional[str] = None
    date_creation: Optional[datetime] = None
    date_expiration: Optional[datetime] = None
    notes: Optional[str] = None
    renouvellement: Optional[int] = None

    lignes: List[OrdonnanceLigneResponse] = []

    # Legacy fields
    medicament: Optional[str] = None
    dosage: Optional[str] = None
    duree: Optional[int] = None

    class Config:
        from_attributes = True