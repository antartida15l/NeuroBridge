from sqlalchemy import text
from sqlalchemy.orm import Session

from app.modules.cuentas import service as cuentas


class CorreoEnUso(Exception):
    pass


class NoEncontrado(Exception):
    pass


def auditar(db: Session, admin: dict, accion: str, objetivo: str) -> None:
    """Registra qué hizo el administrador. `objetivo` es un correo de especialista o un código de ejercicio."""
    db.execute(
        text("""INSERT INTO auditoria_admin (admin_id, admin_email, accion, objetivo)
                VALUES (CAST(:a AS uuid), :e, :ac, :o)"""),
        {"a": admin["id"], "e": admin["email"], "ac": accion, "o": objetivo},
    )


def resumen(db: Session) -> dict:
    """Solo conteos: ningún dato de niños ni de familias."""
    f = db.execute(text("""
        SELECT (SELECT count(*) FROM usuarios WHERE rol = 'padre')        AS padres,
               (SELECT count(*) FROM usuarios WHERE rol = 'especialista') AS especialistas,
               (SELECT count(*) FROM ninos)                               AS ninos,
               (SELECT count(*) FROM sesiones WHERE inicio > now() - INTERVAL '30 days') AS sesiones_30d,
               (SELECT count(*) FROM sesiones WHERE fin IS NULL AND inicio > now() - INTERVAL '12 hours') AS sesiones_abiertas,
               (SELECT count(*) FROM ejercicios WHERE activo)             AS ejercicios_activos,
               (SELECT count(*) FROM ejercicios WHERE NOT activo)         AS ejercicios_borrador
    """)).mappings().one()
    return dict(f)


def listar_especialistas(db: Session) -> list[dict]:
    filas = db.execute(text("""
        SELECT u.id::text AS id, u.email::text AS email, u.creado_en,
               (u.tiene_password) AS activada,
               (SELECT count(*) FROM accesos_especialista a
                 WHERE a.especialista_id = u.id AND a.revocado_en IS NULL AND a.expira_en > now()) AS accesos_vigentes
        FROM usuarios u WHERE u.rol = 'especialista' ORDER BY u.creado_en
    """)).mappings().all()
    return [dict(f) for f in filas]


def crear_especialista(db: Session, admin: dict, email: str) -> dict:
    """Crea la cuenta sin contraseña conocida. Quien la usa define la suya con el código que recibe."""
    existente = cuentas.buscar_por_email(db, email)
    if existente is not None:
        raise CorreoEnUso()
    fila = db.execute(
        text("""INSERT INTO usuarios (email, pass_hash, rol, email_verificado, tiene_password)
                VALUES (:e, :p, 'especialista', false, false)
                RETURNING id::text AS id, email::text AS email"""),
        {"e": email, "p": cuentas._hash_inutilizable()},
    ).mappings().one()
    auditar(db, admin, "crear_especialista", fila["email"])
    return dict(fila)


def eliminar_especialista(db: Session, admin: dict, usuario_id: str) -> None:
    fila = db.execute(
        text("DELETE FROM usuarios WHERE id = CAST(:u AS uuid) AND rol = 'especialista' "
             "RETURNING email::text AS email"),
        {"u": usuario_id},
    ).mappings().first()
    if fila is None:
        db.rollback()
        raise NoEncontrado()
    auditar(db, admin, "eliminar_especialista", fila["email"])
    db.commit()


def listar_auditoria(db: Session, limite: int = 100) -> list[dict]:
    filas = db.execute(
        text("""SELECT id, admin_email::text AS admin_email, accion, objetivo, fecha
                FROM auditoria_admin ORDER BY fecha DESC, id DESC LIMIT :l"""),
        {"l": limite},
    ).mappings().all()
    return [dict(f) for f in filas]