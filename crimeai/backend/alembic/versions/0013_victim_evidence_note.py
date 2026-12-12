"""Add an optional note to victim evidence."""

import sqlalchemy as sa
from alembic import op

revision = "0013"
down_revision = "0012"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("victim_evidence", sa.Column("note", sa.String(500), nullable=True))


def downgrade():
    op.drop_column("victim_evidence", "note")
