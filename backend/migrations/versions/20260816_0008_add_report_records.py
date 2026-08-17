"""add report records

Revision ID: 20260816_0008
Revises: 20260813_0007
Create Date: 2026-08-16
"""

from alembic import op
import sqlalchemy as sa


revision = "20260816_0008"
down_revision = "20260813_0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "report_records",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("company_id", sa.Integer(), sa.ForeignKey("companies.id"), nullable=False),
        sa.Column("report_name", sa.String(length=255), nullable=False),
        sa.Column("period", sa.String(length=128), nullable=False),
        sa.Column("due_date", sa.Date(), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="Not started"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_report_records_company_id", "report_records", ["company_id"], unique=False)
    op.create_index("ix_report_records_due_date", "report_records", ["due_date"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_report_records_due_date", table_name="report_records")
    op.drop_index("ix_report_records_company_id", table_name="report_records")
    op.drop_table("report_records")
