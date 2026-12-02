"""Cámara en vivo para la familia.

El servidor solo hace de «buzón» para que los dos navegadores (el del niño y el del adulto)
intercambien sus datos de conexión. Luego el vídeo va DIRECTO de un navegador al otro (WebRTC):
no pasa por el servidor, no se graba y no se guarda ninguna imagen.

Reglas:
- Solo la familia dueña del perfil, con su PIN (zona de padres), puede pedir ver la cámara.
- Hacen falta DOS permisos vigentes: «camara» (análisis en el navegador) y «video_en_vivo».
- Solo mientras el niño tiene una sesión abierta con la cámara activa.
- Cada vista dura como máximo 10 minutos y queda registrada (sin imágenes).
- Si la familia retira el permiso, la vista se corta en la siguiente consulta.
"""
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.modules.consentimientos.service import consentimiento_vigente

MAX_MIN = 10


class NoEncontrado(Exception):
    pass


class NoPermitido(Exception):
    def __init__(self, mensaje: str):
        super().__init__(mensaje)
        self.mensaje = mensaje


def ice_servers() -> list[dict]:
    """En la misma red (wifi de casa o del congreso) no hace falta nada.
    Para redes distintas se puede poner WEBRTC_STUN en el .env (ej. stun:stun.l.google.com:19302)."""
    stun = getattr(get_settings(), "webrtc_stun", "") or ""
    return [{"urls": stun}] if stun else []


def permisos_ok(db: Session, padre_id: str) -> bool:
    return consentimiento_vigente(db, padre_id, "camara") and consentimiento_vigente(db, padre_id, "video_en_vivo")


def _caducar(db: Session) -> None:
    db.execute(text(f"""
        UPDATE video_vivo SET estado = 'terminado', terminado_en = now()
        WHERE estado <> 'terminado' AND (
              creado_en < now() - interval '{MAX_MIN} minutes'
           OR (estado = 'solicitado' AND creado_en      < now() - interval '60 seconds')
           OR (estado = 'ofrecido'   AND actualizado_en < now() - interval '60 seconds'))"""))
    # Vistas de un especialista: se cortan si la familia apagó el monitoreo o revocó el acceso
    db.execute(text("""
        UPDATE video_vivo v SET estado = 'terminado', terminado_en = now()
        WHERE v.especialista_id IS NOT NULL AND v.estado <> 'terminado' AND NOT EXISTS (
            SELECT 1 FROM accesos_especialista a
            WHERE a.nino_id = v.nino_id AND a.especialista_id = v.especialista_id
              AND a.monitoreo_vivo AND a.revocado_en IS NULL AND a.expira_en > now())"""))


def _terminar_todo(db: Session, padre_id: str) -> None:
    db.execute(
        text("""UPDATE video_vivo SET estado = 'terminado', terminado_en = now()
                WHERE padre_id = CAST(:p AS uuid) AND estado <> 'terminado'"""),
        {"p": padre_id},
    )


def _jugando_con_camara(db: Session, nino_id: str) -> bool:
    return db.execute(
        text("""SELECT 1 FROM sesiones
                WHERE nino_id = CAST(:n AS uuid) AND fin IS NULL
                  AND COALESCE((ajustes->>'camara')::boolean, false)
                  AND inicio > now() - interval '3 hours'
                LIMIT 1"""),
        {"n": nino_id},
    ).first() is not None


