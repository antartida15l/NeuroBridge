from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class _Estricto(BaseModel):
    model_config = ConfigDict(extra="forbid")


class MensajeIn(_Estricto):
    rol: Literal["yo", "guia"]
    texto: str = Field(min_length=1, max_length=3000)


class ImagenIn(_Estricto):
    tipo: Literal["image/jpeg", "image/png", "image/webp"]
    datos: str = Field(min_length=10, max_length=5_600_000)   # base64, hasta ~4 MB


class PreguntaIn(_Estricto):
    pregunta: str = Field(min_length=2, max_length=500)
    nino_id: UUID | None = None
    historial: list[MensajeIn] = Field(default_factory=list, max_length=20)
    imagen: ImagenIn | None = None


class RespuestaOut(BaseModel):
    respuesta: str
    origen: Literal["guia", "datos", "ia", "emergencia"]  # datos = respuesta escrita con sus datos reales
    restantes: int
    sugerencias: list[str] = []


class EstadoOut(BaseModel):
    restantes: int
    limite: int
    ia_disponible: bool        # hay IA configurada en el servidor
    ia_activada: bool          # y el adulto dio su permiso
    imagenes: bool             # se pueden enviar fotos
    sugerencias: list[str]
