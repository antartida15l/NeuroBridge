from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.modules.sesiones.schemas import LecturaIn

Motivo = Literal["atencion_baja", "ausente", "malestar", "concentracion"]
Accion = Literal["aviso_voz", "pausa", "juego", "premio"]


class _Estricto(BaseModel):
    model_config = ConfigDict(extra="forbid")


class AlertaIn(_Estricto):
    t: int = Field(ge=0, le=14_400)
    motivo: Motivo
    accion: Accion


class ProgresoIn(_Estricto):
    hechos: int = Field(ge=0, le=100)
    total: int = Field(ge=1, le=100)


class LatidoIn(_Estricto):
    """Lo que el navegador del niño avisa cada pocos segundos. Solo etiquetas y números."""
    lecturas: list[LecturaIn] = Field(default_factory=list, max_length=20)
    alertas: list[AlertaIn] = Field(default_factory=list, max_length=5)
    progreso: ProgresoIn | None = None
    puntos: int = Field(default=0, ge=0, le=500)


class EstadoVivoOut(BaseModel):
    atencion: float | None = None
    emocion: str | None = None
    rostro: bool | None = None
    puntos: int = 0
    hechos: int | None = None
    total: int | None = None
    camara: bool = False


class VivoOut(BaseModel):
    nino_id: str
    nombre: str
    jugando: bool
    habilidad: str | None
    hace_s: int | None
    estado: EstadoVivoOut | None
    sin_leer: int


class AlertaOut(BaseModel):
    id: int
    nino_id: str
    nombre: str
    motivo: Motivo
    accion: Accion
    texto: str
    creado_en: datetime
    leida: bool


class LeerIn(_Estricto):
    nino_id: str | None = None


class LeerOut(BaseModel):
    leidas: int