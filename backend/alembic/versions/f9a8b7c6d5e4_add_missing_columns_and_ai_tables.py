"""add missing columns and ai tables

Revision ID: f9a8b7c6d5e4
Revises: 42f53eaa6263
Create Date: 2026-06-21 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'f9a8b7c6d5e4'
down_revision: Union[str, Sequence[str], None] = '42f53eaa6263'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()

    # ── ordonnance_lignes: guard with IF NOT EXISTS ────────────────────────────
    conn.execute(sa.text(
        "ALTER TABLE ordonnance_lignes ADD COLUMN IF NOT EXISTS frequence VARCHAR"
    ))
    conn.execute(sa.text(
        "ALTER TABLE ordonnance_lignes ADD COLUMN IF NOT EXISTS quantite INTEGER"
    ))
    conn.execute(sa.text(
        "ALTER TABLE ordonnance_lignes ADD COLUMN IF NOT EXISTS voie_administration VARCHAR"
    ))
    conn.execute(sa.text(
        "ALTER TABLE ordonnance_lignes ADD COLUMN IF NOT EXISTS instructions TEXT"
    ))

    # ── patients: guard with IF NOT EXISTS ────────────────────────────────────
    conn.execute(sa.text(
        "ALTER TABLE patients ADD COLUMN IF NOT EXISTS chronic_diseases TEXT[]"
    ))
    conn.execute(sa.text(
        "ALTER TABLE patients ADD COLUMN IF NOT EXISTS current_medications TEXT[]"
    ))
    conn.execute(sa.text(
        "ALTER TABLE patients ADD COLUMN IF NOT EXISTS weight_kg NUMERIC(5,2)"
    ))

    # ── ordonnances: guard with IF NOT EXISTS ─────────────────────────────────
    conn.execute(sa.text(
        "DO $$ BEGIN "
        "  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'statutordonnance') THEN "
        "    CREATE TYPE statutordonnance AS ENUM ('active','expiree','annulee','renouvelee'); "
        "  END IF; "
        "END $$"
    ))
    conn.execute(sa.text(
        "ALTER TABLE ordonnances ADD COLUMN IF NOT EXISTS statut VARCHAR DEFAULT 'active' NOT NULL"
    ))
    conn.execute(sa.text(
        "ALTER TABLE ordonnances ADD COLUMN IF NOT EXISTS renouvellement INTEGER DEFAULT 0 NOT NULL"
    ))
    conn.execute(sa.text(
        "ALTER TABLE ordonnances ADD COLUMN IF NOT EXISTS date_expiration TIMESTAMPTZ"
    ))
    conn.execute(sa.text(
        "ALTER TABLE ordonnances ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ"
    ))

    # ── notifications: guard with IF NOT EXISTS ───────────────────────────────
    conn.execute(sa.text(
        "ALTER TABLE notifications ADD COLUMN IF NOT EXISTS assistant_id UUID"
    ))

    # ── AI tables: create only if missing ─────────────────────────────────────
    conn.execute(sa.text(
        "CREATE TABLE IF NOT EXISTS patient_allergies ("
        "  id UUID PRIMARY KEY,"
        "  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE NOT NULL,"
        "  medication_id UUID,"
        "  molecule VARCHAR(255),"
        "  drug_class VARCHAR(100),"
        "  reaction VARCHAR(255),"
        "  severity VARCHAR(20),"
        "  confirmed_date DATE,"
        "  notes TEXT"
        ")"
    ))
    conn.execute(sa.text(
        "CREATE TABLE IF NOT EXISTS drug_alerts ("
        "  id UUID PRIMARY KEY,"
        "  medication_id UUID,"
        "  molecule_name VARCHAR(255),"
        "  alert_type VARCHAR(50),"
        "  severity VARCHAR(20),"
        "  title VARCHAR(500),"
        "  description TEXT,"
        "  source VARCHAR(50) DEFAULT 'openfda',"
        "  openfda_id VARCHAR(100) UNIQUE,"
        "  is_active BOOLEAN DEFAULT TRUE,"
        "  alert_date DATE,"
        "  synced_at TIMESTAMPTZ DEFAULT now()"
        ")"
    ))
    conn.execute(sa.text(
        "CREATE TABLE IF NOT EXISTS banned_molecules ("
        "  id UUID PRIMARY KEY,"
        "  molecule_name VARCHAR(255) NOT NULL,"
        "  trade_names TEXT,"
        "  reason TEXT NOT NULL,"
        "  banned_by VARCHAR(50),"
        "  banned_date DATE,"
        "  country_scope VARCHAR(100) DEFAULT 'international',"
        "  source_url VARCHAR(500),"
        "  is_active BOOLEAN DEFAULT TRUE,"
        "  created_at TIMESTAMPTZ DEFAULT now()"
        ")"
    ))
    conn.execute(sa.text(
        "CREATE TABLE IF NOT EXISTS ai_audit_log ("
        "  id UUID PRIMARY KEY,"
        "  ordonnance_id UUID REFERENCES ordonnances(id),"
        "  patient_id UUID REFERENCES patients(id),"
        "  docteur_id UUID REFERENCES docteurs(id),"
        "  consultation_id UUID REFERENCES consultations(id),"
        "  alert_type VARCHAR(50),"
        "  alert_severity VARCHAR(20),"
        "  alert_message TEXT,"
        "  suggested_med_id UUID,"
        "  doctor_decision VARCHAR(20),"
        "  doctor_note TEXT,"
        "  logged_at TIMESTAMPTZ DEFAULT now()"
        ")"
    ))


def downgrade() -> None:
    conn = op.get_bind()
    conn.execute(sa.text("DROP TABLE IF EXISTS ai_audit_log"))
    conn.execute(sa.text("DROP TABLE IF EXISTS banned_molecules"))
    conn.execute(sa.text("DROP TABLE IF EXISTS drug_alerts"))
    conn.execute(sa.text("DROP TABLE IF EXISTS patient_allergies"))
    conn.execute(sa.text("ALTER TABLE notifications DROP COLUMN IF EXISTS assistant_id"))
    conn.execute(sa.text("ALTER TABLE ordonnances DROP COLUMN IF EXISTS updated_at"))
    conn.execute(sa.text("ALTER TABLE ordonnances DROP COLUMN IF EXISTS date_expiration"))
    conn.execute(sa.text("ALTER TABLE ordonnances DROP COLUMN IF EXISTS renouvellement"))
    conn.execute(sa.text("ALTER TABLE ordonnances DROP COLUMN IF EXISTS statut"))
    conn.execute(sa.text("DROP TYPE IF EXISTS statutordonnance"))
    conn.execute(sa.text("ALTER TABLE patients DROP COLUMN IF EXISTS weight_kg"))
    conn.execute(sa.text("ALTER TABLE patients DROP COLUMN IF EXISTS current_medications"))
    conn.execute(sa.text("ALTER TABLE patients DROP COLUMN IF EXISTS chronic_diseases"))
    conn.execute(sa.text("ALTER TABLE ordonnance_lignes DROP COLUMN IF EXISTS instructions"))
    conn.execute(sa.text("ALTER TABLE ordonnance_lignes DROP COLUMN IF EXISTS voie_administration"))
    conn.execute(sa.text("ALTER TABLE ordonnance_lignes DROP COLUMN IF EXISTS quantite"))
    conn.execute(sa.text("ALTER TABLE ordonnance_lignes DROP COLUMN IF EXISTS frequence"))
