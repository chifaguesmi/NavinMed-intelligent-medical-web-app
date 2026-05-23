from pydantic import BaseModel
from typing import Optional
from uuid import UUID


class AssistantAIResponse(BaseModel):
    id: UUID
    nom: str
    description: Optional[str]
    version: str

    class Config:
        from_attributes = True