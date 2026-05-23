"""merge heads

Revision ID: ba9029d4e3e5
Revises: 86ae18d98757, cd4b495d698b
Create Date: 2026-04-28 12:43:06.446774

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'ba9029d4e3e5'
down_revision: Union[str, Sequence[str], None] = ('86ae18d98757', 'cd4b495d698b')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
