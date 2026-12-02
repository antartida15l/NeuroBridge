"""álbum de colección permanente del niño

Cada acierto le da la carta de la foto de ese ejercicio (mundo/clave). Las cartas no se pierden.
Rareza: normal · dorada (en una racha de 5 o más aciertos) · brillante (con 3 o más estrellas de
concentración en la sesión). Se guarda la mejor rareza conseguida y cuántas veces la ganó.
"""
from alembic import op

revision = "0017"
down_revision = "0016"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
    CREATE TABLE album (
        nino_id    UUID NOT NULL REFERENCES ninos(id) ON DELETE CASCADE,
        carta      TEXT NOT NULL CHECK (carta ~ '^[a-z]+/[a-z0-9]+$'),
        rareza     TEXT NOT NULL DEFAULT 'normal' CHECK (rareza IN ('normal','dorada','brillante')),
        veces      INT NOT NULL DEFAULT 1,
        primera_en TIMESTAMPTZ NOT NULL DEFAULT now(),
        PRIMARY KEY (nino_id, carta)
    );
    """)


def downgrade() -> None:
    op.execute("DROP TABLE album;")
