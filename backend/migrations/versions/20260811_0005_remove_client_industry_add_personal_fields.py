"""remove client industry and add personal fields

Revision ID: 20260811_0005
Revises: 20260810_0004
Create Date: 2026-08-11
"""

from alembic import op
import sqlalchemy as sa


revision = "20260811_0005"
down_revision = "20260810_0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("clients") as batch_op:
        batch_op.add_column(sa.Column("date_of_birth", sa.Date(), nullable=True))
        batch_op.add_column(sa.Column("sin", sa.String(length=11), nullable=True))
        batch_op.drop_column("industry")


def downgrade() -> None:
    with op.batch_alter_table("clients") as batch_op:
        batch_op.add_column(sa.Column("industry", sa.String(length=255), nullable=True))
        batch_op.drop_column("sin")
        batch_op.drop_column("date_of_birth")