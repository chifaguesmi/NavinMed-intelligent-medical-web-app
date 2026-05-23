from pydantic import BaseModel
from typing import Optional, List
from uuid import UUID
from datetime import time

class DisponibiliteCreate(BaseModel):
    jour_semaine: int  # 0=Lundi, 6=Dimanche
    heure_debut: time
    heure_fin: time
    duree_consultation: int = 30

class DisponibiliteResponse(BaseModel):
    id: UUID
    docteur_id: UUID
    jour_semaine: int
    heure_debut: time
    heure_fin: time
    duree_consultation: int
    actif: bool
    model_config = {"from_attributes": True}

class CreneauResponse(BaseModel):
    heure: str
    disponible: bool