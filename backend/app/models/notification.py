from datetime import datetime, date, timezone

from sqlalchemy import Column, String, Text, DateTime, Boolean, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
import uuid

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    recipient_id = Column(UUID(as_uuid=True), ForeignKey("utilisateurs.id"), nullable=False)
    message = Column(Text, nullable=True)
    type = Column(String(50), nullable=True)
    date_envoi = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    lu = Column(Boolean, nullable=True, default=False)
    assistant_id = Column(UUID(as_uuid=True), ForeignKey("utilisateurs.id"), nullable=True)
