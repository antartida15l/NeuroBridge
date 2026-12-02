from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

Emocion = Literal["neutral", "feliz", "triste", "enojo", "miedo", "sorpresa", "asco", "desprecio"]


class _Estricto(BaseModel):
    model_config = ConfigDict(extra="forbid")


class SesionIn(BaseModel):
    nino_id: UUID
    habilidad: str = Field(pattern=r"^[a-z_]{3,40}$")


class SesionOut(BaseModel):
    id: str
    nino_id: str
    inicio: datetime
    fin: datetime | None
    ajustes: dict
    kpi: dict
    nota: float | None


class EjercicioPublico(BaseModel):
    id: str
    nivel: int
    tipo: str
    enunciado: str
    opciones: list[str]
    medio: dict | None = None


class RespuestaIn(BaseModel):
    ejercicio_id: UUID
    # Opciones elegidas en cada intento, en orden. La corrección la hace el servidor.
    elecciones: list[int] = Field(min_length=1, max_length=3)
    ms: int = Field(ge=0, le=600_000)

    @field_validator("elecciones")
    @classmethod
    def _indices_validos(cls, v: list[int]) -> list[int]:
        if any(e < 0 or e > 5 for e in v):
            raise ValueError("índice de opción fuera de rango")
        return v


# ---- Detalle: solo etiquetas y números, nunca imágenes ----
class PausaIn(_Estricto):
    inicio_s: int = Field(ge=0, le=14_400)
    duracion_s: int = Field(ge=0, le=3_600)
    motivo: Literal["programada", "solicitada", "sugerida"] = "programada"


class LecturaIn(_Estricto):
    t: int = Field(ge=0, le=14_400)           # segundos desde el inicio de la sesión
    rostro: bool = True
    atencion: float | None = Field(default=None, ge=0, le=1)
    emocion: Emocion | None = None

    @model_validator(mode="after")
    def _coherencia(self):
        if self.rostro and self.atencion is None:
            raise ValueError("con rostro detectado se requiere 'atencion'")
        if not self.rostro and (self.atencion is not None or self.emocion is not None):
            raise ValueError("sin rostro no puede haber atención ni emoción")
        return self


class IntervencionIn(_Estricto):
    t: int = Field(ge=0, le=14_400)
    tipo: Literal["aviso_suave", "pausa"]
    motivo: Literal["atencion_baja", "malestar", "ausente"]


class DetalleIn(_Estricto):
    pausas: list[PausaIn] = Field(default_factory=list, max_length=50)
    lecturas: list[LecturaIn] = Field(default_factory=list, max_length=1_500)
    intervenciones: list[IntervencionIn] = Field(default_factory=list, max_length=100)


Estilo = Literal["visual", "auditivo", "lectoescritura", "movimiento", "mixto"]
Adaptacion = Literal["visual", "voz", "pausa", "pista", "escena_simple", "baja_nivel", "sube_nivel"]
Mundo = Literal["oceano", "granja", "frutas", "espacio", "dinos", "vehiculos", "selva", "heroes", "deportes", "clasico", "casa"]


class AprendizajeIn(_Estricto):
    """Cómo se adaptó la sesión. Solo etiquetas y números."""
    estilo: Estilo = "mixto"
    adaptaciones: list[Adaptacion] = Field(default_factory=list, max_length=30)
    toques_conteo: int = Field(default=0, ge=0, le=2_000)   # patitos/objetos que tocó para contar
    escenas: int = Field(default=0, ge=0, le=100)           # preguntas que vio con escena o imagen
    mundo: Mundo | None = None                               # mundo de imágenes que eligió
    premios: list["PremioIn"] = Field(default_factory=list, max_length=40)   # cartas para su álbum


class PremioIn(_Estricto):
    carta: str = Field(pattern=r"^[a-z]+/[a-z0-9]+$", max_length=40)
    rareza: Literal["normal", "dorada", "brillante"] = "normal"


class AjustarNivelIn(_Estricto):
    """Ajuste de dificultad en plena sesión (lo decide el navegador con reglas simples)."""
    direccion: Literal["bajar", "subir"]
    motivo: Literal["fallos", "frustracion", "muy_bien"]
    nivel_actual: int = Field(ge=1, le=3)
    cantidad: int = Field(ge=1, le=15)
    excluir: list[UUID] = Field(default_factory=list, max_length=60)
    aciertos: int = Field(default=0, ge=0, le=100)   # al primer intento
    respondidas: int = Field(default=0, ge=0, le=100)


class AjustarNivelOut(BaseModel):
    cambiado: bool
    nivel: int
    ejercicios: list["EjercicioPublico"]
    mensaje: str


class CierreIn(BaseModel):
    respuestas: list[RespuestaIn] = Field(max_length=100)
    detalle: DetalleIn = Field(default_factory=DetalleIn)
    # Premio por mantener la concentración. Es aparte de la nota: la atención nunca califica.
    puntos_concentracion: int = Field(default=0, ge=0, le=200)
    aprendizaje: AprendizajeIn | None = None

class CierreOut(BaseModel):
    nota: float | None
    kpi: dict


class ObservacionOut(BaseModel):
    nivel: Literal["info", "atencion"]
    texto: str


class VerificarIn(BaseModel):
    eleccion: int = Field(ge=0, le=5)


class VerificarOut(BaseModel):
    correcta: bool
