from sqlalchemy import Column, String, DateTime, Text, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
import uuid

class MessageAI(Base):
    __tablename__ = "message_ai"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    agent_ai_id = Column(UUID(as_uuid=True), ForeignKey("assistant_ai.id"), nullable=False)
    docteur_id = Column(UUID(as_uuid=True), ForeignKey("docteurs.id"), nullable=False)
    patient_id = Column(UUID(as_uuid=True), ForeignKey("patients.id"), nullable=True)
    sujet = Column(String(255), nullable=False)
    content = Column(Text, nullable=False)
    date_envoi = Column(DateTime, nullable=False)