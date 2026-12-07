import uuid
from sqlalchemy import Column, String, Text, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
from app.core.database import Base

class AiAuditLog(Base):
    __tablename__ = "ai_audit_log"

    id               = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    ordonnance_id    = Column(UUID(as_uuid=True), ForeignKey("ordonnances.id"), nullable=True)
    patient_id       = Column(UUID(as_uuid=True), ForeignKey("patients.id"), nullable=True)
    docteur_id       = Column(UUID(as_uuid=True), ForeignKey("docteurs.id"), nullable=True)
    consultation_id  = Column(UUID(as_uuid=True), ForeignKey("consultations.id"), nullable=True)
    alert_type       = Column(String(50), nullable=True)
    alert_severity   = Column(String(20), nullable=True)
    alert_message    = Column(Text, nullable=True)
    suggested_med_id = Column(UUID(as_uuid=True), nullable=True)
    doctor_decision  = Column(String(20), nullable=True)  # accepted, overridden, modified
    doctor_note      = Column(Text, nullable=True)
    logged_at        = Column(DateTime(timezone=True), server_default=func.now())