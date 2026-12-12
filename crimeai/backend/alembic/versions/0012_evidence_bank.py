"""Route victim evidence to one bank profile."""
import sqlalchemy as sa
from alembic import op

revision = "0012"
down_revision = "0011"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("victim_evidence", sa.Column("bank_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")))
    op.create_index("ix_victim_evidence_bank", "victim_evidence", ["bank_id"])


def downgrade():
    op.drop_index("ix_victim_evidence_bank", table_name="victim_evidence")
    op.drop_column("victim_evidence", "bank_id")
