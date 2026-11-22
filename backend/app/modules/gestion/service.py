"""Gestión de cuentas y estadísticas para el administrador.
El administrador administra CUENTAS (correo, rol, acceso), nunca ve datos de niños:
ni nombres, ni reportes, ni la condición. Las estadísticas son siempre agregadas."""
import secrets

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core import security
from app.modules.cuentas import codigos

# Si lo sabes, pon aquí el nombre exacto de tu función de hash (ej. "hashear_password").
NOMBRE_HASH = ""

_EVITAR = ("verif", "token", "codigo", "check", "compar")


def _buscar_funcion_hash():
    """Busca en app/core/security.py la función que convierte una contraseña en hash."""
    if NOMBRE_HASH:
        return getattr(security, NOMBRE_HASH)
    # 1) passlib: un CryptContext (pwd_context, contexto, etc.) tiene .hash()
    for valor in vars(security).values():
        if type(valor).__name__ == "CryptContext":
            return valor.hash
    # 2) argon2: un PasswordHasher tiene .hash()
    for valor in vars(security).values():
        if type(valor).__name__ == "PasswordHasher":
            return valor.hash
    # 3) una función cuyo nombre tenga "hash", "cifrar" o "encriptar"
    for nombre, valor in vars(security).items():
        n = nombre.lower()
        if (callable(valor) and not nombre.startswith("_") and not isinstance(valor, type)
                and any(p in n for p in ("hash", "cifrar", "encriptar"))
                and not any(p in n for p in _EVITAR)):
            return valor
    funciones = sorted(n for n, v in vars(security).items() if callable(v) and not n.startswith("_"))
    raise RuntimeError(
        "No encontré la función de hash. Escribe su nombre en NOMBRE_HASH "
        f"(app/modules/gestion/service.py). Funciones en security.py: {funciones}"
    )


def _hash_aleatorio() -> str:
    """La columna pass_hash no admite NULL: guardamos el hash de una clave al azar
    que nadie conoce. La persona entra eligiendo su clave con el código que le llega."""
    return _buscar_funcion_hash()(secrets.token_urlsafe(32))


class NoEncontrada(Exception):
    pass


class Prohibido(Exception):
    pass


class Conflicto(Exception):
    def __init__(self, mensaje: str):
        super().__init__(mensaje)
        self.mensaje = mensaje


def auditar(db: Session, admin: dict, accion: str, objetivo: str) -> None:
    """Deja rastro de lo que hace el administrador. No hace commit."""
    db.execute(
        text("""INSERT INTO auditoria_admin (admin_id, admin_email, accion, objetivo)
                VALUES (CAST(:a AS uuid), :e, :ac, :o)"""),
        {"a": admin["id"], "e": admin["email"], "ac": accion, "o": objetivo},
    )


def listar(db: Session, rol: str | None, q: str | None, limite: int = 200) -> list[dict]:
    filas = db.execute(
        text("""SELECT u.id::text AS id, u.email::text AS email, u.rol, u.creado_en, u.email_verificado,
                       (u.google_sub IS NOT NULL) AS con_google, (u.pass_hash IS NOT NULL) AS con_password,
                       (SELECT count(*) FROM ninos n WHERE n.padre_id = u.id) AS ninos
                FROM usuarios u
                WHERE (CAST(:rol AS text) IS NULL OR u.rol = CAST(:rol AS text))
                  AND (CAST(:q AS text) IS NULL OR u.email ILIKE '%' || CAST(:q AS text) || '%')
                ORDER BY u.creado_en DESC NULLS LAST
                LIMIT :l"""),
        {"rol": rol, "q": q or None, "l": limite},
    ).mappings().all()
    return [dict(f) for f in filas]


def _cuenta(db: Session, cuenta_id: str) -> dict:
    f = db.execute(
        text("""SELECT u.id::text AS id, u.email::text AS email, u.rol,
                       (SELECT count(*) FROM ninos n WHERE n.padre_id = u.id) AS ninos
                FROM usuarios u WHERE u.id = CAST(:i AS uuid)"""),
        {"i": cuenta_id},
    ).mappings().first()
    if f is None:
        raise NoEncontrada()
    return dict(f)


