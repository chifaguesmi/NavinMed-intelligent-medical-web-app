"""merge heads

Revision ID: 12e2feabdbe4
Revises: 3941c0394c0a
Create Date: 2026-04-03 09:46:34.452117

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '12e2feabdbe4'
down_revision: Union[str, Sequence[str], None] = '3941c0394c0a'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
