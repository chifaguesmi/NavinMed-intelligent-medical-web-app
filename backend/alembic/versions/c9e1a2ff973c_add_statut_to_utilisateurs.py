"""add statut to utilisateurs

Revision ID: c9e1a2ff973c
Revises: f15cce5a9216
Create Date: 2026-04-26

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = 'c9e1a2ff973c'
down_revision: Union[str, Sequence[str], None] = 'f15cce5a9216'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('utilisateurs',
        sa.Column('statut_compte', sa.String(20), nullable=False, server_default='ACTIF')
    )


def downgrade() -> None:
    op.drop_column('utilisateurs', 'statut_compte')