def solicitar(db: Session, padre_id: str, nino_id: str) -> str:
    nino = db.execute(
        text("SELECT 1 FROM ninos WHERE id = CAST(:n AS uuid) AND padre_id = CAST(:p AS uuid)"),
        {"n": nino_id, "p": padre_id},
    ).first()
    if nino is None:
        raise NoEncontrado()
    if not permisos_ok(db, padre_id):
        raise NoPermitido("Para ver la cámara en vivo activa «Cámara» y «Ver la cámara en vivo» en Permisos.")
    jugando = db.execute(
        text("""SELECT 1 FROM sesiones
                WHERE nino_id = CAST(:n AS uuid) AND fin IS NULL
                  AND COALESCE((ajustes->>'camara')::boolean, false)
                  AND inicio > now() - interval '3 hours'
                LIMIT 1"""),
        {"n": nino_id},
    ).first()
    if jugando is None:
        raise NoPermitido("Solo se puede ver mientras juega con la cámara activada.")
    db.execute(
        text("""UPDATE video_vivo SET estado = 'terminado', terminado_en = now()
                WHERE nino_id = CAST(:n AS uuid) AND estado <> 'terminado'"""),
        {"n": nino_id},
    )
    nuevo = db.execute(
        text("""INSERT INTO video_vivo (nino_id, padre_id) VALUES (CAST(:n AS uuid), CAST(:p AS uuid))
                RETURNING id::text"""),
        {"n": nino_id, "p": padre_id},
    ).scalar_one()
    db.commit()
    return nuevo


def pendiente(db: Session, padre_id: str, nino_id: str) -> str | None:
    """Lo consulta el dispositivo del niño cada pocos segundos."""
    _caducar(db)
    if not permisos_ok(db, padre_id):
        _terminar_todo(db, padre_id)
        db.commit()
        return None
    fila = db.execute(
        text("""SELECT id::text FROM video_vivo
                WHERE nino_id = CAST(:n AS uuid) AND padre_id = CAST(:p AS uuid) AND estado = 'solicitado'
                ORDER BY creado_en DESC LIMIT 1"""),
        {"n": nino_id, "p": padre_id},
    ).scalar()
    db.commit()
    return fila


def obtener(db: Session, padre_id: str, vid: str) -> dict:
    _caducar(db)
    if not permisos_ok(db, padre_id):
        _terminar_todo(db, padre_id)
    db.commit()
    f = db.execute(
        text("""SELECT id::text AS id, estado, oferta, respuesta FROM video_vivo
                WHERE id = CAST(:v AS uuid) AND padre_id = CAST(:p AS uuid)"""),
        {"v": vid, "p": padre_id},
    ).mappings().first()
    if f is None:
        raise NoEncontrado()
    return dict(f)


def _avanzar(db: Session, padre_id: str, vid: str, de: str, a: str, campo: str, sdp: str) -> None:
    obtener(db, padre_id, vid)  # 404 si no es suyo; además caduca lo vencido
    extra = ", conectado_en = now()" if a == "conectado" else ""
    ok = db.execute(
        text(f"""UPDATE video_vivo SET {campo} = :s, estado = :a, actualizado_en = now(){extra}
                 WHERE id = CAST(:v AS uuid) AND padre_id = CAST(:p AS uuid) AND estado = :de
                 RETURNING id"""),
        {"s": sdp, "a": a, "de": de, "v": vid, "p": padre_id},
    ).first()
    db.commit()
    if ok is None:
        raise NoPermitido("Esta conexión ya no está activa. Vuelve a intentarlo.")


def ofrecer(db: Session, padre_id: str, vid: str, sdp: str) -> None:
    """El navegador del niño publica su oferta."""
    _avanzar(db, padre_id, vid, "solicitado", "ofrecido", "oferta", sdp)


def responder(db: Session, padre_id: str, vid: str, sdp: str) -> None:
    """El navegador del adulto publica su respuesta: desde aquí el vídeo va directo."""
    _avanzar(db, padre_id, vid, "ofrecido", "conectado", "respuesta", sdp)


def terminar(db: Session, padre_id: str, vid: str) -> None:
    obtener(db, padre_id, vid)
    db.execute(
        text("""UPDATE video_vivo SET estado = 'terminado', terminado_en = now(), oferta = NULL, respuesta = NULL
                WHERE id = CAST(:v AS uuid) AND padre_id = CAST(:p AS uuid) AND estado <> 'terminado'"""),
        {"v": vid, "p": padre_id},
    )
    db.commit()


