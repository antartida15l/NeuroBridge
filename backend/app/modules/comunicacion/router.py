from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response, status
from sqlalchemy.orm import Session

from app.core.rate_limit import limiter
from app.core.security import TokenInvalido, decodificar_token
from app.db import get_db
from app.deps import requiere_rol, usuario_actual
from app.modules.comunicacion import service
from app.modules.comunicacion.schemas import (
    AccesoChatOut, CitaIn, CitaOut, MensajeIn, MensajeOut, PendientesOut, UnirseOut,
)

router = APIRouter(prefix="/comunicacion", tags=["comunicacion"])


def participante(u: dict = Depends(usuario_actual), x_zona_padres: str | None = Header(default=None)) -> dict:
    """Familia (con la zona de padres abierta, así un niño no puede leer ni escribir) o especialista."""
    if u["rol"] == "especialista":
        return u
    if u["rol"] != "padre":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Sin permiso")
    err = HTTPException(status.HTTP_403_FORBIDDEN, detail={"codigo": "zona_padres_requerida"})
    if not x_zona_padres:
        raise err
    try:
        p = decodificar_token(x_zona_padres, "zona")
    except TokenInvalido:
        raise err
    if p["sub"] != u["id"] or p["ver"] != u["token_version"]:
        raise err
    return u


def _errores(f):
    try:
        return f()
    except service.NoEncontrado:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No encontrado")
    except service.SoloLectura:
        raise HTTPException(status.HTTP_409_CONFLICT, "Este acceso ya no está vigente: la conversación quedó en solo lectura")
    except service.NoPermitido as e:
        raise HTTPException(status.HTTP_409_CONFLICT, e.mensaje)


@router.get("/accesos", response_model=list[AccesoChatOut])
def accesos(nino_id: UUID | None = None, u: dict = Depends(participante), db: Session = Depends(get_db)):
    return service.accesos(db, u, str(nino_id) if nino_id else None)


@router.get("/pendientes", response_model=PendientesOut)
def pendientes(u: dict = Depends(participante), db: Session = Depends(get_db)):
    return service.pendientes(db, u)


@router.get("/accesos/{acceso_id}/mensajes", response_model=list[MensajeOut])
def mensajes(acceso_id: UUID, u: dict = Depends(participante), db: Session = Depends(get_db)):
    return _errores(lambda: service.mensajes(db, u, str(acceso_id)))


@router.post("/accesos/{acceso_id}/mensajes", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit("30/minute")
def escribir(request: Request, acceso_id: UUID, datos: MensajeIn, u: dict = Depends(participante), db: Session = Depends(get_db)):
    _errores(lambda: service.escribir(db, u, str(acceso_id), datos.texto, datos.tipo))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/recomendaciones")
def recomendaciones(nino_id: UUID = Query(...), u: dict = Depends(requiere_rol("padre")), db: Session = Depends(get_db)):
    return service.recomendaciones(db, u["id"], str(nino_id))


@router.get("/accesos/{acceso_id}/citas", response_model=list[CitaOut])
def citas(acceso_id: UUID, u: dict = Depends(participante), db: Session = Depends(get_db)):
    return _errores(lambda: service.citas(db, u, str(acceso_id)))


@router.post("/accesos/{acceso_id}/citas", response_model=CitaOut, status_code=status.HTTP_201_CREATED)
@limiter.limit("20/minute")
def agendar(request: Request, acceso_id: UUID, datos: CitaIn, u: dict = Depends(participante), db: Session = Depends(get_db)):
    return _errores(lambda: service.agendar(db, u, str(acceso_id), datos.model_dump()))


@router.post("/citas/{cita_id}/confirmar", response_model=CitaOut)
def confirmar(cita_id: UUID, u: dict = Depends(participante), db: Session = Depends(get_db)):
    return _errores(lambda: service.responder(db, u, str(cita_id), "confirmar"))


@router.post("/citas/{cita_id}/cancelar", response_model=CitaOut)
def cancelar(cita_id: UUID, u: dict = Depends(participante), db: Session = Depends(get_db)):
    return _errores(lambda: service.responder(db, u, str(cita_id), "cancelar"))


@router.get("/citas/{cita_id}/unirse", response_model=UnirseOut)
def unirse(cita_id: UUID, u: dict = Depends(participante), db: Session = Depends(get_db)):
    return {"url": _errores(lambda: service.unirse(db, u, str(cita_id)))}
