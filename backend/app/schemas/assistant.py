from pydantic import BaseModel
from datetime import datetime
from uuid import UUID
from typing import Optional
from enum import Enum


class StatutAssistant(str, Enum):
    ACTIF    = "ACTIF"
    SUSPENDU = "SUSPENDU"


class AssistantBase(BaseModel):
    nom:               str
    prenom:            str
    email:             str
    specialite:        Optional[str]  = None
    doctor_related_id: Optional[UUID] = None
    statut:            Optional[StatutAssistant] = StatutAssistant.ACTIF


class AssistantCreate(AssistantBase):
    mot_de_passe: Optional[str] = None


class AssistantResponse(AssistantBase):
    id:         UUID
    role:       str
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class AssistantProfil(BaseModel):
    id:                UUID
    nom:               str
    prenom:            str
    email:             str
    specialite:        Optional[str] = None
    telephone:         Optional[str] = None
    adresse:           Optional[str] = None
    doctor_related_id: Optional[UUID] = None
    statut:            Optional[StatutAssistant] = None
    avatar_url:        Optional[str] = None

    class Config:
        from_attributes = True


class AssistantUpdate(BaseModel):
    nom:        Optional[str] = None
    prenom:     Optional[str] = None
    specialite: Optional[str] = None
    telephone:  Optional[str] = None
    adresse:    Optional[str] = None