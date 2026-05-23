"""merge_heads

Revision ID: 3f236c319077
Revises: 0eed45e4492c, 6d568a44310e, c9e1a2ff973c
Create Date: 2026-05-06 19:43:51.657426

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '3f236c319077'
down_revision: Union[str, Sequence[str], None] = ('0eed45e4492c', '6d568a44310e', 'c9e1a2ff973c')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
