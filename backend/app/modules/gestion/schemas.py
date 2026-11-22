from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

RolEditable = Literal["padre", "especialista"]


class _Estricto(BaseModel):
    model_config = ConfigDict(extra="forbid")


class CuentaOut(BaseModel):
    id: str
    email: str
    rol: Literal["padre", "especialista", "admin"]
    creado_en: datetime | None
    email_verificado: bool
    con_google: bool
    con_password: bool
    ninos: int


class CuentaNuevaIn(_Estricto):
    email: str = Field(min_length=5, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    rol: RolEditable


class CuentaCambioIn(_Estricto):
    rol: RolEditable | None = None
    email_verificado: bool | None = None


class Totales(BaseModel):
    familias: int
    especialistas: int
    ninos: int
    sesiones: int
    sesiones_30d: int
    familias_activas_30d: int
    nota_media_30d: float | None
    minutos_30d: int


class Semana(BaseModel):
    semana: str
    sesiones: int
    familias: int


class Habilidad(BaseModel):
    habilidad: str
    sesiones: int
    nota_media: float | None


class Nivel(BaseModel):
    habilidad: str
    nivel: int
    respuestas: int
    aciertos: float


class EjercicioDificil(BaseModel):
    codigo: str
    habilidad: str
    nivel: int
    respuestas: int
    aciertos: float
    intentos: float


class Permiso(BaseModel):
    tipo: str
    si: int
    decididos: int


class AvisoCuenta(BaseModel):
    motivo: str
    total: int


class EstadisticasOut(BaseModel):
    totales: Totales
    semanas: list[Semana]
    habilidades: list[Habilidad]
    niveles: list[Nivel]
    dificiles: list[EjercicioDificil]
    permisos: list[Permiso]
    avisos_30d: list[AvisoCuenta]
