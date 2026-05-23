from sqlalchemy import Column, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
import uuid


class DossierMedical(Base):
    __tablename__ = "dossiers_medical"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    docteur_id = Column(UUID(as_uuid=True), ForeignKey("docteurs.id"), nullable=False)
    patient_id = Column(UUID(as_uuid=True), ForeignKey("patients.id"), nullable=False)
    consultation_id = Column(UUID(as_uuid=True), ForeignKey("consultations.id"), nullable=True)
    description = Column(Text, nullable=True)
    titre = Column(String(200), nullable=False)
    traitement = Column(Text, nullable=True)
    date_creation = Column(DateTime, nullable=True)

    rapports_medicaux = relationship("RapportMedical", backref="dossier")