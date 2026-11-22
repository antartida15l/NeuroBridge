from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

Etiqueta = str  # la expresión que detecta el navegador (neutral, feliz, triste...): se limita su largo


class Punto(BaseModel):
    model_config = ConfigDict(extra="forbid")
    t: int = Field(ge=0, le=7200)
    a: float | None = Field(default=None, ge=0, le=1)
    e: str | None = Field(default=None, max_length=24)


class EjercicioEmo(BaseModel):
    model_config = ConfigDict(extra="forbid")
    n: int = Field(ge=0, le=50)
    inicio_s: int = Field(ge=0, le=7200)
    fin_s: int = Field(ge=0, le=7200)
    atencion: float | None = Field(default=None, ge=0, le=1)
    emocion: str | None = Field(default=None, max_length=24)
    distracciones: int = Field(default=0, ge=0, le=100)
    intentos: int = Field(default=0, ge=0, le=10)
    acerto: bool = False
    pistas: int = Field(default=0, ge=0, le=3)


class Evento(BaseModel):
    model_config = ConfigDict(extra="forbid")
    t: int = Field(ge=0, le=7200)
    tipo: Literal["aviso", "ausente", "malestar", "pausa", "pista", "apoyo", "concentracion", "frustracion", "senal_baja", "cansancio"]


class ResumenIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    habilidad: str = Field(max_length=40)
    duracion_s: int = Field(ge=0, le=7200)
    atencion_media: float | None = Field(default=None, ge=0, le=1)
    sin_rostro_pct: float | None = Field(default=None, ge=0, le=1)
    emociones: dict[str, int] = Field(default_factory=dict)
    linea: list[Punto] = Field(default_factory=list, max_length=240)
    ejercicios: list[EjercicioEmo] = Field(default_factory=list, max_length=25)
    eventos: list[Evento] = Field(default_factory=list, max_length=150)
    apoyo_max: int = Field(default=0, ge=0, le=2)

    @field_validator("emociones")
    @classmethod
    def _emociones(cls, v: dict[str, int]) -> dict[str, int]:
        if len(v) > 12:
            raise ValueError("demasiadas etiquetas")
        return {k[:24]: max(0, min(7200, int(n))) for k, n in v.items()}


class ResumenOut(ResumenIn):
    model_config = ConfigDict(extra="ignore")
    creado_en: datetime


class EmocionPct(BaseModel):
    emocion: str
    segundos: int
    pct: float


class Minuto(BaseModel):
    minuto: int
    atencion: float
    muestras: int


class PorHabilidad(BaseModel):
    habilidad: str
    sesiones: int
    atencion: float | None
    pistas: int
    distracciones: int


class AgregadoOut(BaseModel):
    sesiones: int
    con_camara: int
    atencion_media: float | None
    emociones: list[EmocionPct]
    por_minuto: list[Minuto]
    por_habilidad: list[PorHabilidad]
    pistas: int
    ejercicios_con_pista: int
    sesiones_apoyo_explicito: int


class SesionLista(BaseModel):
    sesion_id: str
    creado_en: datetime
    habilidad: str
    duracion_s: int
    atencion_media: float | None
    apoyo_max: int
