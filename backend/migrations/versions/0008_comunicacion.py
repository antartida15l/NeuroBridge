"""comunicación familia ↔ especialista: mensajes, recomendaciones y citas (llamadas y videollamadas)"""
from alembic import op

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
    ALTER TABLE consentimientos DROP CONSTRAINT consentimientos_tipo_check;
    ALTER TABLE consentimientos ADD CONSTRAINT consentimientos_tipo_check
        CHECK (tipo IN ('terminos','camara','investigacion','especialista','asistente_ia','llamadas'));

    -- Un hilo por acceso: solo la familia dueña y el especialista de ese acceso participan.
    CREATE TABLE mensajes_acceso (
        id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        acceso_id  UUID NOT NULL REFERENCES accesos_especialista(id) ON DELETE CASCADE,
        autor_id   UUID REFERENCES usuarios(id) ON DELETE SET NULL,
        autor_rol  TEXT NOT NULL CHECK (autor_rol IN ('padre','especialista')),
        tipo       TEXT NOT NULL DEFAULT 'mensaje' CHECK (tipo IN ('mensaje','recomendacion')),
        texto      TEXT NOT NULL CHECK (char_length(texto) BETWEEN 1 AND 2000),
        creado_en  TIMESTAMPTZ NOT NULL DEFAULT now(),
        leido_en   TIMESTAMPTZ
    );
    CREATE INDEX ix_mensajes_acceso ON mensajes_acceso(acceso_id, creado_en);

    -- Citas: videollamada o llamada de voz (Jitsi) o enlace externo (Meet, Zoom…).
    CREATE TABLE citas (
        id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        acceso_id      UUID NOT NULL REFERENCES accesos_especialista(id) ON DELETE CASCADE,
        propuesta_por  TEXT NOT NULL CHECK (propuesta_por IN ('padre','especialista')),
        modo           TEXT NOT NULL CHECK (modo IN ('video','audio','externa')),
        inicio         TIMESTAMPTZ NOT NULL,
        duracion_min   INTEGER NOT NULL CHECK (duracion_min BETWEEN 10 AND 120),
        sala           TEXT,
        enlace         TEXT,
        nota           TEXT CHECK (char_length(nota) <= 500),
        estado         TEXT NOT NULL DEFAULT 'propuesta' CHECK (estado IN ('propuesta','confirmada','cancelada')),
        creado_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
        actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
        CHECK ((modo = 'externa') = (enlace IS NOT NULL)),
        CHECK ((modo <> 'externa') = (sala IS NOT NULL))
    );
    CREATE INDEX ix_citas_acceso ON citas(acceso_id, inicio);
    """)


def downgrade() -> None:
    op.execute("""
    DROP TABLE IF EXISTS citas;
    DROP TABLE IF EXISTS mensajes_acceso;
    DELETE FROM consentimientos WHERE tipo = 'llamadas';
    ALTER TABLE consentimientos DROP CONSTRAINT consentimientos_tipo_check;
    ALTER TABLE consentimientos ADD CONSTRAINT consentimientos_tipo_check
        CHECK (tipo IN ('terminos','camara','investigacion','especialista','asistente_ia'));
    """)