def _editable(admin: dict, c: dict) -> None:
    # Las cuentas de administrador (incluida la propia) no se tocan desde aquí
    if c["rol"] == "admin" or c["id"] == admin["id"]:
        raise Prohibido()


def crear(db: Session, admin: dict, email: str, rol: str) -> tuple[str, str]:
    """Crea la cuenta sin contraseña y genera un código: la persona elige su clave con «Olvidé mi contraseña»."""
    email = email.strip().lower()
    if db.execute(text("SELECT 1 FROM usuarios WHERE email = :e"), {"e": email}).first():
        raise Conflicto("Ya existe una cuenta con ese correo.")
    nueva = db.execute(
        text("""INSERT INTO usuarios (email, rol, email_verificado, pass_hash)
                VALUES (:e, :r, true, :h) RETURNING id::text"""),
        {"e": email, "r": rol, "h": _hash_aleatorio()},
    ).scalar_one()
    codigo = codigos.crear(db, nueva, "recuperar")
    auditar(db, admin, "crear_cuenta", f"{email} ({rol})")
    db.commit()
    return nueva, codigo


def cambiar(db: Session, admin: dict, cuenta_id: str, rol: str | None, verificado: bool | None) -> None:
    c = _cuenta(db, cuenta_id)
    _editable(admin, c)
    if rol and rol != c["rol"]:
        if c["rol"] == "padre" and c["ninos"] > 0:
            raise Conflicto("Esta familia tiene perfiles de niños: no puede pasar a especialista.")
        db.execute(
            text("UPDATE usuarios SET rol = :r, token_version = token_version + 1 WHERE id = CAST(:i AS uuid)"),
            {"r": rol, "i": cuenta_id},
        )
        auditar(db, admin, "cambiar_rol", f"{c['email']}: {c['rol']} → {rol}")
    if verificado is not None:
        db.execute(
            text("UPDATE usuarios SET email_verificado = :v WHERE id = CAST(:i AS uuid)"),
            {"v": verificado, "i": cuenta_id},
        )
        auditar(db, admin, "verificar_correo" if verificado else "quitar_verificacion", c["email"])
    db.commit()


def cerrar_sesiones(db: Session, admin: dict, cuenta_id: str) -> None:
    c = _cuenta(db, cuenta_id)
    _editable(admin, c)
    db.execute(text("UPDATE usuarios SET token_version = token_version + 1 WHERE id = CAST(:i AS uuid)"), {"i": cuenta_id})
    auditar(db, admin, "cerrar_sesiones", c["email"])
    db.commit()


def nuevo_codigo(db: Session, admin: dict, cuenta_id: str) -> tuple[str, str]:
    c = _cuenta(db, cuenta_id)
    _editable(admin, c)
    codigo = codigos.crear(db, cuenta_id, "recuperar")
    auditar(db, admin, "enviar_codigo", c["email"])
    db.commit()
    return c["email"], codigo


def eliminar(db: Session, admin: dict, cuenta_id: str) -> None:
    """Borrado definitivo: la base borra en cascada todo lo de esa cuenta."""
    c = _cuenta(db, cuenta_id)
    _editable(admin, c)
    auditar(db, admin, "eliminar_cuenta", f"{c['email']} ({c['rol']})")
    db.execute(text("DELETE FROM usuarios WHERE id = CAST(:i AS uuid)"), {"i": cuenta_id})
    db.commit()


