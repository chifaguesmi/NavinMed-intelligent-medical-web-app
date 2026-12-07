import uuid
from sqlalchemy import Column, String, Boolean, Date, Text, DateTime
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
from app.core.database import Base


class DrugAlert(Base):
    __tablename__ = "drug_alerts"

    id            = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    medication_id = Column(UUID(as_uuid=True), nullable=True)
    molecule_name = Column(String(255), nullable=True)
    alert_type    = Column(String(50), nullable=True)
    severity      = Column(String(20), nullable=True)
    title         = Column(String(500), nullable=True)
    description   = Column(Text, nullable=True)
    source        = Column(String(50), default='openfda')
    openfda_id    = Column(String(100), unique=True, nullable=True)
    is_active     = Column(Boolean, default=True)
    alert_date    = Column(Date, nullable=True)
    synced_at     = Column(DateTime(timezone=True), server_default=func.now())