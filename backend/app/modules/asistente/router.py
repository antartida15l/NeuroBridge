from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.rate_limit import limiter
from app.db import get_db
from app.deps import zona_padres
from app.modules.asistente import service
from app.modules.asistente.schemas import EstadoOut, PreguntaIn, RespuestaOut

router = APIRouter(prefix="/asistente", tags=["asistente"])


@router.get("/estado", response_model=EstadoOut)
def estado(u: dict = Depends(zona_padres), db: Session = Depends(get_db)):
    return service.estado(db, u["id"])


@router.post("/preguntar", response_model=RespuestaOut)
@limiter.limit("20/minute")
def preguntar(request: Request, datos: PreguntaIn, u: dict = Depends(zona_padres), db: Session = Depends(get_db)):
    try:
        return service.preguntar(
            db, u["id"], datos.pregunta, str(datos.nino_id) if datos.nino_id else None,
            [m.model_dump() for m in datos.historial], datos.imagen.model_dump() if datos.imagen else None,
        )
    except service.NinoNoEncontrado:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Niño no encontrado")
    except service.ImagenInvalida:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "La imagen no es válida o pesa más de 4 MB")
    except service.LimiteDiario:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS,
                            "Llegaste al límite de preguntas de hoy. Mañana podrás seguir. Mientras tanto, revisa el reporte o consulta a un profesional.")
