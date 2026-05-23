from sqlalchemy import Boolean, Column, String, DateTime, ForeignKey, Date
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
import uuid

class RendezVous(Base):
    __tablename__ = "rendez_vous"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    patient_id = Column(UUID(as_uuid=True), ForeignKey("patients.id"), nullable=True)
    docteur_id = Column(UUID(as_uuid=True), ForeignKey("docteurs.id"), nullable=False)
    assistant_id = Column(UUID(as_uuid=True), ForeignKey("assistants.id"), nullable=True)
    patient_nom = Column(String(200), nullable=False)
    patient_telephone = Column(String(20), nullable=False)
    patient_email = Column(String(100), nullable=True)
    date_heure = Column(DateTime, nullable=False)
    motif = Column(String(200), nullable=False)
    statut = Column(String(50), nullable=False)
    cancel_token = Column(String(64), nullable=True, unique=True)
    patient_date_naissance = Column(Date, nullable=True)
    rappel_envoye = Column(Boolean, nullable=False, default=False, server_default="false")
    motif_annulation = Column(String, nullable=True)
    ip_address = Column(String(45), nullable=True)