"""jobs.lang accepts "auto"; jobs.lang_confidence for auto-detected jobs

Copy into your Alembic versions folder and set down_revision to your current head (`alembic heads`),
or generate it with `alembic revision --autogenerate -m "job lang auto"` and compare with the operations below.
"""
import sqlalchemy as sa
from alembic import op

revision = "job_lang_auto"
down_revision = None  # <-- set to the current head revision id
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("jobs") as batch:  # batch mode keeps it working on SQLite too
        batch.alter_column("lang", existing_type=sa.String(2), type_=sa.String(4), existing_nullable=False)
        batch.add_column(sa.Column("lang_confidence", sa.Float(), nullable=True))


def downgrade() -> None:
    op.execute("UPDATE jobs SET lang = 'en' WHERE lang = 'auto'")  # unfinished auto jobs would not fit in 2 chars
    with op.batch_alter_table("jobs") as batch:
        batch.drop_column("lang_confidence")
        batch.alter_column("lang", existing_type=sa.String(4), type_=sa.String(2), existing_nullable=False)
