"""merge heads

Revision ID: d065f61a813e
Revises: 1f0f9ab74af0, 98d3616bf7ff
Create Date: 2026-04-14 13:01:27.932269

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd065f61a813e'
down_revision: Union[str, Sequence[str], None] = ('1f0f9ab74af0', '98d3616bf7ff')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
