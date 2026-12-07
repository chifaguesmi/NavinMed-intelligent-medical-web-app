from sqlalchemy import Column, String, Date, DateTime, Text, ForeignKey, UniqueConstraint, Numeric
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import ARRAY, UUID
from sqlalchemy.sql import func
from app.core.database import Base
import uuid

class Patient(Base):
    __tablename__ = "patients"
    __table_args__ = (UniqueConstraint("docteur_id", "email", name="uq_patients_docteur_email"),)

    id                  = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    docteur_id          = Column(UUID(as_uuid=True), ForeignKey("docteurs.id"), nullable=False)
    nom                 = Column(String(100), nullable=False)
    prenom              = Column(String(100), nullable=False)
    email               = Column(String(255), nullable=True)
    numero_telephone    = Column(String(30), nullable=True)
    date_naissance      = Column(Date, nullable=True)
    adresse             = Column(String(255), nullable=True)
    sexe                = Column(String(20), nullable=True)
    groupe_sanguin      = Column(String(3), nullable=True)
    antecedents         = Column(Text, nullable=True)
    statut              = Column(String(50), nullable=True)
    chronic_diseases    = Column(ARRAY(Text), nullable=True)
    current_medications = Column(ARRAY(Text), nullable=True)
    weight_kg           = Column(Numeric(5, 2), nullable=True)
    created_at          = Column(DateTime(timezone=True), server_default=func.now())
    updated_at          = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    consultations       = relationship("Consultation", backref="patient", cascade="all, delete-orphan")
    documents           = relationship("Document", backref="patient", cascade="all, delete-orphan")
    dossiers_medicaux   = relationship("DossierMedical", backref="patient", cascade="all, delete-orphan")
    ordonnances         = relationship("Ordonnance", backref="patient", cascade="all, delete-orphan")
    rendez_vous         = relationship("RendezVous", backref="patient", cascade="all, delete-orphan")
    recommendations     = relationship("Recommendation", backref="patient", cascade="all, delete-orphan")
    rapports_medicaux   = relationship("RapportMedical", backref="patient", cascade="all, delete-orphan")
    messages_ai         = relationship("MessageAI", backref="patient", cascade="all, delete-orphan")
    notifications_sms   = relationship("NotificationSMS", backref="patient", cascade="all, delete-orphan")