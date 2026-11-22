"""asistente guía para padres: consentimiento de uso de IA y conteo diario de preguntas"""
from alembic import op

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
    ALTER TABLE consentimientos DROP CONSTRAINT consentimientos_tipo_check;
    ALTER TABLE consentimientos ADD CONSTRAINT consentimientos_tipo_check
        CHECK (tipo IN ('terminos','camara','investigacion','especialista','asistente_ia'));

    -- Solo cuenta cuántas preguntas hizo cada adulto por día (límite diario). No se guarda ningún texto.
    CREATE TABLE asistente_uso (
        padre_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
        dia      DATE NOT NULL,
        n        INTEGER NOT NULL DEFAULT 0 CHECK (n >= 0),
        PRIMARY KEY (padre_id, dia)
    );
    """)


def downgrade() -> None:
    op.execute("""
    DROP TABLE IF EXISTS asistente_uso;
    DELETE FROM consentimientos WHERE tipo = 'asistente_ia';
    ALTER TABLE consentimientos DROP CONSTRAINT consentimientos_tipo_check;
    ALTER TABLE consentimientos ADD CONSTRAINT consentimientos_tipo_check
        CHECK (tipo IN ('terminos','camara','investigacion','especialista'));
    """)