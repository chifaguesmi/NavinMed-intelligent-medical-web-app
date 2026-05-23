from sqlalchemy import Column, String, Integer, ForeignKey, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.models.utilisateur import Utilisateur

class Admin(Utilisateur):
    __tablename__ = "admins"

    id = Column(UUID(as_uuid=True), ForeignKey("utilisateurs.id"), primary_key=True)
    permissions = Column(Text, nullable=True)

    __mapper_args__ = {
    'polymorphic_identity': 'ADMIN',
}