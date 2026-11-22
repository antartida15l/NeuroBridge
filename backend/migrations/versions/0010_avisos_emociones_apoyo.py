"""fases B, C y D: preferencias de avisos, emociones por sesión y pistas de apoyo"""
from alembic import op

revision = "0010"
down_revision = "0009"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
    -- B) Lo que la familia decide sobre los avisos (una fila por cuenta; la lee también el equipo del niño)
    CREATE TABLE preferencias_avisos (
        padre_id       UUID PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
        datos          JSONB NOT NULL,
        actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    -- C) Resumen de emociones y atención de cada sesión, calculado en el navegador del niño.
    --    Solo números y etiquetas (nunca imágenes). Se borra con la sesión.
    CREATE TABLE emociones_sesion (
        sesion_id  UUID PRIMARY KEY REFERENCES sesiones(id) ON DELETE CASCADE,
        nino_id    UUID NOT NULL REFERENCES ninos(id) ON DELETE CASCADE,
        resumen    JSONB NOT NULL,
        creado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX ix_emociones_nino ON emociones_sesion(nino_id, creado_en DESC);

    -- D) Cada pista pedida (para no repetirla y para el reporte)
    CREATE TABLE pistas_usadas (
        id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        sesion_id    UUID NOT NULL REFERENCES sesiones(id) ON DELETE CASCADE,
        ejercicio_id UUID NOT NULL,
        nivel        SMALLINT NOT NULL CHECK (nivel BETWEEN 1 AND 3),
        creado_en    TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX ix_pistas_sesion ON pistas_usadas(sesion_id);
    """)


def downgrade() -> None:
    op.execute("DROP TABLE pistas_usadas; DROP TABLE emociones_sesion; DROP TABLE preferencias_avisos;")
