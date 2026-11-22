"""Comunicación entre la familia y el especialista de un acceso.
Solo participan la familia dueña del niño y el especialista de ESE acceso. Mientras el acceso está vigente
se puede escribir y agendar; si vence o se revoca, todo queda en solo lectura."""
import secrets
from datetime import datetime, timedelta, timezone

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.modules.consentimientos.service import consentimiento_vigente


class NoEncontrado(Exception):
    pass


class SoloLectura(Exception):
    pass


class NoPermitido(Exception):
    def __init__(self, mensaje: str):
        super().__init__(mensaje)
        self.mensaje = mensaje


_ESTADO = """CASE WHEN a.revocado_en IS NOT NULL THEN 'revocado'
                  WHEN a.expira_en <= now() THEN 'expirado' ELSE 'vigente' END"""


def _acceso(db: Session, usuario: dict, acceso_id: str) -> dict:
    """El acceso, solo si el usuario participa en él. Si no, NoEncontrado (no se revela si existe)."""
    f = db.execute(
        text(f"""SELECT a.id::text AS id, a.especialista_id::text AS especialista_id, n.padre_id::text AS padre_id,
                        n.nombre AS nino_nombre, {_ESTADO} AS estado
                 FROM accesos_especialista a JOIN ninos n ON n.id = a.nino_id
                 WHERE a.id = CAST(:a AS uuid)"""),
        {"a": acceso_id},
    ).mappings().first()
    if f is None:
        raise NoEncontrado()
    if (usuario["rol"] == "padre" and f["padre_id"] != usuario["id"]) or (
        usuario["rol"] == "especialista" and f["especialista_id"] != usuario["id"]
    ) or usuario["rol"] not in ("padre", "especialista"):
        raise NoEncontrado()
    return dict(f)


def _vigente(a: dict) -> None:
    if a["estado"] != "vigente":
        raise SoloLectura()


def accesos(db: Session, usuario: dict, nino_id: str | None) -> list[dict]:
    es_padre = usuario["rol"] == "padre"
    filas = db.execute(
        text(f"""SELECT a.id::text AS acceso_id, n.id::text AS nino_id, n.nombre AS nino_nombre, a.expira_en,
                        {_ESTADO} AS estado, u.email::text AS esp_email, n.padre_id::text AS padre_id,
                        (SELECT count(*) FROM mensajes_acceso m WHERE m.acceso_id = a.id AND m.leido_en IS NULL
                           AND m.autor_rol <> :rol) AS sin_leer,
                        (SELECT count(*) FROM citas c WHERE c.acceso_id = a.id AND c.estado = 'propuesta'
                           AND c.propuesta_por <> :rol AND c.inicio > now()) AS citas_por_responder
                 FROM accesos_especialista a JOIN ninos n ON n.id = a.nino_id
                 JOIN usuarios u ON u.id = a.especialista_id
                 WHERE (CASE WHEN :rol = 'padre' THEN n.padre_id ELSE a.especialista_id END) = CAST(:u AS uuid)
                   AND (CAST(:n AS text) IS NULL OR n.id = CAST(:n AS uuid))
                 ORDER BY (a.revocado_en IS NULL AND a.expira_en > now()) DESC, a.creado_en DESC"""),
        {"rol": usuario["rol"], "u": usuario["id"], "n": nino_id},
    ).mappings().all()
    salida = []
    for f in filas:
        salida.append({
            "acceso_id": f["acceso_id"], "nino_id": f["nino_id"], "nino_nombre": f["nino_nombre"],
            "contraparte": f["esp_email"] if es_padre else f"Familia de {f['nino_nombre']}",
            "estado": f["estado"], "expira_en": f["expira_en"], "sin_leer": f["sin_leer"],
            "citas_por_responder": f["citas_por_responder"],
            "llamadas_permitidas": consentimiento_vigente(db, f["padre_id"], "llamadas"),
        })
    return salida


