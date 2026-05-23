from sqlalchemy import Column, String, DateTime, Text, Boolean
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.core.database import Base
import uuid

class Utilisateur(Base):
    __tablename__ = "utilisateurs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    nom = Column(String(100), nullable=False)
    prenom = Column(String(100), nullable=False)
    email = Column(String(100), unique=True, nullable=False)
    mot_de_passe = Column(String(255), nullable=False)
    role = Column(String(50), nullable=False)
    created_at = Column(DateTime, nullable=True)
    photo_url = Column(Text, nullable=True)
    telephone = Column(String(50), nullable=True)
    adresse = Column(String(200), nullable=True)
    email_verified = Column(Boolean, default=False, nullable=False)
    email_verification_token = Column(String, nullable=True)

    notifications = relationship("Notification", backref="recipient", foreign_keys="[Notification.recipient_id]")

    __mapper_args__ = {
        "polymorphic_identity": "UTILISATEUR",
        "polymorphic_on": role
    }