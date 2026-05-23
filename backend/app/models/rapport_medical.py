from sqlalchemy import Column, Text, DateTime, LargeBinary, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
import uuid

class RapportMedical(Base):
    __tablename__ = "rapport_medicaux"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    patient_id = Column(UUID(as_uuid=True), ForeignKey("patients.id"), nullable=True)
    consultation_id = Column(UUID(as_uuid=True), ForeignKey("consultations.id"), nullable=True)
    dossier_id = Column(UUID(as_uuid=True), ForeignKey("dossiers_medical.id"), nullable=True)
    document_id = Column(UUID(as_uuid=True), ForeignKey("documents.id"), nullable=True)
    recommendation_id = Column(UUID(as_uuid=True), ForeignKey("recommendations.id"), nullable=True)
    agent_id = Column(UUID(as_uuid=True), ForeignKey("assistant_ai.id"), nullable=True)
    contenu = Column(Text, nullable=False)
    fichier_pdf = Column(LargeBinary, nullable=True)
    date_creation = Column(DateTime, nullable=True)