"""add_statut_to_consultation

Revision ID: b511b508b2ce
Revises: b7b679e9493b
Create Date: 2026-03-30 12:36:25.364536

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import text


# revision identifiers, used by Alembic.
revision: str = 'b511b508b2ce'
down_revision: Union[str, Sequence[str], None] = 'b7b679e9493b'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade():
    conn = op.get_bind()
    result = conn.execute(text("SELECT column_name FROM information_schema.columns WHERE table_name='consultations' AND column_name='statut'"))
    if not result.fetchone():
        op.add_column('consultations', sa.Column('statut', sa.String(length=20), nullable=False, server_default='Terminée'))

def downgrade() -> None:
    op.drop_column('consultations', 'statut')
