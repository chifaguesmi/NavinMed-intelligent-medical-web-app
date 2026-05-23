"""add commentaire to avis

Revision ID: cd4b495d698b
Revises: f15cce5a9216
Create Date: 2026-04-26 15:25:49.207823

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = 'cd4b495d698b'
down_revision: Union[str, Sequence[str], None] = 'f15cce5a9216'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('avis', sa.Column('commentaire', sa.String(), nullable=True))


def downgrade() -> None:
    op.drop_column('avis', 'commentaire')
