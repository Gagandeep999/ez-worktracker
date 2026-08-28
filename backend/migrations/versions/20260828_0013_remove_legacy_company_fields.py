"""Remove legacy company credential and tax columns

Revision ID: 20260828_0013
Revises: 20260828_0012
Create Date: 2026-08-28
"""

from alembic import op


revision = "20260828_0013"
down_revision = "20260828_0012"
branch_labels = None
depends_on = None


LEGACY_COMPANY_COLUMNS = (
    "cra_business_number",
    "cra_corporation_key",
    "cra_authorization",
    "cra_manage_corporation",
    "revqc_neq_number",
    "revqc_identification_number",
    "revqc_clicsequr_express_code",
    "revqc_clicsequr_business_user_code",
    "revqc_clicsequr_business_password",
    "revqc_clicsequr_authenticator_code",
    "revqc_authorization",
)


def upgrade() -> None:
    for column_name in LEGACY_COMPANY_COLUMNS:
        op.drop_column("companies", column_name)


def downgrade() -> None:
    raise NotImplementedError("The removed company columns cannot be restored without a data migration")
