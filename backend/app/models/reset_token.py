"""
Modèle pour tracker les tokens de réinitialisation de mot de passe.
Évite les replays/rejeus du même token.
"""

from sqlalchemy import Column, String, Boolean, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.core.database import Base
from datetime import datetime
import uuid


class ResetToken(Base):
    __tablename__ = "reset_tokens"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("utilisateurs.id"), nullable=False)
    token = Column(String(500), unique=True, nullable=False, index=True)
    
    # Track usage
    used = Column(Boolean, default=False, nullable=False)
    used_at = Column(DateTime, nullable=True)
    
    # Expiration
    expires_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    # Relationship
    user = relationship("Utilisateur", foreign_keys=[user_id])

    def is_valid(self) -> bool:
        """Check if token is valid: not used and not expired"""
        now = datetime.utcnow()
        return not self.used and self.expires_at > now

    def __repr__(self):
        return f"<ResetToken user_id={self.user_id}, used={self.used}, expires_at={self.expires_at}>"
