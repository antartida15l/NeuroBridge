from app.modules.especialistas.router import router as accesos_router
from app.modules.especialistas.router import router_especialista
from app.modules.reportes.router import router as reportes_router
from fastapi.middleware.cors import CORSMiddleware
from app.config import get_settings
from fastapi import Depends, FastAPI
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.cabeceras import CabecerasSeguridad
from app.core.rate_limit import limiter
from app.db import get_db
from app.modules.cuentas.router import router as cuentas_router
from app.modules.consentimientos.router import router as consentimientos_router
from app.modules.ninos.router import router as ninos_router
from app.modules.contenido.router import router as contenido_router
from app.modules.sesiones.router import router as sesiones_router
from app.modules.dominio.router import router as dominio_router
from app.modules.operacion.router import router as operacion_router
from app.modules.admin.router import router as admin_router
from app.modules.supervision.router import router as supervision_router
from app.modules.asistente.router import router as asistente_router
from app.modules.gestion.router import router as gestion_router
from app.modules.comunicacion.router import router as comunicacion_router
from app.modules.video_vivo.router import router as video_vivo_router
from app.modules.preferencias.router import router as preferencias_router
from app.modules.emociones.router import router as emociones_router
from app.modules.apoyo.router import router as apoyo_router
from app.modules.emociones.especialista import router as emociones_especialista_router
from app.modules.admin_apoyo.router import router as admin_apoyo_router
from app.modules.aprendizaje.router import router as aprendizaje_router
from app.modules.aprendizaje.router import router_especialista as aprendizaje_especialista_router
from app.modules.monitoreo.router import router as monitoreo_router
from app.modules.metas.router import router as metas_router
from app.modules.planes.router import router_especialista as planes_especialista_router
from app.modules.planes.router import router_familia as planes_familia_router
from app.modules.admin.investigacion import router as investigacion_router

app = FastAPI(title="NeuroBridge API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type", "X-Zona-Padres"],
)
app.add_middleware(CabecerasSeguridad)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.include_router(cuentas_router)
app.include_router(consentimientos_router)
app.include_router(ninos_router)
app.include_router(contenido_router)
app.include_router(sesiones_router)
app.include_router(dominio_router)
app.include_router(reportes_router)
app.include_router(accesos_router)
app.include_router(router_especialista)
app.include_router(operacion_router)
app.include_router(admin_router)
app.include_router(supervision_router)
app.include_router(asistente_router)
app.include_router(gestion_router)
app.include_router(comunicacion_router)
app.include_router(video_vivo_router)
app.include_router(preferencias_router)
app.include_router(emociones_router)
app.include_router(apoyo_router)
app.include_router(emociones_especialista_router)
app.include_router(admin_apoyo_router)
app.include_router(aprendizaje_router)
app.include_router(aprendizaje_especialista_router)
app.include_router(monitoreo_router)
app.include_router(metas_router)
app.include_router(planes_especialista_router)
app.include_router(planes_familia_router)
app.include_router(investigacion_router)

@app.get("/salud")
def salud(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"estado": "ok"}