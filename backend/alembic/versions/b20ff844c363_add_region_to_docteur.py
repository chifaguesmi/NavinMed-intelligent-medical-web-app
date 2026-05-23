"""add_region_to_docteur

Revision ID: b20ff844c363
Revises: 3f236c319077
Create Date: 2026-05-06 19:44:30.066137

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'b20ff844c363'
down_revision: Union[str, Sequence[str], None] = '3f236c319077'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('docteurs', sa.Column('region', sa.String(length=100), nullable=True))


def downgrade() -> None:
    op.drop_column('docteurs', 'region')