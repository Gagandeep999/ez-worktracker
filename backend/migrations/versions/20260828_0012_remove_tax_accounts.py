"""Remove redundant tax accounts table

Revision ID: 20260828_0012
Revises: 20260826_0011
Create Date: 2026-08-28
"""

from alembic import op


revision = "20260828_0012"
down_revision = "20260826_0011"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_index("ix_tax_accounts_company_id", table_name="tax_accounts")
    op.drop_table("tax_accounts")


def downgrade() -> None:
    raise NotImplementedError("The removed tax_accounts table cannot be restored without a data migration")
