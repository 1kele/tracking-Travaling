"""Add optional descriptions and photo URLs to the catalog."""
from alembic import op
import sqlalchemy as sa

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    for table in ("cities", "places"):
        op.add_column(table, sa.Column("description", sa.Text(), nullable=True))
        op.add_column(table, sa.Column("image_url", sa.String(2048), nullable=True))


def downgrade() -> None:
    for table in ("places", "cities"):
        op.drop_column(table, "image_url")
        op.drop_column(table, "description")
