from pydantic import BaseModel
from datetime import datetime
from uuid import UUID

class UtilisateurBase(BaseModel):
    nom: str
    prenom: str
    email: str
    role: str

class UtilisateurCreate(UtilisateurBase):
    mot_de_passe: str  

class UtilisateurResponse(UtilisateurBase):
    id: UUID
    created_at: datetime | None

    class Config:
        from_attributes = True

class UtilisateurUpdate(BaseModel):
    nom: str | None = None
    prenom: str | None = None
    email: str | None = None
    mot_de_passe: str | None = None  
    
