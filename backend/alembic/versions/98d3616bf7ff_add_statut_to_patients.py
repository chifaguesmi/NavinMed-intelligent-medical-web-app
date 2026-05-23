"""add statut to patients

Revision ID: 98d3616bf7ff
Revises: d8ec5b1986f0
Create Date: 2026-04-12 15:01:56.627807

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '98d3616bf7ff'
down_revision: Union[str, Sequence[str], None] = 'd8ec5b1986f0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('patients', sa.Column('statut', sa.String(length=50), nullable=True, server_default='Suivi régulier'))


def downgrade() -> None:
    op.drop_column('patients', 'statut')