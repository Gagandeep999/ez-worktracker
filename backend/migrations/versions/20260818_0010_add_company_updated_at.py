"""Add company updated timestamp used by the ORM model

Revision ID: 20260818_0010
Revises: 20260817_0009
Create Date: 2026-08-18
"""

from alembic import op
import sqlalchemy as sa


revision = "20260818_0010"
down_revision = "20260817_0009"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "companies",
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.execute("UPDATE companies SET updated_at = created_at WHERE updated_at IS NULL")


def downgrade() -> None:
    op.drop_column("companies", "updated_at")