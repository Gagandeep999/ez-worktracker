"""Add company authorization tracking records

Revision ID: 20260826_0011
Revises: 20260818_0010
Create Date: 2026-08-26
"""

from alembic import op
import sqlalchemy as sa


revision = "20260826_0011"
down_revision = "20260818_0010"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "company_authorizations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("company_id", sa.Integer(), sa.ForeignKey("companies.id"), nullable=False),
        sa.Column("authority_name", sa.String(length=255), nullable=False),
        sa.Column("registry_type", sa.String(length=64), nullable=False, server_default="registry"),
        sa.Column("is_authorized", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("status", sa.String(length=64), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_company_authorizations_company_id", "company_authorizations", ["company_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_company_authorizations_company_id", table_name="company_authorizations")
    op.drop_table("company_authorizations")