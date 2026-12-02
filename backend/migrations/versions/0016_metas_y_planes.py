"""metas con recompensa que pone la familia y plan de trabajo del especialista

- metas: «si completas 5 sesiones esta semana → vamos al parque». El avance se calcula de las
  sesiones entre desde y hasta (no se guarda, así no se desincroniza).
- planes_trabajo: el especialista con acceso vigente fija objetivos (actividad, estilo, nivel máximo,
  preguntas por sesión) y el sistema los aplica solo al abrir cada sesión. La familia lo ve y lo puede quitar.
"""
from alembic import op

revision = "0016"
down_revision = "0015"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
    CREATE TABLE metas (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        nino_id     UUID NOT NULL REFERENCES ninos(id) ON DELETE CASCADE,
        tipo        TEXT NOT NULL CHECK (tipo IN ('sesiones','aciertos','minutos')),
        objetivo    INT NOT NULL CHECK (objetivo BETWEEN 1 AND 1000),
        recompensa  TEXT NOT NULL CHECK (char_length(recompensa) BETWEEN 2 AND 80),
        desde       DATE NOT NULL,
        hasta       DATE NOT NULL,
        creado_en   TIMESTAMPTZ NOT NULL DEFAULT now(),
        cancelada_en TIMESTAMPTZ,
        CONSTRAINT ck_meta_fechas CHECK (hasta >= desde AND hasta <= desde + 60)
    );
    CREATE INDEX ix_metas_nino ON metas(nino_id, hasta DESC);

    CREATE TABLE planes_trabajo (
        id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        nino_id         UUID NOT NULL REFERENCES ninos(id) ON DELETE CASCADE,
        especialista_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
        habilidad       TEXT NOT NULL,
        estilo          TEXT CHECK (estilo IN ('visual','auditivo','lectoescritura','movimiento','mixto')),
        nivel_max       SMALLINT CHECK (nivel_max BETWEEN 1 AND 3),
        preguntas       SMALLINT CHECK (preguntas BETWEEN 4 AND 20),
        sesiones_semana SMALLINT CHECK (sesiones_semana BETWEEN 1 AND 14),
        indicacion      TEXT NOT NULL DEFAULT '',
        desde           DATE NOT NULL,
        hasta           DATE NOT NULL,
        creado_en       TIMESTAMPTZ NOT NULL DEFAULT now(),
        terminado_en    TIMESTAMPTZ,
        terminado_por   TEXT CHECK (terminado_por IN ('especialista','familia')),
        CONSTRAINT ck_plan_fechas CHECK (hasta >= desde AND hasta <= desde + 90)
    );
    CREATE INDEX ix_planes_nino ON planes_trabajo(nino_id, hasta DESC);
    """)


def downgrade() -> None:
    op.execute("DROP TABLE planes_trabajo; DROP TABLE metas;")
