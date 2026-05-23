from sqlalchemy import Column, String, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
import uuid

from app.core.database import Base

class AssistantMedecin(Base):
    __tablename__ = "assistant_medecin"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    assistant_id = Column(UUID(as_uuid=True), ForeignKey("assistants.id"))
    docteur_id = Column(UUID(as_uuid=True), ForeignKey("docteurs.id"))

    status = Column(String, default="pending")  # pending / accepted / rejected