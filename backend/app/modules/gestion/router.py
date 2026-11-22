from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy.orm import Session

from app.core import correo
from app.core.rate_limit import limiter
from app.db import get_db
from app.deps import requiere_rol
from app.modules.gestion import service
from app.modules.gestion.schemas import CuentaCambioIn, CuentaNuevaIn, CuentaOut, EstadisticasOut

router = APIRouter(prefix="/admin/gestion", tags=["admin"])
solo_admin = requiere_rol("admin")

_NO_EDITABLE = HTTPException(status.HTTP_403_FORBIDDEN, "Las cuentas de administrador no se modifican desde aquí")
_NO_ENCONTRADA = HTTPException(status.HTTP_404_NOT_FOUND, "Cuenta no encontrada")


@router.get("/cuentas", response_model=list[CuentaOut])
def cuentas(rol: str | None = Query(None, pattern="^(padre|especialista|admin)$"),
            q: str | None = Query(None, max_length=100),
            u: dict = Depends(solo_admin), db: Session = Depends(get_db)):
    return service.listar(db, rol, q)


@router.post("/cuentas", status_code=status.HTTP_201_CREATED)
@limiter.limit("20/minute")
def crear(request: Request, datos: CuentaNuevaIn, tareas: BackgroundTasks,
          u: dict = Depends(solo_admin), db: Session = Depends(get_db)):
    try:
        cuenta_id, codigo = service.crear(db, u, datos.email, datos.rol)
    except service.Conflicto as e:
        raise HTTPException(status.HTTP_409_CONFLICT, e.mensaje)
    tareas.add_task(correo.enviar_codigo_recuperacion, datos.email.strip().lower(), codigo)
    return {"id": cuenta_id}


@router.patch("/cuentas/{cuenta_id}", status_code=status.HTTP_204_NO_CONTENT)
def cambiar(cuenta_id: UUID, datos: CuentaCambioIn, u: dict = Depends(solo_admin), db: Session = Depends(get_db)):
    try:
        service.cambiar(db, u, str(cuenta_id), datos.rol, datos.email_verificado)
    except service.NoEncontrada:
        raise _NO_ENCONTRADA
    except service.Prohibido:
        raise _NO_EDITABLE
    except service.Conflicto as e:
        raise HTTPException(status.HTTP_409_CONFLICT, e.mensaje)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/cuentas/{cuenta_id}/cerrar-sesiones", status_code=status.HTTP_204_NO_CONTENT)
def cerrar_sesiones(cuenta_id: UUID, u: dict = Depends(solo_admin), db: Session = Depends(get_db)):
    try:
        service.cerrar_sesiones(db, u, str(cuenta_id))
    except service.NoEncontrada:
        raise _NO_ENCONTRADA
    except service.Prohibido:
        raise _NO_EDITABLE
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/cuentas/{cuenta_id}/enviar-codigo", status_code=status.HTTP_202_ACCEPTED)
@limiter.limit("10/minute")
def enviar_codigo(request: Request, cuenta_id: UUID, tareas: BackgroundTasks,
                  u: dict = Depends(solo_admin), db: Session = Depends(get_db)):
    try:
        email, codigo = service.nuevo_codigo(db, u, str(cuenta_id))
    except service.NoEncontrada:
        raise _NO_ENCONTRADA
    except service.Prohibido:
        raise _NO_EDITABLE
    tareas.add_task(correo.enviar_codigo_recuperacion, email, codigo)
    return {"mensaje": "Se envió un código para elegir una contraseña nueva."}


@router.delete("/cuentas/{cuenta_id}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar(cuenta_id: UUID, u: dict = Depends(solo_admin), db: Session = Depends(get_db)):
    try:
        service.eliminar(db, u, str(cuenta_id))
    except service.NoEncontrada:
        raise _NO_ENCONTRADA
    except service.Prohibido:
        raise _NO_EDITABLE
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/estadisticas", response_model=EstadisticasOut)
def estadisticas(u: dict = Depends(solo_admin), db: Session = Depends(get_db)):
    return service.estadisticas(db)
