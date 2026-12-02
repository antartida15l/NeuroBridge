"""monitoreo en vivo del especialista (solo si la familia lo activa) y su auditoría

- accesos_especialista.monitoreo_vivo: la familia decide, acceso por acceso, si el especialista puede
  ver el estado en vivo y la cámara mientras el niño juega. Por defecto, no.
- video_vivo.especialista_id: quién mira. Si es NULL, mira la familia. padre_id sigue siendo la
  familia del niño, así el dispositivo del niño encuentra la solicitud igual que siempre.
- auditoria_accesos: nuevas acciones para que la familia vea cuándo se activó y cuándo se usó.
"""
from alembic import op

revision = "0014"
down_revision = "0013"
branch_labels = None
depends_on = None

ACCIONES = "'otorgado','revocado','consultado','monitoreo_activado','monitoreo_desactivado','vivo_visto','ayuda_enviada'"


def upgrade() -> None:
    op.execute(f"""
    ALTER TABLE accesos_especialista ADD COLUMN monitoreo_vivo BOOLEAN NOT NULL DEFAULT false;
    ALTER TABLE video_vivo ADD COLUMN especialista_id UUID REFERENCES usuarios(id) ON DELETE CASCADE;
    CREATE INDEX ix_video_vivo_especialista ON video_vivo(especialista_id) WHERE especialista_id IS NOT NULL;
    ALTER TABLE auditoria_accesos DROP CONSTRAINT IF EXISTS auditoria_accesos_accion_check;
    ALTER TABLE auditoria_accesos ADD CONSTRAINT auditoria_accesos_accion_check CHECK (accion IN ({ACCIONES}));
    """)


def downgrade() -> None:
    op.execute("""
    DELETE FROM auditoria_accesos WHERE accion NOT IN ('otorgado','revocado','consultado');
    ALTER TABLE auditoria_accesos DROP CONSTRAINT IF EXISTS auditoria_accesos_accion_check;
    ALTER TABLE auditoria_accesos ADD CONSTRAINT auditoria_accesos_accion_check
        CHECK (accion IN ('otorgado','revocado','consultado'));
    DELETE FROM video_vivo WHERE especialista_id IS NOT NULL;
    DROP INDEX IF EXISTS ix_video_vivo_especialista;
    ALTER TABLE video_vivo DROP COLUMN especialista_id;
    ALTER TABLE accesos_especialista DROP COLUMN monitoreo_vivo;
    """)
