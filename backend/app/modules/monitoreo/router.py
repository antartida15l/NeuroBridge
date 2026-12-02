"""Monitoreo en vivo para el especialista: lo mismo que ve la familia, solo con su permiso.

Reglas:
- Hace falta un acceso vigente con «monitoreo en vivo» activado por la familia (apagado por defecto).
- La cámara además exige los permisos de la familia «camara» y «video_en_vivo».
- Sin permiso la respuesta es 404, así no se revela si el niño existe.
- La familia ve en la auditoría cuándo miró y qué ayudas envió. El video va directo entre
  navegadores, no pasa por el servidor y no se graba.
"""
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, ConfigDict
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.rate_limit import limiter
from app.db import get_db
from app.deps import requiere_rol
from app.modules.especialistas import service as accesos
from app.modules.supervision.schemas import EstadoVivoOut
from app.modules.supervision.service import VENTANA_VIVO_S, redactar
from app.modules.video_vivo import service as video
from app.modules.video_vivo.schemas import EstadoOut, SdpIn, SolicitudOut

router = APIRouter(prefix="/especialista/monitoreo", tags=["especialista"])
solo_especialista = requiere_rol("especialista")
_404 = HTTPException(status.HTTP_404_NOT_FOUND, "No encontrado")
AUDITAR_CADA_MIN = 10   # el estado se consulta cada pocos segundos: se registra una vez por ventana


class AlertaVivo(BaseModel):
    motivo: str
    accion: str
    texto: str
    hace_s: int


class VivoEspecialistaOut(BaseModel):
    nino_id: str
    nombre: str
    jugando: bool
    habilidad: str | None
    hace_s: int | None
    estado: EstadoVivoOut | None
    alertas: list[AlertaVivo]


class SolicitarIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    nino_id: UUID


Ayuda = Literal["frase", "pista", "dibujo", "pausa", "respirar", "estrella"]


class AyudaIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tipo: Ayuda


def _permiso(db: Session, u: dict, nino_id: str) -> dict:
    a = accesos.monitoreo_permitido(db, u["id"], nino_id)
    if a is None:
        raise _404
    return a


def _auditar_vista(db: Session, u: dict, nino_id: str, acceso: dict) -> None:
    reciente = db.execute(
        text("""SELECT 1 FROM auditoria_accesos
                WHERE nino_id = CAST(:n AS uuid) AND especialista_id = CAST(:e AS uuid) AND accion = 'vivo_visto'
                  AND fecha > now() - make_interval(mins => :m) LIMIT 1"""),
        {"n": nino_id, "e": u["id"], "m": AUDITAR_CADA_MIN},
    ).first()
    if reciente is None:
        accesos.registrar_uso_vivo(db, u, nino_id, acceso, "vivo_visto", {"que": "estado"})


@router.get("/ninos/{nino_id}", response_model=VivoEspecialistaOut)
@limiter.limit("40/minute")
def estado(request: Request, nino_id: UUID, u: dict = Depends(solo_especialista), db: Session = Depends(get_db)):
    nid = str(nino_id)
    acceso = _permiso(db, u, nid)
    s = db.execute(
        text("""SELECT id::text AS id, ajustes->>'habilidad' AS habilidad, estado_vivo AS estado,
                       EXTRACT(EPOCH FROM (now() - actualizado_en))::int AS hace_s
                FROM sesiones WHERE nino_id = CAST(:n AS uuid) AND fin IS NULL
                  AND actualizado_en > now() - make_interval(secs => :v)
                ORDER BY actualizado_en DESC LIMIT 1"""),
        {"n": nid, "v": VENTANA_VIVO_S},
    ).mappings().first()
    alertas = []
    if s:
        filas = db.execute(
            text("""SELECT motivo, accion, EXTRACT(EPOCH FROM (now() - creado_en))::int AS hace_s
                    FROM alertas_padres WHERE sesion_id = CAST(:s AS uuid) ORDER BY creado_en DESC LIMIT 15"""),
            {"s": s["id"]},
        ).mappings().all()
        alertas = [{**dict(f), "texto": redactar(acceso["nombre"], f["motivo"], f["accion"])} for f in filas]
    _auditar_vista(db, u, nid, acceso)
    return {"nino_id": nid, "nombre": acceso["nombre"], "jugando": s is not None,
            "habilidad": s["habilidad"] if s else None, "hace_s": s["hace_s"] if s else None,
            "estado": s["estado"] if s else None, "alertas": alertas}


def _errores(f):
    try:
        return f()
    except video.NoEncontrado:
        raise _404
    except video.NoPermitido as e:
        raise HTTPException(status.HTTP_409_CONFLICT, e.mensaje)


