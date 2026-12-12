"""Add victim WhatsApp number and bank freeze tracking for evidence and cyber cases."""

import sqlalchemy as sa
from alembic import op

revision = "0014"
down_revision = "0013"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("victim_evidence", sa.Column("victim_phone", sa.String(32), nullable=True))
    op.add_column(
        "victim_evidence",
        sa.Column("freeze_status", sa.String(24), server_default="pending", nullable=False),
    )
    op.add_column("victim_evidence", sa.Column("frozen_amount", sa.Float(), nullable=True))
    op.add_column("victim_evidence", sa.Column("frozen_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column(
        "victim_evidence",
        sa.Column("frozen_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
    )

    op.create_table(
        "bank_freezes",
        sa.Column("id", sa.Uuid(), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("crime_id", sa.Uuid(), sa.ForeignKey("crimes.id", ondelete="CASCADE"), nullable=True, unique=True),
        sa.Column(
            "evidence_id",
            sa.Uuid(),
            sa.ForeignKey("victim_evidence.id", ondelete="CASCADE"),
            nullable=True,
            unique=True,
        ),
        sa.Column("bank_name", sa.String(120), nullable=False),
        sa.Column("reference", sa.String(120), nullable=False),
        sa.Column("victim_phone", sa.String(32), nullable=True),
        sa.Column("frozen_amount", sa.Float(), nullable=True),
        sa.Column("note", sa.String(500), nullable=True),
        sa.Column("status", sa.String(24), server_default="frozen", nullable=False),
        sa.Column("twilio_sid", sa.String(80), nullable=True),
        sa.Column("twilio_status", sa.String(32), nullable=True),
        sa.Column("frozen_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("frozen_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_bank_freezes_reference", "bank_freezes", ["reference"])


def downgrade():
    op.drop_index("ix_bank_freezes_reference", table_name="bank_freezes")
    op.drop_table("bank_freezes")
    op.drop_column("victim_evidence", "frozen_by")
    op.drop_column("victim_evidence", "frozen_at")
    op.drop_column("victim_evidence", "frozen_amount")
    op.drop_column("victim_evidence", "freeze_status")
    op.drop_column("victim_evidence", "victim_phone")
