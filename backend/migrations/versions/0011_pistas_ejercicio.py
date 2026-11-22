"""pistas escritas por el equipo para cada ejercicio (si no hay, se usa la pista general)"""
from alembic import op

revision = "0011"
down_revision = "0010"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
    CREATE TABLE pistas_ejercicio (
        ejercicio_id    UUID PRIMARY KEY REFERENCES ejercicios(id) ON DELETE CASCADE,
        pista1          TEXT NOT NULL CHECK (char_length(pista1) BETWEEN 3 AND 300),
        pista2          TEXT CHECK (char_length(pista2) <= 300),
        actualizado_por UUID REFERENCES usuarios(id) ON DELETE SET NULL,
        actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    """)


def downgrade() -> None:
    op.execute("DROP TABLE pistas_ejercicio;")
