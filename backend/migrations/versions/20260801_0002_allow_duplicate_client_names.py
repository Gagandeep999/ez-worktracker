"""allow duplicate client names

Revision ID: 20260801_0002
Revises: 20260801_0001
Create Date: 2026-08-01
"""

from alembic import op
import sqlalchemy as sa


revision = "20260801_0002"
down_revision = "20260801_0001"
branch_labels = None
depends_on = None


def _clients_table() -> sa.Table:
    return sa.Table(
        "clients",
        sa.MetaData(),
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("industry", sa.String(length=255), nullable=True),
        sa.Column("contact_email", sa.String(length=255), nullable=True),
        sa.Column("contact_phone", sa.String(length=64), nullable=True),
        sa.Column("address", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    if bind.dialect.name == "postgresql":
        for constraint in inspector.get_unique_constraints("clients"):
            if constraint.get("column_names") == ["name"]:
                op.drop_constraint(constraint["name"], "clients", type_="unique")
                break
        return

    op.execute("ALTER TABLE clients RENAME TO clients_old")
    op.create_table(
        "clients",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="Currently Active"),
        sa.Column("industry", sa.String(length=255), nullable=True),
        sa.Column("contact_email", sa.String(length=255), nullable=True),
        sa.Column("contact_phone", sa.String(length=64), nullable=True),
        sa.Column("address", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.execute(
        """
        INSERT INTO clients (id, name, status, industry, contact_email, contact_phone, address, created_at)
        SELECT id, name, status, industry, contact_email, contact_phone, address, created_at
        FROM clients_old
        """
    )
    op.drop_table("clients_old")


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    if bind.dialect.name == "postgresql":
        op.create_unique_constraint("uq_clients_name", "clients", ["name"])
        return

    op.execute("ALTER TABLE clients RENAME TO clients_new")
    op.create_table(
        "clients",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(length=255), nullable=False, unique=True),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="Currently Active"),
        sa.Column("industry", sa.String(length=255), nullable=True),
        sa.Column("contact_email", sa.String(length=255), nullable=True),
        sa.Column("contact_phone", sa.String(length=64), nullable=True),
        sa.Column("address", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.execute(
        """
        INSERT INTO clients (id, name, status, industry, contact_email, contact_phone, address, created_at)
        SELECT id, name, status, industry, contact_email, contact_phone, address, created_at
        FROM clients_new
        """
    )
    op.drop_table("clients_new")