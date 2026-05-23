from sqlalchemy import Column, Text, DateTime, Boolean, String, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
import uuid

class Message(Base):
    __tablename__ = "messages"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    sender_id = Column(UUID(as_uuid=True), ForeignKey("utilisateurs.id"), nullable=False)
    recipient_id = Column(UUID(as_uuid=True), ForeignKey("utilisateurs.id"), nullable=False)
    content = Column(Text, nullable=False)
    timestamp = Column(DateTime, nullable=False)
    seen = Column(Boolean, nullable=True, default=False)
    edited = Column(Boolean, nullable=True, default=False)
    fichier_url = Column(String(500), nullable=True)
    fichier_nom = Column(String(255), nullable=True)