import secrets

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.security import hash_secreto, verificar_secreto

MAX_INTENTOS_PIN = 5
BLOQUEO_PIN_MIN = 15

_SEL = ("id::text AS id, email::text AS email, pass_hash, rol, token_version, "
        "email_verificado, tiene_password, google_sub")


def _hash_inutilizable() -> str:
    """Contraseña aleatoria que nadie conoce (cuentas creadas con Google)."""
    return hash_secreto(secrets.token_urlsafe(32))


def buscar_por_email(db: Session, email: str) -> dict | None:
    fila = db.execute(text(f"SELECT {_SEL} FROM usuarios WHERE email = :e"), {"e": email}).mappings().first()
    return dict(fila) if fila else None


def buscar_por_id(db: Session, usuario_id: str) -> dict | None:
    fila = db.execute(text(f"SELECT {_SEL} FROM usuarios WHERE id = CAST(:u AS uuid)"),
                      {"u": usuario_id}).mappings().first()
    return dict(fila) if fila else None


def buscar_por_google_sub(db: Session, sub: str) -> dict | None:
    fila = db.execute(text(f"SELECT {_SEL} FROM usuarios WHERE google_sub = :g"), {"g": sub}).mappings().first()
    return dict(fila) if fila else None


def crear_usuario(db: Session, email: str, password: str) -> dict | None:
    """Devuelve None si el email ya existe."""
    fila = db.execute(
        text("""INSERT INTO usuarios (email, pass_hash, rol)
                VALUES (:e, :p, 'padre')
                ON CONFLICT (email) DO NOTHING
                RETURNING id::text AS id, email::text AS email, rol, token_version"""),
        {"e": email, "p": hash_secreto(password)},
    ).mappings().first()
    return dict(fila) if fila else None


def crear_usuario_google(db: Session, email: str, sub: str) -> dict:
    """Cuenta nueva creada con Google: el correo ya viene confirmado y no tiene contraseña."""
    fila = db.execute(
        text(f"""INSERT INTO usuarios (email, pass_hash, rol, email_verificado, google_sub, tiene_password)
                 VALUES (:e, :p, 'padre', true, :g, false)
                 RETURNING {_SEL}"""),
        {"e": email, "p": _hash_inutilizable(), "g": sub},
    ).mappings().one()
    return dict(fila)


def vincular_google(db: Session, usuario: dict, sub: str) -> None:
    """Une una cuenta que ya existía con la cuenta de Google del mismo correo."""
    if usuario["email_verificado"]:
        db.execute(text("UPDATE usuarios SET google_sub = :g WHERE id = CAST(:u AS uuid)"),
                   {"g": sub, "u": usuario["id"]})
    else:
        # El correo nunca se confirmó: pudo registrarlo otra persona. Por seguridad se anula
        # la contraseña anterior y se cierran sus sesiones; solo entra quien controla el Gmail.
        db.execute(
            text("""UPDATE usuarios
                    SET google_sub = :g, email_verificado = true, tiene_password = false,
                        pass_hash = :p, token_version = token_version + 1
                    WHERE id = CAST(:u AS uuid)"""),
            {"g": sub, "p": _hash_inutilizable(), "u": usuario["id"]},
        )
    db.commit()


def marcar_email_verificado(db: Session, usuario_id: str) -> None:
    db.execute(text("UPDATE usuarios SET email_verificado = true WHERE id = CAST(:u AS uuid)"),
               {"u": usuario_id})
    db.commit()


def cambiar_password(db: Session, usuario_id: str, nueva: str) -> None:
    """Nueva contraseña: también confirma el correo (quien la cambia recibió el código) y
    cierra todas las sesiones abiertas."""
    db.execute(
        text("""UPDATE usuarios
                SET pass_hash = :h, tiene_password = true, email_verificado = true,
                    token_version = token_version + 1
                WHERE id = CAST(:u AS uuid)"""),
        {"h": hash_secreto(nueva), "u": usuario_id},
    )
    db.commit()


def cerrar_todas_las_sesiones(db: Session, usuario_id: str) -> None:
    db.execute(
        text("UPDATE usuarios SET token_version = token_version + 1 WHERE id = CAST(:u AS uuid)"),
        {"u": usuario_id},
    )
    db.commit()


# ---------- PIN de la zona de padres ----------
def tiene_pin(db: Session, usuario_id: str) -> bool:
    return bool(db.execute(
        text("SELECT pin_hash IS NOT NULL FROM usuarios WHERE id = CAST(:u AS uuid)"),
        {"u": usuario_id},
    ).scalar_one())


def guardar_pin(db: Session, usuario_id: str, pin: str) -> None:
    db.execute(
        text("""UPDATE usuarios SET pin_hash = :h, pin_intentos = 0, pin_bloqueado_hasta = NULL
                WHERE id = CAST(:u AS uuid)"""),
        {"h": hash_secreto(pin), "u": usuario_id},
    )
    db.commit()


def verificar_pin(db: Session, usuario_id: str, pin: str) -> str:
    """Devuelve: 'ok' | 'incorrecto' | 'bloqueado' | 'sin_pin'."""
    f = db.execute(
        text("""SELECT pin_hash, pin_intentos,
                       COALESCE(pin_bloqueado_hasta > now(), false) AS bloqueado
                FROM usuarios WHERE id = CAST(:u AS uuid) FOR UPDATE"""),
        {"u": usuario_id},
    ).mappings().first()

    if f is None or f["pin_hash"] is None:
        db.rollback()
        return "sin_pin"
    if f["bloqueado"]:
        db.rollback()
        return "bloqueado"

    if verificar_secreto(f["pin_hash"], pin):
        db.execute(text("""UPDATE usuarios SET pin_intentos = 0, pin_bloqueado_hasta = NULL
                           WHERE id = CAST(:u AS uuid)"""), {"u": usuario_id})
        db.commit()
        return "ok"

    intentos = f["pin_intentos"] + 1
    if intentos >= MAX_INTENTOS_PIN:
        db.execute(
            text("""UPDATE usuarios
                    SET pin_intentos = 0, pin_bloqueado_hasta = now() + (:m * INTERVAL '1 minute')
                    WHERE id = CAST(:u AS uuid)"""),
            {"m": BLOQUEO_PIN_MIN, "u": usuario_id},
        )
        db.commit()
        return "bloqueado"

    db.execute(text("UPDATE usuarios SET pin_intentos = :i WHERE id = CAST(:u AS uuid)"),
               {"i": intentos, "u": usuario_id})
    db.commit()
    return "incorrecto"