@router.post("/video/solicitar", response_model=SolicitudOut, status_code=201)
@limiter.limit("10/minute")
def solicitar(request: Request, datos: SolicitarIn, u: dict = Depends(solo_especialista), db: Session = Depends(get_db)):
    nid = str(datos.nino_id)
    acceso = _permiso(db, u, nid)
    vid = _errores(lambda: video.solicitar_especialista(db, u["id"], nid, acceso["padre_id"]))
    accesos.registrar_uso_vivo(db, u, nid, acceso, "vivo_visto", {"que": "camara"})
    return {"id": vid, "ice_servers": video.ice_servers()}


@router.get("/video/{vid}", response_model=EstadoOut)
def obtener(vid: UUID, u: dict = Depends(solo_especialista), db: Session = Depends(get_db)):
    return _errores(lambda: video.obtener_especialista(db, u["id"], str(vid)))


@router.post("/video/{vid}/respuesta", status_code=204)
def respuesta(vid: UUID, datos: SdpIn, u: dict = Depends(solo_especialista), db: Session = Depends(get_db)):
    _errores(lambda: video.responder_especialista(db, u["id"], str(vid), datos.sdp))
    return Response(status_code=204)


@router.post("/video/{vid}/terminar", status_code=204)
def terminar(vid: UUID, u: dict = Depends(solo_especialista), db: Session = Depends(get_db)):
    _errores(lambda: video.terminar_especialista(db, u["id"], str(vid)))
    return Response(status_code=204)


@router.post("/ninos/{nino_id}/ayuda", status_code=204)
@limiter.limit("30/minute")
def ayuda(request: Request, nino_id: UUID, datos: AyudaIn, u: dict = Depends(solo_especialista),
          db: Session = Depends(get_db)):
    """La ayuda viaja directo al niño por el canal de video; aquí solo queda constancia para la familia."""
    nid = str(nino_id)
    accesos.registrar_uso_vivo(db, u, nid, _permiso(db, u, nid), "ayuda_enviada", {"tipo": datos.tipo})
    return Response(status_code=204)


# ---------- Modo aula: todos los niños con monitoreo activado, en un solo panel ----------
class TarjetaAula(BaseModel):
    nino_id: str
    nombre: str
    jugando: bool
    habilidad: str | None
    hace_s: int | None
    estado: EstadoVivoOut | None
    avisos_recientes: int
    ultimo_aviso: str | None


@router.get("/aula", response_model=list[TarjetaAula])
@limiter.limit("30/minute")
def aula(request: Request, u: dict = Depends(solo_especialista), db: Session = Depends(get_db)):
    """Primero los que necesitan atención (avisos en los últimos 5 minutos), luego los que juegan."""
    filas = db.execute(
        text("""SELECT DISTINCT ON (a.nino_id) a.id::text AS acceso_id, a.alcance, a.nino_id::text AS nino_id,
                       n.nombre, n.padre_id::text AS padre_id
                FROM accesos_especialista a JOIN ninos n ON n.id = a.nino_id
                WHERE a.especialista_id = CAST(:e AS uuid) AND a.monitoreo_vivo
                  AND a.revocado_en IS NULL AND a.expira_en > now()
                ORDER BY a.nino_id, a.creado_en DESC"""),
        {"e": u["id"]},
    ).mappings().all()
    salida = []
    for f in filas:
        s = db.execute(
            text("""SELECT id::text AS id, ajustes->>'habilidad' AS habilidad, estado_vivo AS estado,
                           EXTRACT(EPOCH FROM (now() - actualizado_en))::int AS hace_s
                    FROM sesiones WHERE nino_id = CAST(:n AS uuid) AND fin IS NULL
                      AND actualizado_en > now() - make_interval(secs => :v)
                    ORDER BY actualizado_en DESC LIMIT 1"""),
            {"n": f["nino_id"], "v": VENTANA_VIVO_S},
        ).mappings().first()
        avisos = db.execute(
            text("""SELECT motivo, accion FROM alertas_padres WHERE nino_id = CAST(:n AS uuid)
                      AND creado_en > now() - interval '5 minutes' AND motivo <> 'concentracion'
                    ORDER BY creado_en DESC"""),
            {"n": f["nino_id"]},
        ).mappings().all()
        if s:
            _auditar_vista(db, u, f["nino_id"], dict(f))
        salida.append({
            "nino_id": f["nino_id"], "nombre": f["nombre"], "jugando": s is not None,
            "habilidad": s["habilidad"] if s else None, "hace_s": s["hace_s"] if s else None,
            "estado": s["estado"] if s else None, "avisos_recientes": len(avisos),
            "ultimo_aviso": redactar(f["nombre"], avisos[0]["motivo"], avisos[0]["accion"]) if avisos else None,
        })
    return sorted(salida, key=lambda t: (-t["avisos_recientes"], not t["jugando"], t["nombre"]))
