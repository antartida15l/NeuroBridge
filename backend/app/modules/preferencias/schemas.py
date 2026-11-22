from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

Motivo = Literal["atencion_baja", "ausente", "malestar", "concentracion"]


class Preferencias(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # Qué tan seguido le habla al niño cuando se distrae
    sensibilidad: Literal["tranquila", "equilibrada", "atenta"] = "equilibrada"
    # Qué hace el sistema con el niño
    voz_distraccion: bool = True
    voz_ausente: bool = True
    juego_malestar: bool = True
    pausas_sugeridas: bool = True
    apoyo_automatico: bool = True
    # Qué avisos le llegan al adulto (con sonido o notificación en «En vivo»)
    avisar_padre: list[Motivo] = Field(default_factory=lambda: ["atencion_baja", "ausente", "malestar", "concentracion"])

    @field_validator("avisar_padre")
    @classmethod
    def _sin_repetidos(cls, v: list[str]) -> list[str]:
        return list(dict.fromkeys(v))
