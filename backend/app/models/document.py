from sqlalchemy import Column, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
import uuid

class Document(Base):
    __tablename__ = "documents"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    patient_id = Column(UUID(as_uuid=True), ForeignKey("patients.id"), nullable=False)
    consultation_id = Column(UUID(as_uuid=True), ForeignKey("consultations.id"), nullable=True)
    nom = Column(String(200), nullable=False)
    type = Column(String(50), nullable=False)
    contenu = Column(Text, nullable=False)
    fichier_url = Column(String(500), nullable=True)  # ✅
    date_ajout = Column(DateTime, nullable=True)
    rapports_medicaux = relationship("RapportMedical", backref="document")
