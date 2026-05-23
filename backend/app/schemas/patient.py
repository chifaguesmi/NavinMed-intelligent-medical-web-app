from pydantic import BaseModel, EmailStr
from datetime import date, datetime
from typing import Optional
from uuid import UUID


class PatientBase(BaseModel):
    nom: str
    prenom: str
    email: Optional[EmailStr] = None
    numero_telephone: Optional[str] = None
    date_naissance: Optional[date] = None
    adresse: Optional[str] = None
    sexe: Optional[str] = None
    groupe_sanguin: Optional[str] = None
    antecedents: Optional[str] = None
    statut: Optional[str] = None


class PatientCreate(PatientBase):
    docteur_id: UUID


class PatientUpdate(BaseModel):
    nom: Optional[str] = None
    prenom: Optional[str] = None
    email: Optional[EmailStr] = None
    numero_telephone: Optional[str] = None
    date_naissance: Optional[date] = None
    adresse: Optional[str] = None
    sexe: Optional[str] = None
    groupe_sanguin: Optional[str] = None
    antecedents: Optional[str] = None
    statut: Optional[str] = None


class PatientResponse(PatientBase):
    id: UUID
    docteur_id: UUID
    statut: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True