"""historial de aprendizaje: notas y conclusiones del especialista y de la familia"""
from alembic import op

revision = "0012"
down_revision = "0011"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
    CREATE TABLE notas_aprendizaje (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        nino_id     UUID NOT NULL REFERENCES ninos(id) ON DELETE CASCADE,
        autor_id    UUID REFERENCES usuarios(id) ON DELETE SET NULL,
        autor_rol   TEXT NOT NULL CHECK (autor_rol IN ('padre','especialista')),
        tipo        TEXT NOT NULL DEFAULT 'conclusion'
                    CHECK (tipo IN ('conclusion','recomendacion','observacion')),
        estilo_sugerido TEXT CHECK (estilo_sugerido IN ('visual','auditivo','lectoescritura','movimiento','mixto')),
        texto       TEXT NOT NULL CHECK (char_length(texto) BETWEEN 3 AND 1500),
        creado_en   TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX ix_notas_aprendizaje_nino ON notas_aprendizaje(nino_id, creado_en DESC);
    """)


def downgrade() -> None:
    op.execute("DROP TABLE notas_aprendizaje;")
