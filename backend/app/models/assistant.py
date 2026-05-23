import enum

from sqlalchemy import Boolean, Column, String, ForeignKey, Enum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.models.utilisateur import Utilisateur


class StatutAssistant(str, enum.Enum):
    ACTIF    = "ACTIF"
    SUSPENDU = "SUSPENDU"


class Assistant(Utilisateur):
    __tablename__ = "assistants"

    id = Column(UUID(as_uuid=True), ForeignKey("utilisateurs.id"), primary_key=True)
    specialite = Column(String(100), nullable=True)
    avatar_url = Column(String, nullable=True)
    doctor_related_id = Column(UUID(as_uuid=True), ForeignKey("docteurs.id"), nullable=True)
    premiere_connexion = Column(Boolean, nullable=False, default=True, server_default="true")

    statut = Column(
        Enum(StatutAssistant, name="statut_assistant"),
        nullable=False,
        default=StatutAssistant.ACTIF,
        server_default=StatutAssistant.ACTIF.value,
    )

    docteur     = relationship("Docteur", backref="assistants", foreign_keys=[doctor_related_id])
    rendez_vous = relationship("RendezVous", backref="assistant")

    __mapper_args__ = {
        "polymorphic_identity": "ASSISTANT",
    }