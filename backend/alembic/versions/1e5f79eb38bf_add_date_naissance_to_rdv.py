"""safe rendez_vous compatibility columns

Revision ID: 1e5f79eb38bf
Revises: b20ff844c363
Create Date: 2026-05-09 11:26:56.683086

This migration was cleaned after audit: it must not drop active tables or columns.
"""
from typing import Sequence, Union

from alembic import op

revision: str = "1e5f79eb38bf"
down_revision: Union[str, Sequence[str], None] = "b20ff844c363"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("ALTER TABLE rendez_vous ADD COLUMN IF NOT EXISTS patient_date_naissance DATE")
    op.execute("ALTER TABLE rendez_vous ADD COLUMN IF NOT EXISTS rappel_envoye BOOLEAN NOT NULL DEFAULT false")
    op.execute("ALTER TABLE rendez_vous ADD COLUMN IF NOT EXISTS motif_annulation VARCHAR NULL")
    op.execute("ALTER TABLE rendez_vous ADD COLUMN IF NOT EXISTS ip_address VARCHAR(45) NULL")
    op.execute("ALTER TABLE assistants ADD COLUMN IF NOT EXISTS premiere_connexion BOOLEAN NOT NULL DEFAULT true")
    op.execute("ALTER TABLE patients DROP CONSTRAINT IF EXISTS patients_email_key")
    op.execute("CREATE UNIQUE INDEX IF NOT EXISTS uq_patients_docteur_email ON patients (docteur_id, email) WHERE email IS NOT NULL")


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS uq_patients_docteur_email")
    op.execute("ALTER TABLE assistants DROP COLUMN IF EXISTS premiere_connexion")
    op.execute("ALTER TABLE rendez_vous DROP COLUMN IF EXISTS ip_address")
    op.execute("ALTER TABLE rendez_vous DROP COLUMN IF EXISTS motif_annulation")
    op.execute("ALTER TABLE rendez_vous DROP COLUMN IF EXISTS rappel_envoye")
    op.execute("ALTER TABLE rendez_vous DROP COLUMN IF EXISTS patient_date_naissance")
