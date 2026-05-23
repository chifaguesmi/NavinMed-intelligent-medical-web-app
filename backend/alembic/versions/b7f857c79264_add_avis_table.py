"""add avis table

Revision ID: b7f857c79264
Revises: f15cce5a9216
Create Date: 2026-04-26 16:19:41.805184

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = 'b7f857c79264'
down_revision: Union[str, Sequence[str], None] = 'f15cce5a9216'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass

def downgrade() -> None:
    pass