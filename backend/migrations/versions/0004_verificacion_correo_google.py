"""verificación de correo, recuperación de contraseña e ingreso con Google"""
from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
    ALTER TABLE usuarios
        ADD COLUMN email_verificado BOOLEAN NOT NULL DEFAULT false,
        ADD COLUMN tiene_password   BOOLEAN NOT NULL DEFAULT true,
        ADD COLUMN google_sub       TEXT UNIQUE;

    -- Las cuentas que ya existían se consideran confirmadas
    UPDATE usuarios SET email_verificado = true;

    CREATE TABLE codigos_email (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        usuario_id  UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
        proposito   TEXT NOT NULL CHECK (proposito IN ('verificar','recuperar')),
        codigo_hash TEXT NOT NULL,                 -- nunca se guarda el código, solo su huella
        expira_en   TIMESTAMPTZ NOT NULL,
        intentos    SMALLINT NOT NULL DEFAULT 0,
        usado_en    TIMESTAMPTZ,
        creado_en   TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX ix_codigos_usuario ON codigos_email(usuario_id, proposito, creado_en DESC);
    """)


def downgrade() -> None:
    op.execute("""
    DROP TABLE IF EXISTS codigos_email;
    ALTER TABLE usuarios
        DROP COLUMN google_sub,
        DROP COLUMN tiene_password,
        DROP COLUMN email_verificado;
    """)