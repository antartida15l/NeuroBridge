from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.core.security import TokenInvalido, decodificar_token
from app.db import get_db
from app.deps import usuario_actual
from app.modules.video_vivo import service
from app.modules.video_vivo.schemas import EstadoOut, HistorialOut, PendienteOut, SdpIn, SolicitarIn, SolicitudOut

router = APIRouter(prefix="/video-vivo", tags=["video-vivo"])


def padre(u: dict = Depends(usuario_actual)) -> dict:
    """La cuenta de la familia (la usa también el dispositivo donde juega el niño)."""
    if u["rol"] != "padre":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Sin permiso")
    return u


def padre_con_zona(u: dict = Depends(padre), x_zona_padres: str | None = Header(default=None)) -> dict:
    """Solo el adulto, con su PIN, puede pedir ver la cámara y aceptar la conexión."""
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
    except service.NoPermitido as e:
        raise HTTPException(status.HTTP_409_CONFLICT, e.mensaje)


@router.post("/solicitar", response_model=SolicitudOut, status_code=status.HTTP_201_CREATED)
def solicitar(datos: SolicitarIn, u: dict = Depends(padre_con_zona), db: Session = Depends(get_db)):
    vid = _errores(lambda: service.solicitar(db, u["id"], str(datos.nino_id)))
    return {"id": vid, "ice_servers": service.ice_servers()}


@router.get("/pendiente", response_model=PendienteOut)
def pendiente(nino_id: UUID, u: dict = Depends(padre), db: Session = Depends(get_db)):
    return {"id": service.pendiente(db, u["id"], str(nino_id)), "ice_servers": service.ice_servers()}


@router.get("/historial", response_model=list[HistorialOut])
def historial(limite: int = Query(20, ge=1, le=100), u: dict = Depends(padre_con_zona), db: Session = Depends(get_db)):
    return service.historial(db, u["id"], limite)


@router.get("/{vid}", response_model=EstadoOut)
def obtener(vid: UUID, u: dict = Depends(padre), db: Session = Depends(get_db)):
    return _errores(lambda: service.obtener(db, u["id"], str(vid)))


@router.post("/{vid}/oferta", status_code=status.HTTP_204_NO_CONTENT)
def oferta(vid: UUID, datos: SdpIn, u: dict = Depends(padre), db: Session = Depends(get_db)):
    _errores(lambda: service.ofrecer(db, u["id"], str(vid), datos.sdp))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{vid}/respuesta", status_code=status.HTTP_204_NO_CONTENT)
def respuesta(vid: UUID, datos: SdpIn, u: dict = Depends(padre_con_zona), db: Session = Depends(get_db)):
    _errores(lambda: service.responder(db, u["id"], str(vid), datos.sdp))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{vid}/terminar", status_code=status.HTTP_204_NO_CONTENT)
def terminar(vid: UUID, u: dict = Depends(padre), db: Session = Depends(get_db)):
    _errores(lambda: service.terminar(db, u["id"], str(vid)))
    return Response(status_code=status.HTTP_204_NO_CONTENT)
