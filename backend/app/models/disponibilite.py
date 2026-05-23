from sqlalchemy import Column, String, Time, Integer, ForeignKey, Boolean
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
import uuid

class DisponibiliteDocteur(Base):
    __tablename__ = "disponibilites_docteur"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    docteur_id = Column(UUID(as_uuid=True), ForeignKey("utilisateurs.id"), nullable=False)
    jour_semaine = Column(Integer, nullable=False)  # 0=Lundi, 6=Dimanche
    heure_debut = Column(Time, nullable=False)
    heure_fin = Column(Time, nullable=False)
    duree_consultation = Column(Integer, default=30)  # en minutes
    actif = Column(Boolean, default=True)