def mensajes(db: Session, usuario: dict, acceso_id: str) -> list[dict]:
    _acceso(db, usuario, acceso_id)
    # Al abrir la conversación, lo que escribió la otra parte queda leído
    db.execute(
        text("""UPDATE mensajes_acceso SET leido_en = now()
                WHERE acceso_id = CAST(:a AS uuid) AND autor_rol <> :rol AND leido_en IS NULL"""),
        {"a": acceso_id, "rol": usuario["rol"]},
    )
    db.commit()
    filas = db.execute(
        text("""SELECT id, autor_rol, tipo, texto, creado_en, leido_en IS NOT NULL AS leido
                FROM mensajes_acceso WHERE acceso_id = CAST(:a AS uuid) ORDER BY creado_en, id LIMIT 500"""),
        {"a": acceso_id},
    ).mappings().all()
    return [{**dict(f), "mio": f["autor_rol"] == usuario["rol"]} for f in filas]


def escribir(db: Session, usuario: dict, acceso_id: str, texto_: str, tipo: str) -> None:
    a = _acceso(db, usuario, acceso_id)
    _vigente(a)
    if tipo == "recomendacion" and usuario["rol"] != "especialista":
        raise NoPermitido("Solo el especialista puede enviar recomendaciones.")
    db.execute(
        text("""INSERT INTO mensajes_acceso (acceso_id, autor_id, autor_rol, tipo, texto)
                VALUES (CAST(:a AS uuid), CAST(:u AS uuid), :r, :t, :x)"""),
        {"a": acceso_id, "u": usuario["id"], "r": usuario["rol"], "t": tipo, "x": texto_.strip()},
    )
    db.commit()


def recomendaciones(db: Session, padre_id: str, nino_id: str) -> list[dict]:
    filas = db.execute(
        text("""SELECT m.id, m.texto, m.creado_en, u.email::text AS especialista_email
                FROM mensajes_acceso m JOIN accesos_especialista a ON a.id = m.acceso_id
                JOIN ninos n ON n.id = a.nino_id JOIN usuarios u ON u.id = a.especialista_id
                WHERE n.id = CAST(:n AS uuid) AND n.padre_id = CAST(:p AS uuid) AND m.tipo = 'recomendacion'
                ORDER BY m.creado_en DESC LIMIT 50"""),
        {"n": nino_id, "p": padre_id},
    ).mappings().all()
    return [dict(f) for f in filas]


def _cita_out(f: dict, rol: str) -> dict:
    return {
        "id": f["id"], "propuesta_por": f["propuesta_por"], "modo": f["modo"], "inicio": f["inicio"],
        "duracion_min": f["duracion_min"], "nota": f["nota"], "estado": f["estado"],
        "mia": f["propuesta_por"] == rol,
        "puedo_confirmar": f["estado"] == "propuesta" and f["propuesta_por"] != rol,
    }


def citas(db: Session, usuario: dict, acceso_id: str) -> list[dict]:
    _acceso(db, usuario, acceso_id)
    filas = db.execute(
        text("""SELECT id::text AS id, propuesta_por, modo, inicio, duracion_min, nota, estado
                FROM citas WHERE acceso_id = CAST(:a AS uuid) ORDER BY inicio DESC LIMIT 100"""),
        {"a": acceso_id},
    ).mappings().all()
    return [_cita_out(dict(f), usuario["rol"]) for f in filas]


def agendar(db: Session, usuario: dict, acceso_id: str, datos: dict) -> dict:
    a = _acceso(db, usuario, acceso_id)
    _vigente(a)
    inicio: datetime = datos["inicio"]
    if inicio.tzinfo is None:
        inicio = inicio.replace(tzinfo=timezone.utc)
    if inicio < datetime.now(timezone.utc) - timedelta(minutes=5):
        raise NoPermitido("La fecha de la cita ya pasó.")
    modo = datos["modo"]
    if modo == "externa" and not datos.get("enlace"):
        raise NoPermitido("Para una reunión externa pega el enlace (https://…) de Meet, Zoom u otra plataforma.")
    if modo != "externa" and not consentimiento_vigente(db, a["padre_id"], "llamadas"):
        raise NoPermitido("La familia aún no activó «Llamadas y videollamadas» en Permisos. Mientras tanto puedes usar un enlace externo.")
    fila = db.execute(
        text("""INSERT INTO citas (acceso_id, propuesta_por, modo, inicio, duracion_min, sala, enlace, nota)
                VALUES (CAST(:a AS uuid), :p, :m, :i, :d, :s, :e, :n)
                RETURNING id::text AS id, propuesta_por, modo, inicio, duracion_min, nota, estado"""),
        {"a": acceso_id, "p": usuario["rol"], "m": modo, "i": inicio, "d": datos["duracion_min"],
         "s": None if modo == "externa" else f"neurobridge-{secrets.token_hex(12)}",
         "e": datos.get("enlace") if modo == "externa" else None, "n": (datos.get("nota") or "").strip() or None},
    ).mappings().one()
    db.commit()
    return _cita_out(dict(fila), usuario["rol"])


