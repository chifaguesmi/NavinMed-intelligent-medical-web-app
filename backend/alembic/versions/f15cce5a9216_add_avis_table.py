"""add avis table

Revision ID: f15cce5a9216
Revises: 1bec872abc77
Create Date: 2026-04-26 13:17:27.750859

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'f15cce5a9216'
down_revision: Union[str, Sequence[str], None] = '1bec872abc77'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass