"""notas de aprendizaje cifradas con AES-GCM dentro de la aplicación

El largo (3 a 1500 caracteres) lo sigue validando pydantic antes de cifrar; en la base solo
queda un tope para el texto cifrado. Las notas que ya existían se cifran aquí mismo.
"""
from alembic import op
from sqlalchemy import text

revision = "0013"
down_revision = "0012"
branch_labels = None
depends_on = None


def upgrade() -> None:
    from app.core.crypto import PREFIJO, cifrar

    op.execute("ALTER TABLE notas_aprendizaje DROP CONSTRAINT IF EXISTS notas_aprendizaje_texto_check")
    op.execute("ALTER TABLE notas_aprendizaje ADD CONSTRAINT notas_aprendizaje_texto_cifrado_check "
               "CHECK (char_length(texto) BETWEEN 3 AND 12000)")
    con = op.get_bind()
    filas = con.execute(text("SELECT id::text AS id, nino_id::text AS nino, texto FROM notas_aprendizaje")).mappings().all()
    for f in filas:
        if not f["texto"].startswith(PREFIJO):
            con.execute(text("UPDATE notas_aprendizaje SET texto = :t WHERE id = CAST(:i AS uuid)"),
                        {"t": cifrar(f["texto"], f["nino"]), "i": f["id"]})


def downgrade() -> None:
    from app.core.crypto import descifrar_o_aviso

    con = op.get_bind()
    filas = con.execute(text("SELECT id::text AS id, nino_id::text AS nino, texto FROM notas_aprendizaje")).mappings().all()
    for f in filas:
        con.execute(text("UPDATE notas_aprendizaje SET texto = :t WHERE id = CAST(:i AS uuid)"),
                    {"t": descifrar_o_aviso(f["texto"], f["nino"])[:1500], "i": f["id"]})
    op.execute("ALTER TABLE notas_aprendizaje DROP CONSTRAINT IF EXISTS notas_aprendizaje_texto_cifrado_check")
    op.execute("ALTER TABLE notas_aprendizaje ADD CONSTRAINT notas_aprendizaje_texto_check "
               "CHECK (char_length(texto) BETWEEN 3 AND 1500)")
