import uuid
from sqlalchemy import Column, String, Date, Text, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base

class PatientAllergy(Base):
    __tablename__ = "patient_allergies"

    id            = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    patient_id    = Column(UUID(as_uuid=True), ForeignKey("patients.id", ondelete="CASCADE"), nullable=False)
    medication_id = Column(UUID(as_uuid=True), nullable=True)
    molecule      = Column(String(255), nullable=True)
    drug_class    = Column(String(100), nullable=True)
    reaction      = Column(String(255), nullable=True)
    severity      = Column(String(20), nullable=True)  # mild, moderate, severe, anaphylaxis
    confirmed_date= Column(Date, nullable=True)
    notes         = Column(Text, nullable=True)