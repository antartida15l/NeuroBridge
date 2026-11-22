from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session

from app.core import correo
from app.core.rate_limit import limiter
from app.db import get_db
from app.deps import requiere_rol
from app.modules.admin import service
from app.modules.cuentas import codigos

router = APIRouter(prefix="/admin", tags=["admin"])
solo_admin = requiere_rol("admin")


class EspecialistaIn(BaseModel):
    email: EmailStr


class EspecialistaOut(BaseModel):
    id: str
    email: str
    creado_en: datetime
    activada: bool
    accesos_vigentes: int


class AuditoriaAdminOut(BaseModel):
    id: int
    admin_email: str
    accion: str
    objetivo: str
    fecha: datetime


@router.get("/resumen")
def resumen(u: dict = Depends(solo_admin), db: Session = Depends(get_db)):
    return service.resumen(db)


@router.get("/especialistas", response_model=list[EspecialistaOut])
def listar(u: dict = Depends(solo_admin), db: Session = Depends(get_db)):
    return service.listar_especialistas(db)


@router.post("/especialistas", response_model=EspecialistaOut, status_code=201)
@limiter.limit("20/hour")
def crear(request: Request, datos: EspecialistaIn, tareas: BackgroundTasks,
          u: dict = Depends(solo_admin), db: Session = Depends(get_db)):
    try:
        nuevo = service.crear_especialista(db, u, datos.email)
    except service.CorreoEnUso:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Ese correo ya tiene una cuenta")
    codigo = codigos.crear(db, nuevo["id"], "recuperar")
    db.commit()
    # El especialista entra con «Olvidé mi contraseña» usando este código y elige la suya.
    tareas.add_task(correo.enviar_codigo_recuperacion, nuevo["email"], codigo)
    return next(e for e in service.listar_especialistas(db) if e["id"] == nuevo["id"])


@router.delete("/especialistas/{usuario_id}", status_code=204)
def eliminar(usuario_id: UUID, u: dict = Depends(solo_admin), db: Session = Depends(get_db)):
    try:
        service.eliminar_especialista(db, u, str(usuario_id))
    except service.NoEncontrado:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Especialista no encontrado")


@router.get("/auditoria", response_model=list[AuditoriaAdminOut])
def auditoria(u: dict = Depends(solo_admin), db: Session = Depends(get_db)):
    return service.listar_auditoria(db)