"""add reset_tokens table

Revision ID: a9c2d7f1e5b8
Revises: d3fdcea8a704
Create Date: 2026-03-13 15:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = 'a9c2d7f1e5b8'
down_revision: Union[str, Sequence[str], None] = 'd3fdcea8a704'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema - Create reset_tokens table."""
    op.create_table(
        'reset_tokens',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False, server_default=sa.func.gen_random_uuid()),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('token', sa.String(500), nullable=False),
        sa.Column('used', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('used_at', sa.DateTime(), nullable=True),
        sa.Column('expires_at', sa.DateTime(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(['user_id'], ['utilisateurs.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('token'),
    )
    # Create index on token for faster lookups
    op.create_index(op.f('ix_reset_tokens_token'), 'reset_tokens', ['token'], unique=True)
    # Create index on user_id for faster queries by user
    op.create_index(op.f('ix_reset_tokens_user_id'), 'reset_tokens', ['user_id'])


def downgrade() -> None:
    """Downgrade schema - Drop reset_tokens table."""
    op.drop_index(op.f('ix_reset_tokens_user_id'), table_name='reset_tokens')
    op.drop_index(op.f('ix_reset_tokens_token'), table_name='reset_tokens')
    op.drop_table('reset_tokens')
