"""add report requirement next due date

Revision ID: 20260802_0003
Revises: 20260801_0002
Create Date: 2026-08-02
"""

from alembic import op
import sqlalchemy as sa


revision = "20260802_0003"
down_revision = "20260801_0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("report_requirements", sa.Column("next_due_date", sa.Date(), nullable=True))


def downgrade() -> None:
    op.drop_column("report_requirements", "next_due_date")