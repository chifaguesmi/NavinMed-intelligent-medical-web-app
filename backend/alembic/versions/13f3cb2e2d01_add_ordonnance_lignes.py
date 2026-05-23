"""add ordonnance lignes

Revision ID: 13f3cb2e2d01
Revises: 840d073202c3
Create Date: 2026-05-18 16:02:48.243885

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = '13f3cb2e2d01'
down_revision: Union[str, Sequence[str], None] = '840d073202c3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "ordonnances",
        sa.Column(
            "date_creation",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
    )

    op.add_column(
        "ordonnances",
        sa.Column("notes", sa.Text(), nullable=True),
    )

    op.create_table(
        "ordonnance_lignes",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
        ),
        sa.Column(
            "ordonnance_id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
        ),
        sa.Column("medicament", sa.String(), nullable=False),
        sa.Column("dosage", sa.String(), nullable=True),
        sa.Column("duree", sa.Integer(), nullable=True),
        sa.ForeignKeyConstraint(
            ["ordonnance_id"],
            ["ordonnances.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_index(
        "ix_ordonnance_lignes_ordonnance_id",
        "ordonnance_lignes",
        ["ordonnance_id"],
        unique=False,
    )

    # Needed for gen_random_uuid() during backfill
    op.execute('CREATE EXTENSION IF NOT EXISTS "pgcrypto";')

    # Move old ordonnance medication data into ordonnance_lignes
    op.execute(
        """
        INSERT INTO ordonnance_lignes (
            id,
            ordonnance_id,
            medicament,
            dosage,
            duree
        )
        SELECT
            gen_random_uuid(),
            id,
            medicament,
            dosage,
            duree
        FROM ordonnances
        WHERE medicament IS NOT NULL
          AND TRIM(medicament) <> '';
        """
    )


def downgrade() -> None:
    op.drop_index(
        "ix_ordonnance_lignes_ordonnance_id",
        table_name="ordonnance_lignes",
    )

    op.drop_table("ordonnance_lignes")

    op.drop_column("ordonnances", "notes")
    op.drop_column("ordonnances", "date_creation")
