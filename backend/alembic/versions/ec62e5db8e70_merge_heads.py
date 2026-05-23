"""merge heads

Revision ID: ec62e5db8e70
Revises: ba9029d4e3e5
Create Date: 2026-04-28 12:46:29.026638

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'ec62e5db8e70'
down_revision: Union[str, Sequence[str], None] = 'ba9029d4e3e5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