def estadisticas(db: Session) -> dict:
    """Solo agregados: ningún dato permite identificar a un niño o a una familia."""
    totales = db.execute(text("""
        SELECT
          (SELECT count(*) FROM usuarios WHERE rol = 'padre') AS familias,
          (SELECT count(*) FROM usuarios WHERE rol = 'especialista') AS especialistas,
          (SELECT count(*) FROM ninos) AS ninos,
          (SELECT count(*) FROM sesiones WHERE fin IS NOT NULL) AS sesiones,
          (SELECT count(*) FROM sesiones WHERE fin IS NOT NULL AND inicio >= now() - INTERVAL '30 days') AS sesiones_30d,
          (SELECT count(DISTINCT n.padre_id) FROM sesiones s JOIN ninos n ON n.id = s.nino_id
            WHERE s.inicio >= now() - INTERVAL '30 days') AS familias_activas_30d,
          (SELECT round(avg(nota)::numeric, 1) FROM sesiones
            WHERE nota IS NOT NULL AND inicio >= now() - INTERVAL '30 days') AS nota_media_30d,
          (SELECT coalesce(round(sum((kpi->>'duracion_s')::numeric) / 60), 0) FROM sesiones
            WHERE fin IS NOT NULL AND inicio >= now() - INTERVAL '30 days') AS minutos_30d
    """)).mappings().one()

    semanas = db.execute(text("""
        SELECT to_char(g, 'YYYY-MM-DD') AS semana, count(s.id) AS sesiones, count(DISTINCT n.padre_id) AS familias
        FROM generate_series(date_trunc('week', now()) - INTERVAL '7 weeks', date_trunc('week', now()), INTERVAL '1 week') g
        LEFT JOIN sesiones s ON s.fin IS NOT NULL AND date_trunc('week', s.inicio) = g
        LEFT JOIN ninos n ON n.id = s.nino_id
        GROUP BY g ORDER BY g
    """)).mappings().all()

    habilidades = db.execute(text("""
        SELECT ajustes->>'habilidad' AS habilidad, count(*) AS sesiones, round(avg(nota)::numeric, 1) AS nota_media
        FROM sesiones WHERE fin IS NOT NULL AND ajustes->>'habilidad' IS NOT NULL
        GROUP BY 1 ORDER BY 2 DESC
    """)).mappings().all()

    niveles = db.execute(text("""
        SELECT e.habilidad, e.nivel, count(*) AS respuestas,
               round(avg(CASE WHEN r.correcta THEN 1 ELSE 0 END)::numeric, 3) AS aciertos
        FROM respuestas r JOIN ejercicios e ON e.id = r.ejercicio_id
        GROUP BY e.habilidad, e.nivel ORDER BY e.habilidad, e.nivel
    """)).mappings().all()

    dificiles = db.execute(text("""
        SELECT e.codigo, e.habilidad, e.nivel, count(*) AS respuestas,
               round(avg(CASE WHEN r.correcta THEN 1 ELSE 0 END)::numeric, 3) AS aciertos,
               round(avg(r.intentos)::numeric, 2) AS intentos
        FROM respuestas r JOIN ejercicios e ON e.id = r.ejercicio_id
        GROUP BY e.id, e.codigo, e.habilidad, e.nivel
        HAVING count(*) >= 5
        ORDER BY aciertos ASC, respuestas DESC
        LIMIT 10
    """)).mappings().all()

    permisos = db.execute(text("""
        SELECT tipo, count(*) FILTER (WHERE aceptado) AS si, count(*) AS decididos
        FROM (SELECT DISTINCT ON (c.usuario_id, c.tipo) c.tipo, c.aceptado
              FROM consentimientos c JOIN usuarios u ON u.id = c.usuario_id AND u.rol = 'padre'
              ORDER BY c.usuario_id, c.tipo, c.fecha DESC) x
        GROUP BY tipo ORDER BY tipo
    """)).mappings().all()

    avisos = db.execute(text("""
        SELECT motivo, count(*) AS total FROM alertas_padres
        WHERE creado_en >= now() - INTERVAL '30 days' GROUP BY motivo ORDER BY 2 DESC
    """)).mappings().all()

    return {
        "totales": dict(totales),
        "semanas": [dict(f) for f in semanas],
        "habilidades": [dict(f) for f in habilidades],
        "niveles": [dict(f) for f in niveles],
        "dificiles": [dict(f) for f in dificiles],
        "permisos": [dict(f) for f in permisos],
        "avisos_30d": [dict(f) for f in avisos],
    }
