"""consentimiento para compartir con especialistas y auditoría de acciones de administrador"""
from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
    ALTER TABLE consentimientos DROP CONSTRAINT consentimientos_tipo_check;
    ALTER TABLE consentimientos ADD CONSTRAINT consentimientos_tipo_check
        CHECK (tipo IN ('terminos','camara','investigacion','especialista'));

    -- Registro de lo que hacen los administradores. Sin datos de niños; el correo se copia
    -- para conservar el rastro aunque la cuenta se borre.
    CREATE TABLE auditoria_admin (
        id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        admin_id     UUID REFERENCES usuarios(id) ON DELETE SET NULL,
        admin_email  CITEXT NOT NULL,
        accion       TEXT NOT NULL,
        objetivo     TEXT NOT NULL,
        fecha        TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX ix_auditoria_admin_fecha ON auditoria_admin(fecha DESC);
    """)


def downgrade() -> None:
    op.execute("""
    DROP TABLE IF EXISTS auditoria_admin;
    DELETE FROM consentimientos WHERE tipo = 'especialista';
    ALTER TABLE consentimientos DROP CONSTRAINT consentimientos_tipo_check;
    ALTER TABLE consentimientos ADD CONSTRAINT consentimientos_tipo_check
        CHECK (tipo IN ('terminos','camara','investigacion'));
    """)