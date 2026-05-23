from sqlalchemy import Column, String, Text
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
import uuid

class AssistantAI(Base):
    __tablename__ = "assistant_ai"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    nom = Column(String(100), nullable=False)
    description = Column(Text, nullable=True)
    version = Column(String(50), nullable=False)

    messages_ai = relationship("MessageAI", backref="agent_ai")
    rapports_medicaux = relationship("RapportMedical", backref="agent")
