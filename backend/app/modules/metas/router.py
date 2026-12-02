"""Metas con recompensa real que pone la familia.

«Si completas 5 sesiones esta semana → vamos al parque». La familia las crea y cancela con su PIN;
la pantalla del niño solo lee su meta activa y su avance. El avance se calcula de las sesiones.
Recompensas pensadas como experiencias (parque, jugar juntos), no como castigo si no se cumple.
"""
from datetime import date, timedelta
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.rate_limit import limiter
from app.db import get_db
from app.deps import requiere_rol
from app.modules.aprendizaje.service import es_de_familia
from app.modules.zona import padre_con_zona

router = APIRouter(prefix="/metas", tags=["metas"])
solo_padre = requiere_rol("padre")
_404 = HTTPException(status.HTTP_404_NOT_FOUND, "No encontrado")
MAX_ACTIVAS = 3

Tipo = Literal["sesiones", "aciertos", "minutos"]
NOMBRE = {"sesiones": "sesiones terminadas", "aciertos": "respuestas acertadas", "minutos": "minutos de práctica"}


class MetaIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    nino_id: UUID
    tipo: Tipo
    objetivo: int = Field(ge=1, le=1000)
    recompensa: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]
    dias: int = Field(default=7, ge=1, le=60)

    @model_validator(mode="after")
    def _razonable(self):
        tope = {"sesiones": 30, "aciertos": 500, "minutos": 600}[self.tipo]
        if self.objetivo > tope:
            raise ValueError(f"El objetivo máximo para {NOMBRE[self.tipo]} es {tope}")
        return self


class MetaOut(BaseModel):
    id: str
    nino_id: str
    tipo: Tipo
    texto: str
    objetivo: int
    avance: int
    recompensa: str
    desde: date
    hasta: date
    cumplida: bool
    estado: Literal["activa", "cumplida", "vencida", "cancelada"]


def _avance(db: Session, nino_id: str, tipo: str, desde: date, hasta: date) -> int:
    f = db.execute(
        text("""SELECT count(*) AS sesiones, COALESCE(sum((kpi->>'correctas')::int), 0) AS aciertos,
                       COALESCE(sum((kpi->>'duracion_s')::int), 0) AS segundos
                FROM sesiones WHERE nino_id = CAST(:n AS uuid) AND fin IS NOT NULL
                  AND inicio::date BETWEEN :d AND :h"""),
        {"n": nino_id, "d": desde, "h": hasta},
    ).mappings().one()
    return {"sesiones": int(f["sesiones"]), "aciertos": int(f["aciertos"]), "minutos": int(f["segundos"]) // 60}[tipo]


def _salida(db: Session, f: dict) -> dict:
    avance = _avance(db, f["nino_id"], f["tipo"], f["desde"], f["hasta"])
    cumplida = avance >= f["objetivo"]
    estado = ("cancelada" if f["cancelada_en"] else "cumplida" if cumplida
              else "vencida" if f["hasta"] < date.today() else "activa")
    return {**{k: f[k] for k in ("id", "nino_id", "tipo", "objetivo", "recompensa", "desde", "hasta")},
            "texto": f"{f['objetivo']} {NOMBRE[f['tipo']]}", "avance": min(avance, f["objetivo"]),
            "cumplida": cumplida, "estado": estado}


def _filas(db: Session, nino_id: str, solo_vigentes: bool) -> list[dict]:
    extra = "AND cancelada_en IS NULL AND hasta >= current_date - 1" if solo_vigentes else ""
    return [dict(f) for f in db.execute(
        text(f"""SELECT id::text AS id, nino_id::text AS nino_id, tipo, objetivo, recompensa, desde, hasta, cancelada_en
                 FROM metas WHERE nino_id = CAST(:n AS uuid) {extra} ORDER BY creado_en DESC LIMIT 20"""),
        {"n": nino_id},
    ).mappings().all()]


@router.get("", response_model=list[MetaOut])
def listar(nino_id: UUID, u: dict = Depends(padre_con_zona), db: Session = Depends(get_db)):
    if not es_de_familia(db, u["id"], str(nino_id)):
        raise _404
    return [_salida(db, f) for f in _filas(db, str(nino_id), False)]


@router.post("", response_model=MetaOut, status_code=201)
@limiter.limit("20/minute")
def crear(request: Request, datos: MetaIn, u: dict = Depends(padre_con_zona), db: Session = Depends(get_db)):
    nid = str(datos.nino_id)
    if not es_de_familia(db, u["id"], nid):
        raise _404
    if sum(1 for f in _filas(db, nid, True) if _salida(db, f)["estado"] == "activa") >= MAX_ACTIVAS:
        raise HTTPException(status.HTTP_409_CONFLICT, f"Ya tiene {MAX_ACTIVAS} metas activas. Mejor pocas y claras.")
    hoy = date.today()
    f = db.execute(
        text("""INSERT INTO metas (nino_id, tipo, objetivo, recompensa, desde, hasta)
                VALUES (CAST(:n AS uuid), :t, :o, :r, :d, :h)
                RETURNING id::text AS id, nino_id::text AS nino_id, tipo, objetivo, recompensa, desde, hasta, cancelada_en"""),
        {"n": nid, "t": datos.tipo, "o": datos.objetivo, "r": datos.recompensa, "d": hoy,
         "h": hoy + timedelta(days=datos.dias - 1)},
    ).mappings().one()
    db.commit()
    return _salida(db, dict(f))


@router.delete("/{meta_id}", status_code=204)
def cancelar(meta_id: UUID, u: dict = Depends(padre_con_zona), db: Session = Depends(get_db)):
    r = db.execute(
        text("""UPDATE metas m SET cancelada_en = now() FROM ninos n
                WHERE m.id = CAST(:m AS uuid) AND n.id = m.nino_id AND n.padre_id = CAST(:p AS uuid)
                  AND m.cancelada_en IS NULL"""),
        {"m": str(meta_id), "p": u["id"]},
    )
    db.commit()
    if r.rowcount == 0:
        raise _404
    return Response(status_code=204)


# La pantalla del niño: solo sus metas vigentes (sin PIN, con la cuenta de la familia)
@router.get("/ninos/{nino_id}/vigentes", response_model=list[MetaOut])
def vigentes(nino_id: UUID, u: dict = Depends(solo_padre), db: Session = Depends(get_db)):
    if not es_de_familia(db, u["id"], str(nino_id)):
        raise _404
    return [m for m in (_salida(db, f) for f in _filas(db, str(nino_id), True)) if m["estado"] in ("activa", "cumplida")]
