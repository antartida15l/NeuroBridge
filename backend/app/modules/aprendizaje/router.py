"""Historial de aprendizaje.

- La familia lo ve con la zona de padres abierta y puede dejar sus propias observaciones.
- El especialista lo ve solo si la familia le dio acceso vigente (queda registrado), y deja
  conclusiones y recomendaciones que la familia lee. Con alcance «resumen» no ve las sesiones una por una.
- Cada consulta, nota o borrado del especialista queda en `auditoria_accesos` (la familia lo ve).
- Las notas se guardan cifradas (AES-GCM, `app/core/crypto.py`) y hay límite de peticiones por IP.
"""
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy.orm import Session

from app.core.rate_limit import limiter
from app.db import get_db
from app.deps import requiere_rol
from app.modules.aprendizaje import adaptativo, service
from app.modules.aprendizaje import companero
from app.modules.aprendizaje.schemas import CompaneroIn, CompaneroOut, HistorialOut, NotaIn, NotaOut
from app.modules.emociones.especialista import _acceso
from app.modules.zona import padre_con_zona

router = APIRouter(prefix="/aprendizaje", tags=["aprendizaje"])
router_especialista = APIRouter(prefix="/especialista/aprendizaje", tags=["especialista"])
solo_especialista = requiere_rol("especialista")
solo_padre = requiere_rol("padre")
_404 = HTTPException(status.HTTP_404_NOT_FOUND, "No encontrado")


def _de_familia(db: Session, u: dict, nino_id: UUID) -> str:
    if not service.es_de_familia(db, u["id"], str(nino_id)):
        raise _404
    return str(nino_id)


@router.get("/ninos/{nino_id}", response_model=HistorialOut)
@limiter.limit("60/minute")
def historial(request: Request, nino_id: UUID, dias: int = Query(60, ge=7, le=365), u: dict = Depends(padre_con_zona),
              db: Session = Depends(get_db)):
    nid = _de_familia(db, u, nino_id)
    h = service.historial(db, nid, dias)
    h["proxima"] = _proxima(db, u["id"], nid)
    return h


def _proxima(db: Session, padre_id: str, nino_id: str) -> dict:
    """Lo que el sistema decidió para la próxima sesión, con su motivo."""
    from app.modules.ninos import service as ninos
    from app.modules.preferencias.router import leer
    from app.modules.sesiones.congelar_ajustes import preguntas_por_edad
    nino = ninos.obtener(db, padre_id, nino_id)
    return adaptativo.proxima_sesion(db, nino, preguntas_por_edad(nino["edad"]), leer(db, padre_id).ninos.get(nino_id))


# El compañero lo usa la pantalla del niño: basta la cuenta de la familia (sin PIN)
@router.get("/ninos/{nino_id}/companero", response_model=CompaneroOut)
def ver_companero(nino_id: UUID, u: dict = Depends(solo_padre), db: Session = Depends(get_db)):
    nid = _de_familia(db, u, nino_id)
    from app.modules.preferencias.router import leer
    ajuste = leer(db, u["id"]).ninos.get(nid)
    return {**companero.obtener(db, nid), "permitido": ajuste.companero if ajuste else True}


@router.put("/ninos/{nino_id}/companero", response_model=CompaneroOut)
@limiter.limit("20/minute")
def elegir_companero(request: Request, nino_id: UUID, datos: CompaneroIn, u: dict = Depends(solo_padre),
                     db: Session = Depends(get_db)):
    return companero.guardar(db, _de_familia(db, u, nino_id), datos.animal, datos.nombre)


@router.get("/ninos/{nino_id}/album")
def ver_album(nino_id: UUID, u: dict = Depends(solo_padre), db: Session = Depends(get_db)):
    from app.modules.aprendizaje import album
    return album.ver(db, _de_familia(db, u, nino_id))


@router.post("/ninos/{nino_id}/notas", response_model=NotaOut, status_code=201)
@limiter.limit("20/minute")
def nota_familia(request: Request, nino_id: UUID, datos: NotaIn, u: dict = Depends(padre_con_zona), db: Session = Depends(get_db)):
    return service.agregar_nota(db, _de_familia(db, u, nino_id), u["id"], "padre", datos.model_dump())


@router.delete("/ninos/{nino_id}/notas/{nota_id}", status_code=204)
@limiter.limit("30/minute")
def borrar_familia(request: Request, nino_id: UUID, nota_id: UUID, u: dict = Depends(padre_con_zona), db: Session = Depends(get_db)):
    if not service.borrar_nota(db, _de_familia(db, u, nino_id), str(nota_id), u["id"]):
        raise _404
    return Response(status_code=204)


@router_especialista.get("/ninos/{nino_id}", response_model=HistorialOut)
@limiter.limit("60/minute")
def historial_especialista(request: Request, nino_id: UUID, dias: int = Query(60, ge=7, le=90),
                           u: dict = Depends(solo_especialista), db: Session = Depends(get_db)):
    a = _acceso(db, u, str(nino_id), "aprendizaje")
    h = service.historial(db, str(nino_id), dias)
    if a["alcance"] != "completo":
        h["sesiones"] = []   # con «resumen», sin sesiones una por una
    return h


@router_especialista.post("/ninos/{nino_id}/notas", response_model=NotaOut, status_code=201)
@limiter.limit("20/minute")
def nota_especialista(request: Request, nino_id: UUID, datos: NotaIn, u: dict = Depends(solo_especialista),
                      db: Session = Depends(get_db)):
    _acceso(db, u, str(nino_id), "nota_aprendizaje")
    nota = service.agregar_nota(db, str(nino_id), u["id"], "especialista", datos.model_dump())
    return {**nota, "autor": u.get("email")}


@router_especialista.delete("/ninos/{nino_id}/notas/{nota_id}", status_code=204)
@limiter.limit("30/minute")
def borrar_especialista(request: Request, nino_id: UUID, nota_id: UUID, u: dict = Depends(solo_especialista),
                        db: Session = Depends(get_db)):
    _acceso(db, u, str(nino_id), "borrar_nota_aprendizaje")
    if not service.borrar_nota(db, str(nino_id), str(nota_id), u["id"]):
        raise _404
    return Response(status_code=204)
