"""Index OCR chunks from victim evidence."""
import sqlalchemy as sa
from alembic import op
from pgvector.sqlalchemy import Vector

revision = "0011"
down_revision = "0010"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("victim_evidence", sa.Column("ocr_status", sa.String(20), server_default="pending", nullable=False))
    op.add_column("victim_evidence", sa.Column("ocr_method", sa.String(120)))
    op.create_table(
        "victim_evidence_chunks",
        sa.Column("evidence_id", sa.Uuid(), sa.ForeignKey("victim_evidence.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("position", sa.Integer(), primary_key=True),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("tokens", sa.Integer(), nullable=False),
        sa.Column("embedding", Vector(384), nullable=True),
    )
    op.execute("CREATE INDEX ix_victim_evidence_chunks_search ON victim_evidence_chunks USING GIN (to_tsvector('simple', content))")


def downgrade():
    op.drop_table("victim_evidence_chunks")
    op.drop_column("victim_evidence", "ocr_method")
    op.drop_column("victim_evidence", "ocr_status")
