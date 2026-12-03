"""sprint_results

Revision ID: b7c1e2a9f4d0
Revises: 8d15cb66515a
Create Date: 2026-12-03 21:10:00
"""
from alembic import op
import sqlalchemy as sa


revision = "b7c1e2a9f4d0"
down_revision = "8d15cb66515a"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "sprint_results",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("race_id", sa.Integer(), nullable=False),
        sa.Column("driver_id", sa.Integer(), nullable=False),
        sa.Column("constructor_id", sa.Integer(), nullable=False),
        sa.Column("grid", sa.Integer(), nullable=True),
        sa.Column("position", sa.Integer(), nullable=True),
        sa.Column("position_text", sa.String(length=16), nullable=True),
        sa.Column("points", sa.Float(), nullable=False),
        sa.Column("laps", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=64), nullable=True),
        sa.ForeignKeyConstraint(["constructor_id"], ["constructors.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["driver_id"], ["drivers.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["race_id"], ["races.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("race_id", "driver_id", name="uq_sprint_result_race_driver"),
    )
    op.create_index(op.f("ix_sprint_results_race_id"), "sprint_results", ["race_id"], unique=False)
    op.create_index(op.f("ix_sprint_results_driver_id"), "sprint_results", ["driver_id"], unique=False)
    op.create_index(op.f("ix_sprint_results_constructor_id"), "sprint_results", ["constructor_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_sprint_results_constructor_id"), table_name="sprint_results")
    op.drop_index(op.f("ix_sprint_results_driver_id"), table_name="sprint_results")
    op.drop_index(op.f("ix_sprint_results_race_id"), table_name="sprint_results")
    op.drop_table("sprint_results")
