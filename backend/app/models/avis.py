from sqlalchemy import Column, String, Integer, ForeignKey, DateTime
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
import uuid
from app.core.database import Base

class Avis(Base):
    __tablename__ = "avis"

    id         = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    docteur_id = Column(UUID(as_uuid=True), ForeignKey("docteurs.id", ondelete="CASCADE"), nullable=False)
    nom_patient = Column(String(100), nullable=False)
    note       = Column(Integer, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())