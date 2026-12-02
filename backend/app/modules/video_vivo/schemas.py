from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class SolicitarIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    nino_id: UUID


class SdpIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    sdp: str = Field(min_length=10, max_length=20000)


class SolicitudOut(BaseModel):
    id: str
    ice_servers: list[dict]


class PendienteOut(BaseModel):
    id: str | None
    ice_servers: list[dict]


class EstadoOut(BaseModel):
    id: str
    estado: Literal["solicitado", "ofrecido", "conectado", "terminado"]
    oferta: str | None
    respuesta: str | None


class HistorialOut(BaseModel):
    id: str
    nino_nombre: str
    creado_en: datetime
    conectado: bool
    duracion_s: int | None
    especialista_email: str | None = None  # None = miró la familia
