"""add statut docs signature to docteur

Revision ID: 86ae18d98757
Revises: b7f857c79264
Create Date: 2026-04-26 17:37:22.572395

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = '86ae18d98757'
down_revision: Union[str, Sequence[str], None] = 'b7f857c79264'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass