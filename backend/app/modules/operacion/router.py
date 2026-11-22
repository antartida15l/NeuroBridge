import json
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, ConfigDict
from sqlalchemy.orm import Session

from app.core.rate_limit import limiter
from app.db import get_db
from app.deps import zona_padres
from app.modules.operacion import service

router = APIRouter(prefix="/cuenta", tags=["operacion"])


class EliminarIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    confirmacion: Literal["ELIMINAR"]


@router.get("/exportar")
@limiter.limit("5/hour")
def exportar(request: Request, u: dict = Depends(zona_padres), db: Session = Depends(get_db)):
    datos = service.exportar(db, u["id"])
    return Response(
        content=json.dumps(datos, default=str, ensure_ascii=False),
        media_type="application/json",
        headers={"Content-Disposition": 'attachment; filename="neurobridge-mis-datos.json"',
                 "Cache-Control": "no-store"},
    )


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit("3/hour")
def eliminar(request: Request, datos: EliminarIn, response: Response,
             u: dict = Depends(zona_padres), db: Session = Depends(get_db)):
    if not service.eliminar_cuenta(db, u["id"]):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Cuenta no encontrada")
    response.delete_cookie("nb_refresh", path="/auth")