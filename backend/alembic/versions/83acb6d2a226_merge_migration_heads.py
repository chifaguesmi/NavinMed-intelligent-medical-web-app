"""merge migration heads

Revision ID: 83acb6d2a226
Revises: a8fb9e6c0847, a9c2d7f1e5b8
Create Date: 2026-03-18 02:49:35.201450

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '83acb6d2a226'
down_revision: Union[str, Sequence[str], None] = ('a8fb9e6c0847', 'a9c2d7f1e5b8')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
