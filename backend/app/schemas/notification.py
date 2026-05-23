from pydantic import BaseModel
from datetime import date
from uuid import UUID
from typing import Optional

class NotificationBase(BaseModel):
    recipient_id: UUID
    message: Optional[str] = None
    type: Optional[str] = None
    date_envoi: Optional[date] = None
    lu: bool = False

class NotificationCreate(NotificationBase):
    pass

class NotificationResponse(NotificationBase):
    id: UUID

    class Config:
        from_attributes = True