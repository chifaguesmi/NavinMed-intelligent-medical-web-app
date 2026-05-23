from pydantic import BaseModel
from typing import Optional
from datetime import date
from uuid import UUID


class RecommendationResponse(BaseModel):
    id: UUID
    type: Optional[str]
    contenu: Optional[str]
    date_creation: Optional[date]

    class Config:
        from_attributes = True