from pydantic import BaseModel


class HabilidadOut(BaseModel):
    nivel: int
    dominio: float
    racha: int
    muestras: int
    progreso: float = 0.0


class DominioOut(BaseModel):
    nino_id: str
    habilidades: dict[str, HabilidadOut]