"""add ip_address to rendez_vous

Revision ID: e400960f3584
Revises: d6c40622bf73
Create Date: 2026-04-29 01:37:22.877198

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e400960f3584'
down_revision: Union[str, Sequence[str], None] = 'd6c40622bf73'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('rendez_vous', sa.Column('ip_address', sa.String(length=45), nullable=True))


def downgrade() -> None:
    op.drop_column('rendez_vous', 'ip_address')
