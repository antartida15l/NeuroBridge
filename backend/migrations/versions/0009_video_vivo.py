"""cámara en vivo: la familia ve a su hijo/a mientras juega (WebRTC directo, sin grabar)"""
from alembic import op

revision = "0009"
down_revision = "0008"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
    ALTER TABLE consentimientos DROP CONSTRAINT consentimientos_tipo_check;
    ALTER TABLE consentimientos ADD CONSTRAINT consentimientos_tipo_check
        CHECK (tipo IN ('terminos','camara','investigacion','especialista','asistente_ia','llamadas','video_en_vivo'));

    -- Cada vez que la familia mira la cámara queda un registro (sin imágenes: solo quién, cuándo y cuánto).
    -- 'oferta' y 'respuesta' son los textos técnicos (SDP) que usan los dos navegadores para conectarse
    -- directamente entre ellos. El vídeo NUNCA pasa por el servidor.
    CREATE TABLE video_vivo (
        id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        nino_id        UUID NOT NULL REFERENCES ninos(id) ON DELETE CASCADE,
        padre_id       UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
        estado         TEXT NOT NULL DEFAULT 'solicitado'
                       CHECK (estado IN ('solicitado','ofrecido','conectado','terminado')),
        oferta         TEXT,
        respuesta      TEXT,
        creado_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
        actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
        conectado_en   TIMESTAMPTZ,
        terminado_en   TIMESTAMPTZ
    );
    CREATE INDEX ix_video_vivo_nino ON video_vivo(nino_id, creado_en DESC);
    """)


def downgrade() -> None:
    op.execute("""
    DROP TABLE video_vivo;
    DELETE FROM consentimientos WHERE tipo = 'video_en_vivo';
    ALTER TABLE consentimientos DROP CONSTRAINT consentimientos_tipo_check;
    ALTER TABLE consentimientos ADD CONSTRAINT consentimientos_tipo_check
        CHECK (tipo IN ('terminos','camara','investigacion','especialista','asistente_ia','llamadas'));
    """)
