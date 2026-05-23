from pydantic import BaseModel
from typing import Optional
from uuid import UUID


class AdminResponse(BaseModel):
    id: UUID
    permissions: Optional[str]

    class Config:
        from_attributes = True