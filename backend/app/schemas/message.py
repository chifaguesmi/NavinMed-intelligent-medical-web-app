from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
from uuid import UUID


class MessageCreate(BaseModel):
    recipient_id: UUID
    content: str


class MessageResponse(BaseModel):
    id: UUID
    sender_id: UUID
    recipient_id: UUID
    content: str
    timestamp: datetime
    seen: Optional[bool] = False
    edited: Optional[bool] = False        # ✅ ajouté
    fichier_url: Optional[str] = None     # ✅ ajouté
    fichier_nom: Optional[str] = None     # ✅ ajouté

    class Config:
        from_attributes = True


class HistoriqueMessageResponse(BaseModel):
    messages: List[MessageResponse]
    total: int
    
class ConversationItem(BaseModel):
    user_id: UUID
    nom: str
    role: str
    preview: str
    time: datetime
    unread: bool


class ConversationsResponse(BaseModel):
    conversations: List[ConversationItem]
    total_unread: int