"""Persist route mode, optimization and exact provider duration."""
from alembic import op
import sqlalchemy as sa

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("routes", sa.Column("mode", sa.String(16), nullable=False, server_default="walking"))
    op.add_column("routes", sa.Column("optimized", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("routes", sa.Column("duration_seconds", sa.Float(), nullable=True))
    op.create_check_constraint("ck_routes_mode", "routes", "mode IN ('walking', 'driving')")


def downgrade() -> None:
    op.drop_constraint("ck_routes_mode", "routes", type_="check")
    for name in ("duration_seconds", "optimized", "mode"):
        op.drop_column("routes", name)
