"""add company corporation number

Revision ID: 20260810_0004
Revises: 20260802_0003
Create Date: 2026-08-10
"""

from alembic import op
import sqlalchemy as sa


revision = "20260810_0004"
down_revision = "20260802_0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("companies", sa.Column("corporation_number", sa.String(length=64), nullable=True))


def downgrade() -> None:
    op.drop_column("companies", "corporation_number")