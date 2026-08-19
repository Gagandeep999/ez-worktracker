"""Create canonical company registration, tax account, and credential tables

Revision ID: 20260817_0009
Revises: 20260816_0008
Create Date: 2026-08-17
"""

from alembic import op
import sqlalchemy as sa


revision = "20260817_0009"
down_revision = "20260816_0008"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "company_registrations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("company_id", sa.Integer(), sa.ForeignKey("companies.id"), nullable=False),
        sa.Column("authority_name", sa.String(length=255), nullable=False),
        sa.Column("registry_type", sa.String(length=64), nullable=False, server_default="registry"),
        sa.Column("jurisdiction", sa.String(length=64), nullable=True),
        sa.Column("registration_number", sa.String(length=128), nullable=True),
        sa.Column("status", sa.String(length=64), nullable=True),
        sa.Column("effective_date", sa.Date(), nullable=True),
        sa.Column("end_date", sa.Date(), nullable=True),
        sa.Column("source", sa.String(length=128), nullable=True),
        sa.Column("last_verified_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_company_registrations_company_id", "company_registrations", ["company_id"], unique=False)

    op.create_table(
        "tax_accounts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("company_id", sa.Integer(), sa.ForeignKey("companies.id"), nullable=False),
        sa.Column("agency", sa.String(length=128), nullable=False),
        sa.Column("jurisdiction", sa.String(length=64), nullable=True),
        sa.Column("account_type", sa.String(length=128), nullable=True),
        sa.Column("account_number", sa.String(length=128), nullable=True),
        sa.Column("required_flag", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("status", sa.String(length=64), nullable=True),
        sa.Column("filing_frequency", sa.String(length=64), nullable=True),
        sa.Column("next_due_date", sa.Date(), nullable=True),
        sa.Column("last_filed_date", sa.Date(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_tax_accounts_company_id", "tax_accounts", ["company_id"], unique=False)

    op.create_table(
        "company_credentials",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("company_id", sa.Integer(), sa.ForeignKey("companies.id"), nullable=False),
        sa.Column("credential_kind", sa.String(length=128), nullable=False),
        sa.Column("agency", sa.String(length=128), nullable=True),
        sa.Column("jurisdiction", sa.String(length=64), nullable=True),
        sa.Column("key_name", sa.String(length=128), nullable=True),
        sa.Column("username", sa.String(length=255), nullable=True),
        sa.Column("secret_value_encrypted", sa.Text(), nullable=True),
        sa.Column("password_encrypted", sa.Text(), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_company_credentials_company_id", "company_credentials", ["company_id"], unique=False)

    op.execute(
        """
        INSERT INTO company_registrations (
            company_id,
            authority_name,
            registry_type,
            jurisdiction,
            registration_number,
            status,
            source,
            created_at,
            updated_at
        )
        SELECT
            c.id,
            'Corporations Canada',
            'federal',
            'Federal',
            c.corporation_number,
            c.status,
            'legacy_company_row',
            c.created_at,
            c.created_at
        FROM companies c
        WHERE c.corporation_number IS NOT NULL
        """
    )

    op.execute(
        """
        INSERT INTO tax_accounts (
            company_id,
            agency,
            jurisdiction,
            account_type,
            account_number,
            required_flag,
            status,
            created_at,
            updated_at
        )
        SELECT
            c.id,
            'CRA',
            'Federal',
            'Business Number',
            c.cra_business_number,
            TRUE,
            c.status,
            c.created_at,
            c.created_at
        FROM companies c
        WHERE c.cra_business_number IS NOT NULL
        """
    )

    op.execute(
        """
        INSERT INTO tax_accounts (
            company_id,
            agency,
            jurisdiction,
            account_type,
            account_number,
            required_flag,
            status,
            created_at,
            updated_at
        )
        SELECT
            c.id,
            'Revenu Québec',
            'QC',
            'Quebec Tax Account',
            COALESCE(c.revqc_neq_number, c.revqc_identification_number),
            TRUE,
            c.status,
            c.created_at,
            c.created_at
        FROM companies c
        WHERE COALESCE(c.revqc_neq_number, c.revqc_identification_number) IS NOT NULL
        """
    )

    op.execute(
        """
        INSERT INTO company_credentials (
            company_id,
            credential_kind,
            agency,
            jurisdiction,
            key_name,
            secret_value_encrypted,
            username,
            is_active,
            created_at,
            updated_at
        )
        SELECT
            c.id,
            'cra_corporation_key',
            'CRA',
            'Federal',
            'corporation_key',
            c.cra_corporation_key,
            NULL,
            TRUE,
            c.created_at,
            c.created_at
        FROM companies c
        WHERE c.cra_corporation_key IS NOT NULL
        """
    )

    op.execute(
        """
        INSERT INTO company_credentials (
            company_id,
            credential_kind,
            agency,
            jurisdiction,
            key_name,
            secret_value_encrypted,
            username,
            is_active,
            created_at,
            updated_at
        )
        SELECT
            c.id,
            'revqc_clicsequr_code',
            'Revenu Québec',
            'QC',
            'clicsequr_express_code',
            c.revqc_clicsequr_express_code,
            NULL,
            TRUE,
            c.created_at,
            c.created_at
        FROM companies c
        WHERE c.revqc_clicsequr_express_code IS NOT NULL
        """
    )

    op.execute(
        """
        INSERT INTO company_credentials (
            company_id,
            credential_kind,
            agency,
            jurisdiction,
            key_name,
            secret_value_encrypted,
            username,
            is_active,
            created_at,
            updated_at
        )
        SELECT
            c.id,
            'revqc_clicsequr_business_user_code',
            'Revenu Québec',
            'QC',
            'business_user_code',
            NULL,
            c.revqc_clicsequr_business_user_code,
            TRUE,
            c.created_at,
            c.created_at
        FROM companies c
        WHERE c.revqc_clicsequr_business_user_code IS NOT NULL
        """
    )

    op.execute(
        """
        INSERT INTO company_credentials (
            company_id,
            credential_kind,
            agency,
            jurisdiction,
            key_name,
            secret_value_encrypted,
            username,
            is_active,
            created_at,
            updated_at
        )
        SELECT
            c.id,
            'revqc_clicsequr_business_password',
            'Revenu Québec',
            'QC',
            'business_password',
            c.revqc_clicsequr_business_password,
            NULL,
            TRUE,
            c.created_at,
            c.created_at
        FROM companies c
        WHERE c.revqc_clicsequr_business_password IS NOT NULL
        """
    )

    op.execute(
        """
        INSERT INTO company_credentials (
            company_id,
            credential_kind,
            agency,
            jurisdiction,
            key_name,
            secret_value_encrypted,
            username,
            is_active,
            created_at,
            updated_at
        )
        SELECT
            c.id,
            'revqc_clicsequr_authenticator_code',
            'Revenu Québec',
            'QC',
            'authenticator_code',
            c.revqc_clicsequr_authenticator_code,
            NULL,
            TRUE,
            c.created_at,
            c.created_at
        FROM companies c
        WHERE c.revqc_clicsequr_authenticator_code IS NOT NULL
        """
    )

    op.execute(
        """
        INSERT INTO company_credentials (
            company_id,
            credential_kind,
            agency,
            jurisdiction,
            key_name,
            secret_value_encrypted,
            username,
            is_active,
            created_at,
            updated_at
        )
        SELECT
            c.id,
            'cra_authorization',
            'CRA',
            'Federal',
            'authorization',
            c.cra_authorization,
            NULL,
            TRUE,
            c.created_at,
            c.created_at
        FROM companies c
        WHERE c.cra_authorization IS NOT NULL
        """
    )

    op.execute(
        """
        INSERT INTO company_credentials (
            company_id,
            credential_kind,
            agency,
            jurisdiction,
            key_name,
            secret_value_encrypted,
            username,
            is_active,
            created_at,
            updated_at
        )
        SELECT
            c.id,
            'revqc_authorization',
            'Revenu Québec',
            'QC',
            'authorization',
            c.revqc_authorization,
            NULL,
            TRUE,
            c.created_at,
            c.created_at
        FROM companies c
        WHERE c.revqc_authorization IS NOT NULL
        """
    )


def downgrade() -> None:
    op.drop_index("ix_company_credentials_company_id", table_name="company_credentials")
    op.drop_index("ix_tax_accounts_company_id", table_name="tax_accounts")
    op.drop_index("ix_company_registrations_company_id", table_name="company_registrations")
    op.drop_table("company_credentials")
    op.drop_table("tax_accounts")
    op.drop_table("company_registrations")
