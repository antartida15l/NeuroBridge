from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class _Estricto(BaseModel):
    model_config = ConfigDict(extra="forbid")


class AccesoChatOut(BaseModel):
    acceso_id: str
    nino_id: str
    nino_nombre: str
    contraparte: str            # correo del especialista (para el padre) o «Familia de X» (para el especialista)
    estado: Literal["vigente", "expirado", "revocado"]
    expira_en: datetime
    sin_leer: int
    citas_por_responder: int
    llamadas_permitidas: bool   # la familia aceptó el permiso «llamadas»


class MensajeIn(_Estricto):
    texto: str = Field(min_length=1, max_length=2000)
    tipo: Literal["mensaje", "recomendacion"] = "mensaje"


class MensajeOut(BaseModel):
    id: int
    autor_rol: Literal["padre", "especialista"]
    tipo: Literal["mensaje", "recomendacion"]
    texto: str
    creado_en: datetime
    leido: bool
    mio: bool


class CitaIn(_Estricto):
    modo: Literal["video", "audio", "externa"]
    inicio: datetime
    duracion_min: int = Field(ge=10, le=120)
    enlace: str | None = Field(default=None, max_length=300, pattern=r"^https://[^\s]+$")
    nota: str | None = Field(default=None, max_length=500)


class CitaOut(BaseModel):
    id: str
    propuesta_por: Literal["padre", "especialista"]
    modo: Literal["video", "audio", "externa"]
    inicio: datetime
    duracion_min: int
    nota: str | None
    estado: Literal["propuesta", "confirmada", "cancelada"]
    mia: bool
    puedo_confirmar: bool


class UnirseOut(BaseModel):
    url: str


class PendientesOut(BaseModel):
    mensajes: int
    citas: int