def _cita(db: Session, usuario: dict, cita_id: str) -> tuple[dict, dict]:
    f = db.execute(
        text("""SELECT id::text AS id, acceso_id::text AS acceso_id, propuesta_por, modo, inicio, duracion_min,
                       sala, enlace, nota, estado FROM citas WHERE id = CAST(:c AS uuid)"""),
        {"c": cita_id},
    ).mappings().first()
    if f is None:
        raise NoEncontrado()
    return dict(f), _acceso(db, usuario, f["acceso_id"])


def responder(db: Session, usuario: dict, cita_id: str, accion: str) -> dict:
    c, a = _cita(db, usuario, cita_id)
    _vigente(a)
    if accion == "confirmar":
        if c["estado"] != "propuesta" or c["propuesta_por"] == usuario["rol"]:
            raise NoPermitido("Solo quien recibe la propuesta puede confirmarla.")
        if c["modo"] != "externa" and not consentimiento_vigente(db, a["padre_id"], "llamadas"):
            raise NoPermitido("Para confirmar una llamada en NeuroBridge, la familia debe activar «Llamadas y videollamadas» en Permisos.")
        nuevo = "confirmada"
    else:
        if c["estado"] == "cancelada":
            raise NoPermitido("La cita ya estaba cancelada.")
        nuevo = "cancelada"
    fila = db.execute(
        text("""UPDATE citas SET estado = :e, actualizado_en = now() WHERE id = CAST(:c AS uuid)
                RETURNING id::text AS id, propuesta_por, modo, inicio, duracion_min, nota, estado"""),
        {"e": nuevo, "c": cita_id},
    ).mappings().one()
    db.commit()
    return _cita_out(dict(fila), usuario["rol"])


def unirse(db: Session, usuario: dict, cita_id: str) -> str:
    c, a = _cita(db, usuario, cita_id)
    _vigente(a)
    if c["estado"] != "confirmada":
        raise NoPermitido("La cita todavía no está confirmada por las dos partes.")
    ahora = datetime.now(timezone.utc)
    if not (c["inicio"] - timedelta(minutes=15) <= ahora <= c["inicio"] + timedelta(minutes=c["duracion_min"] + 30)):
        raise NoPermitido("Puedes unirte desde 15 minutos antes de la hora acordada.")
    if c["modo"] == "externa":
        return c["enlace"]
    if not consentimiento_vigente(db, a["padre_id"], "llamadas"):
        raise NoPermitido("La familia retiró el permiso de llamadas.")
    # A Jitsi no se le envía ningún nombre real: ni del niño ni del adulto
    nombre = "Especialista" if usuario["rol"] == "especialista" else "Familia"
    opciones = [f'userInfo.displayName="{nombre}"', "config.prejoinConfig.enabled=true"]
    if c["modo"] == "audio":
        opciones += ["config.startAudioOnly=true", "config.startWithVideoMuted=true"]
    return f"https://{get_settings().jitsi_dominio}/{c['sala']}#" + "&".join(opciones)


def pendientes(db: Session, usuario: dict) -> dict:
    l = accesos(db, usuario, None)
    vig = [x for x in l if x["estado"] == "vigente"]
    return {"mensajes": sum(x["sin_leer"] for x in vig), "citas": sum(x["citas_por_responder"] for x in vig)}
