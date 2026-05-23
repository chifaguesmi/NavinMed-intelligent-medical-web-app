from sqlalchemy import Column, String, Integer, ForeignKey, DateTime, Text, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.core.database import Base
import uuid


class Ordonnance(Base):
    __tablename__ = "ordonnances"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    consultation_id = Column(UUID(as_uuid=True), ForeignKey("consultations.id"), nullable=True)
    patient_id = Column(UUID(as_uuid=True), ForeignKey("patients.id"), nullable=True)
    docteur_id = Column(UUID(as_uuid=True), ForeignKey("docteurs.id"), nullable=True)

    date_creation = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    notes = Column(Text, nullable=True)

    # Old fields kept temporarily so old data does not break
    medicament = Column(String, nullable=True)
    dosage = Column(String, nullable=True)
    duree = Column(Integer, nullable=True)

    lignes = relationship(
        "OrdonnanceLigne",
        back_populates="ordonnance",
        cascade="all, delete-orphan",
        lazy="selectin",
    )


class OrdonnanceLigne(Base):
    __tablename__ = "ordonnance_lignes"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    ordonnance_id = Column(
        UUID(as_uuid=True),
        ForeignKey("ordonnances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    medicament = Column(String, nullable=False)
    dosage = Column(String, nullable=True)
    duree = Column(Integer, nullable=True)

    ordonnance = relationship("Ordonnance", back_populates="lignes")