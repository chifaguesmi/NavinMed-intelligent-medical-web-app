from sqlalchemy import Column, String, Text, Date, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
import uuid

class NotificationSMS(Base):
    __tablename__ = "notifications_sms"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    destinataire = Column(String(100), nullable=True)
    patient_id = Column(UUID(as_uuid=True), ForeignKey("patients.id"), nullable=True)
    docteur_id = Column(UUID(as_uuid=True), ForeignKey("docteurs.id"), nullable=True)
    message = Column(Text, nullable=True)
    date_envoi = Column(Date, nullable=True)
    statut = Column(String(50), nullable=True)