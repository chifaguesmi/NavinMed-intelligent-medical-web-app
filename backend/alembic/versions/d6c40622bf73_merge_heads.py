"""merge heads

Revision ID: d6c40622bf73
Revises: ec62e5db8e70
Create Date: 2026-04-28 12:50:43.795469

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd6c40622bf73'
down_revision: Union[str, Sequence[str], None] = 'ec62e5db8e70'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
