"""compañero que crece con el niño y registro de cambios de nivel (en la sesión y al cerrar)

- companeros: el animal que el niño eligió y el nombre que le puso (no es un dato del niño).
  Su experiencia no se guarda: se calcula de las sesiones, así no puede desincronizarse.
- cambios_nivel: cada subida o bajada, con su motivo en palabras, para la familia y el especialista.
  momento = 'sesion' (ajuste al momento, solo para esa sesión) o 'cierre' (el nivel que queda).
"""
from alembic import op

revision = "0015"
down_revision = "0014"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
    CREATE TABLE companeros (
        nino_id    UUID PRIMARY KEY REFERENCES ninos(id) ON DELETE CASCADE,
        animal     TEXT NOT NULL CHECK (animal IN ('perrito','gatito','conejo','panda','buho','pinguino','zorro','tortuga')),
        nombre     TEXT NOT NULL CHECK (char_length(nombre) BETWEEN 1 AND 20),
        creado_en  TIMESTAMPTZ NOT NULL DEFAULT now(),
        actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE cambios_nivel (
        id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        nino_id    UUID NOT NULL REFERENCES ninos(id) ON DELETE CASCADE,
        sesion_id  UUID REFERENCES sesiones(id) ON DELETE CASCADE,
        habilidad  TEXT NOT NULL,
        de_nivel   SMALLINT NOT NULL CHECK (de_nivel BETWEEN 1 AND 3),
        a_nivel    SMALLINT NOT NULL CHECK (a_nivel BETWEEN 1 AND 3),
        momento    TEXT NOT NULL CHECK (momento IN ('sesion','cierre')),
        motivo     TEXT NOT NULL,
        datos      JSONB NOT NULL DEFAULT '{}'::jsonb,
        creado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX ix_cambios_nivel_nino ON cambios_nivel(nino_id, creado_en DESC);
    """)


def downgrade() -> None:
    op.execute("DROP TABLE cambios_nivel; DROP TABLE companeros;")
