from datetime import datetime, date
from typing import List, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, field_validator


class RendezVousCreate(BaseModel):
    patient_id: Optional[UUID] = None
    docteur_id: UUID
    assistant_id: Optional[UUID] = None

    patient_nom: str
    patient_telephone: str
    patient_email: Optional[str] = None

    date_heure: datetime
    motif: str
    statut: Optional[str] = "EN_ATTENTE"
    patient_date_naissance: Optional[date] = None

    @field_validator("patient_email", mode="before")
    @classmethod
    def empty_email_to_none(cls, value):
        if value is None:
            return None

        value = str(value).strip()

        if value == "":
            return None

        return value


class RendezVousUpdate(BaseModel):
    patient_id: Optional[UUID] = None
    docteur_id: Optional[UUID] = None
    assistant_id: Optional[UUID] = None

    patient_nom: Optional[str] = None
    patient_telephone: Optional[str] = None
    patient_email: Optional[str] = None

    date_heure: Optional[datetime] = None
    motif: Optional[str] = None
    statut: Optional[str] = None
    patient_date_naissance: Optional[date] = None

    @field_validator("patient_email", mode="before")
    @classmethod
    def empty_email_to_none(cls, value):
        if value is None:
            return None

        value = str(value).strip()

        if value == "":
            return None

        return value


class RendezVousOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    patient_id: Optional[UUID] = None
    docteur_id: UUID
    assistant_id: Optional[UUID] = None

    patient_nom: str
    patient_telephone: str
    patient_email: Optional[str] = None

    date_heure: datetime
    motif: Optional[str] = None
    statut: Optional[str] = None
    patient_date_naissance: Optional[date] = None


class RendezVousListOut(BaseModel):
    items: List[RendezVousOut]


class CreneauLibre(BaseModel):
    date_heure: datetime


class CreneauxLibresOut(BaseModel):
    docteur_id: UUID
    date: str
    creneaux_libres: List[CreneauLibre]