def historial(db: Session, padre_id: str, limite: int) -> list[dict]:
    filas = db.execute(
        text("""SELECT v.id::text AS id, n.nombre AS nino_nombre, v.creado_en,
                       v.conectado_en IS NOT NULL AS conectado,
                       CASE WHEN v.conectado_en IS NULL THEN NULL
                            ELSE EXTRACT(EPOCH FROM (COALESCE(v.terminado_en, now()) - v.conectado_en))::int END AS duracion_s,
                       u.email::text AS especialista_email
                FROM video_vivo v JOIN ninos n ON n.id = v.nino_id
                LEFT JOIN usuarios u ON u.id = v.especialista_id
                WHERE v.padre_id = CAST(:p AS uuid)
                ORDER BY v.creado_en DESC LIMIT :l"""),
        {"p": padre_id, "l": limite},
    ).mappings().all()
    return [dict(f) for f in filas]


# ---------- Especialista (solo con monitoreo activado por la familia) ----------
def solicitar_especialista(db: Session, especialista_id: str, nino_id: str, padre_id: str) -> str:
    """padre_id es la familia del niño: su dispositivo encuentra la solicitud como siempre."""
    _caducar(db)
    if not permisos_ok(db, padre_id):
        db.commit()
        raise NoPermitido("La familia no tiene activados los permisos de cámara y de cámara en vivo.")
    if not _jugando_con_camara(db, nino_id):
        db.commit()
        raise NoPermitido("Solo se puede ver mientras juega con la cámara activada.")
    db.execute(
        text("""UPDATE video_vivo SET estado = 'terminado', terminado_en = now()
                WHERE nino_id = CAST(:n AS uuid) AND estado <> 'terminado'"""),
        {"n": nino_id},
    )
    nuevo = db.execute(
        text("""INSERT INTO video_vivo (nino_id, padre_id, especialista_id)
                VALUES (CAST(:n AS uuid), CAST(:p AS uuid), CAST(:e AS uuid)) RETURNING id::text"""),
        {"n": nino_id, "p": padre_id, "e": especialista_id},
    ).scalar_one()
    db.commit()
    return nuevo


def obtener_especialista(db: Session, especialista_id: str, vid: str) -> dict:
    _caducar(db)
    db.commit()
    f = db.execute(
        text("""SELECT id::text AS id, estado, oferta, respuesta FROM video_vivo
                WHERE id = CAST(:v AS uuid) AND especialista_id = CAST(:e AS uuid)"""),
        {"v": vid, "e": especialista_id},
    ).mappings().first()
    if f is None:
        raise NoEncontrado()
    return dict(f)


def responder_especialista(db: Session, especialista_id: str, vid: str, sdp: str) -> None:
    obtener_especialista(db, especialista_id, vid)
    ok = db.execute(
        text("""UPDATE video_vivo SET respuesta = :s, estado = 'conectado', actualizado_en = now(), conectado_en = now()
                WHERE id = CAST(:v AS uuid) AND especialista_id = CAST(:e AS uuid) AND estado = 'ofrecido'
                RETURNING id"""),
        {"s": sdp, "v": vid, "e": especialista_id},
    ).first()
    db.commit()
    if ok is None:
        raise NoPermitido("Esta conexión ya no está activa. Vuelve a intentarlo.")


def terminar_especialista(db: Session, especialista_id: str, vid: str) -> None:
    obtener_especialista(db, especialista_id, vid)
    db.execute(
        text("""UPDATE video_vivo SET estado = 'terminado', terminado_en = now(), oferta = NULL, respuesta = NULL
                WHERE id = CAST(:v AS uuid) AND especialista_id = CAST(:e AS uuid) AND estado <> 'terminado'"""),
        {"v": vid, "e": especialista_id},
    )
    db.commit()
