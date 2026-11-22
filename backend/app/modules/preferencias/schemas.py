from typing import Literal

from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

Motivo = Literal["atencion_baja", "ausente", "malestar", "concentracion"]


class AjusteNino(BaseModel):
    """Ajustes de un niño. «perfil» cambia cómo se interpreta su cámara:
    estandar · tdah (más tolerancia al movimiento) · tea (la mirada y la expresión no deciden avisos)."""
    model_config = ConfigDict(extra="forbid")
    perfil: Literal["estandar", "tdah", "tea"] = "estandar"
    leer_en_voz: bool = False   # «Aún no lee»: se le lee todo en voz alta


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
    # En algunos niños (por ejemplo, con autismo) la expresión de la cara no refleja cómo se sienten:
    # si está apagado, la expresión se registra pero NO decide avisos ni juegos.
    usar_expresion: bool = True
    # Qué avisos le llegan al adulto (con sonido o notificación en «En vivo»)
    avisar_padre: list[Motivo] = Field(default_factory=lambda: ["atencion_baja", "ausente", "malestar", "concentracion"])
    # Ajustes por niño (clave = id del niño). No guarda nombres ni la condición declarada.
    ninos: dict[str, AjusteNino] = Field(default_factory=dict)

    @field_validator("ninos")
    @classmethod
    def _ids_validos(cls, v: dict[str, AjusteNino]) -> dict[str, AjusteNino]:
        if len(v) > 20:
            raise ValueError("demasiados perfiles")
        for k in v:
            UUID(k)  # solo ids de niño
        return v

    @field_validator("avisar_padre")
    @classmethod
    def _sin_repetidos(cls, v: list[str]) -> list[str]:
        return list(dict.fromkeys(v))
