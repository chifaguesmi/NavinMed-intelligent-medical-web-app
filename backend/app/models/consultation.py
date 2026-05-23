from sqlalchemy import Column, String, Text, DateTime, ForeignKey, event
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
from datetime import date as date_type, datetime
import uuid


class Consultation(Base):
    __tablename__ = "consultations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    patient_id = Column(UUID(as_uuid=True), ForeignKey("patients.id"), nullable=False)
    docteur_id = Column(UUID(as_uuid=True), ForeignKey("docteurs.id"), nullable=False)
    patient_nom = Column(String(200), nullable=False)
    patient_age = Column(String(10), nullable=False)
    date_consultation = Column(DateTime, nullable=False)
    motif = Column(Text, nullable=False)
    note = Column(Text, nullable=True)
    note_pdf_url = Column(String(500), nullable=True)  # ✅ nouveau
    statut = Column(String(20), nullable=False, default="En attente")

    docteur = relationship("Docteur", backref="consultations")
    documents = relationship("Document", backref="consultation")
    dossiers = relationship("DossierMedical", backref="consultation")
    ordonnances = relationship("Ordonnance", backref="consultation")
    recommendations = relationship("Recommendation", backref="consultation")
    rapports_medicaux = relationship("RapportMedical", backref="consultation")


def _compute_statut(dt: datetime) -> str:
    today = date_type.today()
    consultation_date = dt.date() if hasattr(dt, 'date') else dt
    if consultation_date < today:
        return "Terminée"
    elif consultation_date == today:
        return "En cours"
    else:
        return "En attente"


@event.listens_for(Consultation, "before_insert")
def set_statut_on_insert(mapper, connection, target):
    if target.date_consultation:
        target.statut = _compute_statut(target.date_consultation)


@event.listens_for(Consultation, "before_update")
def set_statut_on_update(mapper, connection, target):
    if target.date_consultation:
        target.statut = _compute_statut(target.date_consultation)