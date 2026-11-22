from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy.orm import Session

from app.core.rate_limit import limiter
from app.db import get_db
from app.deps import requiere_rol, zona_padres
from app.modules.supervision import service
from app.modules.supervision.schemas import (
    AlertaOut, LatidoIn, LeerIn, LeerOut, VivoOut,
)

router = APIRouter(tags=["supervision"])
solo_padres = requiere_rol("padre")


@router.post("/sesiones/{sesion_id}/latido", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit("60/minute")
def latido(request: Request, sesion_id: UUID, datos: LatidoIn, u: dict = Depends(solo_padres),
           db: Session = Depends(get_db)):
    """El navegador del niño avisa cómo va. Si el permiso de cámara no está vigente, no se guarda nada."""
    try:
        service.registrar_latido(db, u["id"], str(sesion_id), datos.model_dump())
    except service.NoEncontrada:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No encontrado")
    except service.SesionCerrada:
        raise HTTPException(status.HTTP_409_CONFLICT, "La sesión ya terminó")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# Lo que ve el adulto exige la zona de padres (PIN): el niño no puede leerlo desde su pantalla.
@router.get("/supervision/vivo", response_model=list[VivoOut])
def vivo(u: dict = Depends(zona_padres), db: Session = Depends(get_db)):
    return service.vivo(db, u["id"])


@router.get("/supervision/alertas", response_model=list[AlertaOut])
def alertas(nino_id: UUID | None = None, limite: int = Query(30, ge=1, le=100),
            u: dict = Depends(zona_padres), db: Session = Depends(get_db)):
    return service.listar_alertas(db, u["id"], str(nino_id) if nino_id else None, limite)


@router.post("/supervision/alertas/leer", response_model=LeerOut)
def leer(datos: LeerIn, u: dict = Depends(zona_padres), db: Session = Depends(get_db)):
    return {"leidas": service.marcar_leidas(db, u["id"], datos.nino_id)}