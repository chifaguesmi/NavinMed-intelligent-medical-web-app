"""make message ai patient nullable

Revision ID: a1981e1ee271
Revises: 1e5f79eb38bf
Create Date: 2026-05-17 21:30:37.586311

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '840d073202c3'
down_revision: Union[str, Sequence[str], None] = '1e5f79eb38bf'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade():
    op.alter_column(
        "messages_ai",
        "patient_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=True,
    )


def downgrade():
    op.alter_column(
        "messages_ai",
        "patient_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=False,
    )
