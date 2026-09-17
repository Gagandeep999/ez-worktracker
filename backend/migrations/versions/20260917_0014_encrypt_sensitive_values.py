"""Encrypt existing SIN and company credential values

Revision ID: 20260917_0014
Revises: 20260828_0013
Create Date: 2026-09-17
"""

import sqlalchemy as sa
from alembic import op
from cryptography.fernet import Fernet, InvalidToken

from app.core.config import settings


revision = "20260917_0014"
down_revision = "20260828_0013"
branch_labels = None
depends_on = None


def _get_fernet() -> Fernet:
    key = settings.pii_encryption_key
    if not key:
        raise RuntimeError("PII_ENCRYPTION_KEY must be configured before running this migration")
    return Fernet(key.encode("utf-8"))


def _encrypt_existing(fernet: Fernet, value: str | None) -> str | None:
    if value is None:
        return None
    try:
        fernet.decrypt(value.encode("utf-8"))
        return value
    except InvalidToken:
        return fernet.encrypt(value.encode("utf-8")).decode("utf-8")


def _encrypt_columns(connection: sa.Connection, table_name: str, column_names: tuple[str, ...], fernet: Fernet) -> None:
    table = sa.table(
        table_name,
        sa.column("id", sa.Integer),
        *(sa.column(column_name, sa.Text) for column_name in column_names),
    )
    rows = connection.execute(sa.select(table)).mappings().all()
    for row in rows:
        values = {
            column_name: _encrypt_existing(fernet, row[column_name])
            for column_name in column_names
        }
        connection.execute(
            table.update().where(table.c.id == row["id"]).values(**values)
        )


def upgrade() -> None:
    fernet = _get_fernet()
    connection = op.get_bind()

    with op.batch_alter_table("clients") as batch_op:
        batch_op.alter_column("sin", existing_type=sa.String(length=11), type_=sa.Text())

    _encrypt_columns(connection, "clients", ("sin",), fernet)
    _encrypt_columns(
        connection,
        "company_credentials",
        ("username", "secret_value_encrypted", "password_encrypted"),
        fernet,
    )


def downgrade() -> None:
    raise NotImplementedError("Encrypted values cannot be safely downgraded")