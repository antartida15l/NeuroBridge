"""supervisión en vivo: estado de la sesión y alertas para la zona de padres"""
from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
    ALTER TABLE sesiones
        ADD COLUMN estado_vivo    JSONB NOT NULL DEFAULT '{}'::jsonb,   -- solo etiquetas y números
        ADD COLUMN actualizado_en TIMESTAMPTZ;

    -- Avisos para el adulto. Solo etiquetas: nunca imágenes ni texto libre.
    CREATE TABLE alertas_padres (
        id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        sesion_id UUID NOT NULL REFERENCES sesiones(id) ON DELETE CASCADE,
        nino_id   UUID NOT NULL REFERENCES ninos(id) ON DELETE CASCADE,
        motivo    TEXT NOT NULL CHECK (motivo IN ('atencion_baja','ausente','malestar','concentracion')),
        accion    TEXT NOT NULL CHECK (accion IN ('aviso_voz','pausa','juego','premio')),
        t         INTEGER NOT NULL CHECK (t BETWEEN 0 AND 14400),
        creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
        leida_en  TIMESTAMPTZ
    );
    CREATE INDEX ix_alertas_nino_fecha ON alertas_padres(nino_id, creado_en DESC);
    CREATE INDEX ix_alertas_sin_leer ON alertas_padres(nino_id) WHERE leida_en IS NULL;
    """)


def downgrade() -> None:
    op.execute("""
    DROP TABLE IF EXISTS alertas_padres;
    ALTER TABLE sesiones DROP COLUMN actualizado_en, DROP COLUMN estado_vivo;
    """)