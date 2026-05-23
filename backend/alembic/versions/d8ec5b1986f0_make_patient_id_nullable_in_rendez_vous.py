"""make patient_id nullable in rendez_vous

Revision ID: d8ec5b1986f0
Revises: 12e2feabdbe4
Create Date: 2026-04-03

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = 'd8ec5b1986f0'
down_revision: Union[str, None] = '12e2feabdbe4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Only make patient_id nullable
    op.alter_column('rendez_vous', 'patient_id', nullable=True)


def downgrade() -> None:
    op.alter_column('rendez_vous', 'patient_id', nullable=False)