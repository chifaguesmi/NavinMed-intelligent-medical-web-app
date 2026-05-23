"""make legacy ordonnance fields nullable

Revision ID: 42f53eaa6263
Revises: 13f3cb2e2d01
Create Date: 2026-05-18 16:54:27.705200

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '42f53eaa6263'
down_revision: Union[str, Sequence[str], None] = '13f3cb2e2d01'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column(
        "ordonnances",
        "medicament",
        existing_type=sa.String(),
        nullable=True,
    )
    op.alter_column(
        "ordonnances",
        "dosage",
        existing_type=sa.String(),
        nullable=True,
    )
    op.alter_column(
        "ordonnances",
        "duree",
        existing_type=sa.Integer(),
        nullable=True,
    )


def downgrade() -> None:
    op.alter_column(
        "ordonnances",
        "medicament",
        existing_type=sa.String(),
        nullable=False,
    )
    op.alter_column(
        "ordonnances",
        "dosage",
        existing_type=sa.String(),
        nullable=True,
    )
    op.alter_column(
        "ordonnances",
        "duree",
        existing_type=sa.Integer(),
        nullable=True,
    )