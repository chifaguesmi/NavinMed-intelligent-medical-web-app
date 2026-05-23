from pydantic import BaseModel
from uuid import UUID
from datetime import datetime
from typing import Optional

class DocteurBase(BaseModel):
    nom: str
    prenom: str
    email: str
    specialite: str
    rpps: str
    hopital: str
    addresse: str
    telephone: Optional[str] = None
    ordre: str
    description: str | None = None
    experience: int
    statut: str 
    avatar_url: Optional[str] = None 
    region: Optional[str] = None


class DocteurCreate(DocteurBase):
    mot_de_passe: str


class DocteurResponse(DocteurBase):
    id: UUID
    role: str
    created_at: datetime | None
    avatar_url: str | None = None
    moyenne_avis: float | None = None

    class Config:
        from_attributes = True


# DocteurProfil — add both fields so frontend receives them
class DocteurProfil(BaseModel):
    id: UUID
    specialite: str | None = None
    rpps: str | None = None
    hopital: str | None = None
    addresse: str | None = None
    telephone: str | None = None
    ordre: str | None = None
    description: str | None = None
    experience: int | None = None
    nom: str
    prenom: str
    email: str
    avatar_url: str | None = None
    mode_assistant: bool = False
    signature_url: str | None = None   # ✅ ADD
    cachet_url: str | None = None      # ✅ ADD
    region: str | None = None
    moyenne_avis: float | None = None

    class Config:
        from_attributes = True


# DocteurUpdate — allow patching them via PATCH /{docteur_id}
class DocteurUpdate(BaseModel):
    specialite: str | None = None
    rpps: str | None = None
    hopital: str | None = None
    addresse: str | None = None
    telephone: str | None = None
    description: str | None = None
    experience: int | None = None
    nom: str | None = None
    prenom: str | None = None
    mode_assistant: bool | None = None
    ordre: str | None = None           
    signature_url: str | None = None   
    cachet_url: str | None = None     
    region: str | None = None

class ModeAssistantUpdate(BaseModel):
    mode: bool

# Alias used by routers
DocteurOut = DocteurResponse