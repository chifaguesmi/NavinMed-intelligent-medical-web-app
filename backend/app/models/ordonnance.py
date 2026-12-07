from sqlalchemy import Column, String, Integer, ForeignKey, DateTime, Text, func, Enum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.core.database import Base
import uuid
import enum


class StatutOrdonnance(str, enum.Enum):
    active    = "active"
    expiree   = "expiree"
    annulee   = "annulee"
    renouvelee = "renouvelee"


class Ordonnance(Base):
    __tablename__ = "ordonnances"

    id              = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    consultation_id = Column(UUID(as_uuid=True), ForeignKey("consultations.id"), nullable=True)
    patient_id      = Column(UUID(as_uuid=True), ForeignKey("patients.id"),      nullable=False)
    docteur_id      = Column(UUID(as_uuid=True), ForeignKey("docteurs.id"),      nullable=False)

    statut          = Column(Enum(StatutOrdonnance), default=StatutOrdonnance.active, nullable=False)
    date_creation   = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    date_expiration = Column(DateTime(timezone=True), nullable=True)
    updated_at      = Column(DateTime(timezone=True), onupdate=func.now(), nullable=True)

    notes           = Column(Text, nullable=True)
    renouvellement  = Column(Integer, default=0, nullable=False)

    # Champs legacy conservés pour compatibilité avec les anciennes données
    medicament      = Column(String, nullable=True)
    dosage          = Column(String, nullable=True)
    duree           = Column(Integer, nullable=True)

    lignes = relationship(
        "OrdonnanceLigne",
        back_populates="ordonnance",
        cascade="all, delete-orphan",
        lazy="selectin",
    )


class OrdonnanceLigne(Base):
    __tablename__ = "ordonnance_lignes"

    id             = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    ordonnance_id  = Column(
        UUID(as_uuid=True),
        ForeignKey("ordonnances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    medicament          = Column(String,  nullable=False)
    dosage              = Column(String,  nullable=True)
    frequence           = Column(String,  nullable=True)   # ex: "2 fois/j", "matin et soir"
    duree               = Column(Integer, nullable=True)   # en jours
    quantite            = Column(Integer, nullable=True)   # boîtes à délivrer
    voie_administration = Column(String,  nullable=True)   # oral, IV, SC, topique…
    instructions        = Column(Text,    nullable=True)   # consignes particulières

    ordonnance = relationship("Ordonnance", back_populates="lignes")
