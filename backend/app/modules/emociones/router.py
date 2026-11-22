from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.db import get_db
from app.modules.emociones import service
from app.modules.emociones.schemas import AgregadoOut, ResumenIn, ResumenOut
from app.modules.zona import padre, padre_con_zona

router = APIRouter(prefix="/emociones", tags=["emociones"])


def _404(f):
    try:
        return f()
    except service.NoEncontrado:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No encontrado")


@router.post("/sesiones/{sesion_id}", status_code=status.HTTP_204_NO_CONTENT)
def guardar(sesion_id: UUID, datos: ResumenIn, u: dict = Depends(padre), db: Session = Depends(get_db)):
    """Lo envía el equipo del niño al terminar la sesión."""
    _404(lambda: service.guardar(db, u["id"], str(sesion_id), datos))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/sesiones/{sesion_id}", response_model=ResumenOut)
def obtener(sesion_id: UUID, u: dict = Depends(padre_con_zona), db: Session = Depends(get_db)):
    return _404(lambda: service.obtener(db, u["id"], str(sesion_id)))


@router.get("/ninos/{nino_id}", response_model=AgregadoOut)
def agregado(nino_id: UUID, dias: int = Query(30, ge=1, le=365), u: dict = Depends(padre_con_zona), db: Session = Depends(get_db)):
    return _404(lambda: service.agregado(db, u["id"], str(nino_id), dias))
