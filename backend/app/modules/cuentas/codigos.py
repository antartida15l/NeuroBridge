"""Códigos de 6 dígitos que se envían por correo (confirmar correo / recuperar contraseña).

En la base solo se guarda una huella del código (HMAC con el secreto del servidor), nunca el
código. Cada código vence, admite 5 intentos y solo sirve una vez."""
import hashlib
import hmac
import secrets

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings

MAX_INTENTOS = 5
ESPERA_REENVIO_S = 60
MAX_POR_HORA = 5


def _huella(usuario_id: str, proposito: str, codigo: str) -> str:
    clave = get_settings().jwt_secret.encode()
    return hmac.new(clave, f"{proposito}:{usuario_id}:{codigo}".encode(), hashlib.sha256).hexdigest()


def puede_pedir(db: Session, usuario_id: str, proposito: str) -> bool:
    """Máximo 1 código por minuto y 5 por hora para cada cuenta y propósito."""
    f = db.execute(
        text("""SELECT count(*) FILTER (WHERE creado_en > now() - INTERVAL '1 hour') AS en_la_hora,
                       count(*) FILTER (WHERE creado_en > now() - (:s * INTERVAL '1 second')) AS recientes
                FROM codigos_email
                WHERE usuario_id = CAST(:u AS uuid) AND proposito = :p"""),
        {"u": usuario_id, "p": proposito, "s": ESPERA_REENVIO_S},
    ).mappings().one()
    return f["en_la_hora"] < MAX_POR_HORA and f["recientes"] == 0


def crear(db: Session, usuario_id: str, proposito: str) -> str:
    """Genera un código nuevo e invalida los anteriores. No hace commit."""
    db.execute(
        text("""UPDATE codigos_email SET usado_en = now()
                WHERE usuario_id = CAST(:u AS uuid) AND proposito = :p AND usado_en IS NULL"""),
        {"u": usuario_id, "p": proposito},
    )
    codigo = f"{secrets.randbelow(1_000_000):06d}"
    db.execute(
        text("""INSERT INTO codigos_email (usuario_id, proposito, codigo_hash, expira_en)
                VALUES (CAST(:u AS uuid), :p, :h, now() + (:m * INTERVAL '1 minute'))"""),
        {"u": usuario_id, "p": proposito, "h": _huella(usuario_id, proposito, codigo),
         "m": get_settings().codigo_minutos},
    )
    return codigo


def consumir(db: Session, usuario_id: str, proposito: str, codigo: str) -> bool:
    """True si el código es el vigente y correcto (y lo gasta). Hace commit."""
    fila = db.execute(
        text("""SELECT id::text AS id, codigo_hash, intentos FROM codigos_email
                WHERE usuario_id = CAST(:u AS uuid) AND proposito = :p
                  AND usado_en IS NULL AND expira_en > now()
                ORDER BY creado_en DESC LIMIT 1 FOR UPDATE"""),
        {"u": usuario_id, "p": proposito},
    ).mappings().first()
    if fila is None:
        db.rollback()
        return False

    if hmac.compare_digest(fila["codigo_hash"], _huella(usuario_id, proposito, codigo)):
        db.execute(text("UPDATE codigos_email SET usado_en = now() WHERE id = CAST(:i AS uuid)"),
                   {"i": fila["id"]})
        db.commit()
        return True

    intentos = fila["intentos"] + 1
    if intentos >= MAX_INTENTOS:  # demasiados fallos: el código queda inutilizado
        db.execute(text("UPDATE codigos_email SET intentos = :n, usado_en = now() "
                        "WHERE id = CAST(:i AS uuid)"), {"n": intentos, "i": fila["id"]})
    else:
        db.execute(text("UPDATE codigos_email SET intentos = :n WHERE id = CAST(:i AS uuid)"),
                   {"n": intentos, "i": fila["id"]})
    db.commit()
    return False