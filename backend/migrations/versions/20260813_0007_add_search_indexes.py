"""add search indexes

Revision ID: 20260813_0007
Revises: 20260812_0006
Create Date: 2026-08-13
"""

from alembic import op


revision = "20260813_0007"
down_revision = "20260812_0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_index("ix_clients_name", "clients", ["name"], unique=False)
    op.create_index("ix_clients_contact_phone", "clients", ["contact_phone"], unique=False)
    op.create_index("ix_companies_name", "companies", ["name"], unique=False)
    op.create_index("ix_companies_contact_phone", "companies", ["contact_phone"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_companies_contact_phone", table_name="companies")
    op.drop_index("ix_companies_name", table_name="companies")
    op.drop_index("ix_clients_contact_phone", table_name="clients")
    op.drop_index("ix_clients_name", table_name="clients")
