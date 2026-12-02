from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

Estilo = Literal["visual", "auditivo", "lectoescritura", "movimiento", "mixto"]


class NotaIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tipo: Literal["conclusion", "recomendacion", "observacion"] = "conclusion"
    estilo_sugerido: Estilo | None = None
    texto: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=1500)]


class NotaOut(BaseModel):
    id: str
    autor_rol: Literal["padre", "especialista"]
    autor: str | None
    tipo: str
    estilo_sugerido: str | None
    texto: str
    creado_en: datetime


class SesionAprendizaje(BaseModel):
    id: str
    fecha: datetime
    habilidad: str
    estilo: str
    objetivo: int
    respondidas: int
    correctas: int
    precision: float | None
    duracion_s: int
    atencion: float | None
    emocion_principal: str | None
    malestar_pct: float | None
    adaptaciones: list[str]
    toques_conteo: int
    pistas: int
    frustracion: int
    cansancio: int
    distracciones: int = 0
    pausas: int = 0
    franja: Literal["manana", "tarde", "noche"] | None = None
    mundo: str | None = None


class Grupo(BaseModel):
    model_config = ConfigDict(extra="allow")
    sesiones: int
    respondidas: int
    correctas: int
    precision: float | None
    atencion: float | None
    malestar: float | None
    tendencia: Literal["sube", "baja", "estable"] | None


class Conclusion(BaseModel):
    tipo: Literal["fortaleza", "atencion", "cuidado", "sugerencia", "info"]
    texto: str


class Resumen(BaseModel):
    sesiones: int
    respondidas: int
    correctas: int
    precision: float | None
    minutos: int
    atencion: float | None
    distracciones: int = 0
    pausas: int = 0


class HistorialOut(BaseModel):
    dias: int
    resumen: Resumen
    sesiones: list[SesionAprendizaje]
    por_habilidad: list[Grupo]
    por_estilo: list[Grupo]
    por_franja: list[Grupo] = []
    emociones: list[dict]
    por_minuto: list[dict]
    conclusiones: list[Conclusion]
    notas: list[NotaOut]
    cambios_nivel: list["CambioNivel"] = []
    momento_oro: "MomentoOro | None" = None
    ficha: dict | None = None
    puede_escribir: bool = True
    proxima: "Proxima | None" = None


class Recomendacion(BaseModel):
    estilo: Estilo
    explorando: bool
    motivo: str


class Proxima(BaseModel):
    estilo: Estilo
    estilo_origen: Literal["familia", "automatico"]
    recomendacion: Recomendacion
    preguntas: int
    motivo: str


class MomentoOro(BaseModel):
    franja: Literal["manana", "tarde", "noche"] | None
    minutos: int | None
    confianza: Literal["baja", "media", "alta"]
    sesiones: int
    texto: str


class CambioNivel(BaseModel):
    id: int
    habilidad: str
    de_nivel: int
    a_nivel: int
    momento: Literal["sesion", "cierre"]
    texto: str
    creado_en: datetime


class CompaneroIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    animal: Literal["perrito", "gatito", "conejo", "panda", "buho", "pinguino", "zorro", "tortuga"]
    # Nombre que el niño le pone a su mascota: solo letras, espacios y guiones
    nombre: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20,
                                             pattern=r"^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$")]


class CompaneroOut(BaseModel):
    animal: str | None
    nombre: str | None
    xp: int
    etapa: int
    etapa_nombre: str
    siguiente_xp: int | None
    progreso: float
    permitido: bool = True


HistorialOut.model_rebuild()
