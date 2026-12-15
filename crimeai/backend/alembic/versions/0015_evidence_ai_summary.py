"""Store AI document verification summary and confidence on victim evidence."""

import sqlalchemy as sa
from alembic import op

revision = "0015"
down_revision = "0014"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("victim_evidence", sa.Column("ai_summary", sa.String(300), nullable=True))
    op.add_column("victim_evidence", sa.Column("ai_confidence", sa.Float(), nullable=True))


def downgrade():
    op.drop_column("victim_evidence", "ai_confidence")
    op.drop_column("victim_evidence", "ai_summary")
