import uuid
from sqlalchemy import Column, String, Boolean, Date, Text, DateTime
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
from app.core.database import Base


class BannedMolecule(Base):
    __tablename__ = "banned_molecules"

    id            = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    molecule_name = Column(String(255), nullable=False)
    trade_names   = Column(Text, nullable=True)
    reason        = Column(Text, nullable=False)
    banned_by     = Column(String(50), nullable=True)
    banned_date   = Column(Date, nullable=True)
    country_scope = Column(String(100), default='international')
    source_url    = Column(String(500), nullable=True)
    is_active     = Column(Boolean, default=True)
    created_at    = Column(DateTime(timezone=True), server_default=func.now())