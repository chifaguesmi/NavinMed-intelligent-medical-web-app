from pydantic import BaseModel
from uuid import UUID

class AssistantMedecinBase(BaseModel):
    assistant_id: UUID
    medecin_id: UUID
    status: str

class AssistantMedecinCreate(BaseModel):
    assistant_id: UUID
    medecin_id: UUID

class AssistantMedecinOut(BaseModel):
    id: UUID
    assistant_id: UUID
    medecin_id: UUID
    status: str

    class Config:
        from_attributes = True