"""Plan de trabajo del especialista, que el sistema aplica solo al abrir cada sesión.

El especialista (con acceso vigente que le dio la familia) fija para una actividad: estilo, nivel
máximo, preguntas por sesión, sesiones por semana y una indicación para la familia. Al empezar una
sesión de esa actividad, `aplicar()` ajusta lo congelado. La familia ve el plan y lo puede quitar.
La indicación se guarda cifrada (AES-GCM, atada al niño). Todo queda en la auditoría de la familia.
"""
from datetime import date, timedelta
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.crypto import cifrar, descifrar_o_aviso
from app.core.rate_limit import limiter
from app.db import get_db
from app.deps import requiere_rol
from app.modules.aprendizaje.service import es_de_familia
from app.modules.emociones.especialista import _acceso
from app.modules.zona import padre_con_zona

router_especialista = APIRouter(prefix="/especialista/planes", tags=["especialista"])
router_familia = APIRouter(prefix="/planes", tags=["planes"])
solo_especialista = requiere_rol("especialista")
solo_padre = requiere_rol("padre")
_404 = HTTPException(status.HTTP_404_NOT_FOUND, "No encontrado")

Habilidad = Literal["matematica_suma", "matematica_resta", "lectura_silabas", "lectura_comprension"]
Estilo = Literal["visual", "auditivo", "lectoescritura", "movimiento", "mixto"]
NOMBRE = {"matematica_suma": "Sumas", "matematica_resta": "Restas", "lectura_silabas": "Sílabas", "lectura_comprension": "Lectura"}


class PlanIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    habilidad: Habilidad
    estilo: Estilo | None = None
    nivel_max: int | None = Field(default=None, ge=1, le=3)
    preguntas: int | None = Field(default=None, ge=4, le=20)
    sesiones_semana: int | None = Field(default=None, ge=1, le=14)
    indicacion: Annotated[str, StringConstraints(strip_whitespace=True, max_length=600)] = ""
    dias: int = Field(default=14, ge=1, le=90)


class PlanOut(BaseModel):
    id: str
    habilidad: str
    estilo: str | None
    nivel_max: int | None
    preguntas: int | None
    sesiones_semana: int | None
    indicacion: str
    desde: date
    hasta: date
    especialista: str | None
    resumen: str
    sesiones_esta_semana: int


_SEL = """p.id::text AS id, p.nino_id::text AS nino_id, p.habilidad, p.estilo, p.nivel_max, p.preguntas,
          p.sesiones_semana, p.indicacion, p.desde, p.hasta, u.email::text AS especialista"""


def resumen(p: dict) -> str:
    partes = [NOMBRE.get(p["habilidad"], p["habilidad"])]
    if p["estilo"]:
        partes.append(f"estilo {p['estilo']}")
    if p["nivel_max"]:
        partes.append(f"hasta nivel {p['nivel_max']}")
    if p["preguntas"]:
        partes.append(f"{p['preguntas']} preguntas por sesión")
    if p["sesiones_semana"]:
        partes.append(f"{p['sesiones_semana']} sesiones por semana")
    return ", ".join(partes)


def vigentes(db: Session, nino_id: str) -> list[dict]:
    filas = db.execute(
        text(f"""SELECT {_SEL} FROM planes_trabajo p JOIN usuarios u ON u.id = p.especialista_id
                 WHERE p.nino_id = CAST(:n AS uuid) AND p.terminado_en IS NULL
                   AND current_date BETWEEN p.desde AND p.hasta
                 ORDER BY p.creado_en DESC"""),
        {"n": nino_id},
    ).mappings().all()
    semana = db.execute(
        text("""SELECT count(*) FROM sesiones WHERE nino_id = CAST(:n AS uuid) AND fin IS NOT NULL
                AND inicio >= date_trunc('week', now())"""),
        {"n": nino_id},
    ).scalar_one()
    return [{**dict(f), "indicacion": descifrar_o_aviso(f["indicacion"], nino_id) if f["indicacion"] else "",
             "resumen": resumen(dict(f)), "sesiones_esta_semana": semana} for f in filas]


def aplicar(db: Session, nino_id: str, habilidad: str, ajustes: dict, nivel_dominio: int) -> dict:
    """Lo llama sesiones al congelar los ajustes. Devuelve los ajustes con el plan aplicado."""
    plan = next((p for p in vigentes(db, nino_id) if p["habilidad"] == habilidad), None)
    if plan is None:
        return ajustes
    a = dict(ajustes)
    if plan["estilo"]:
        a["estilo"], a["estilo_origen"] = plan["estilo"], "especialista"
    if plan["preguntas"]:
        a["ejercicios_objetivo"] = plan["preguntas"]
    if plan["nivel_max"] and nivel_dominio > plan["nivel_max"]:
        a["nivel_max"] = plan["nivel_max"]
    a["plan_id"] = plan["id"]
    return a


# ---------- Especialista ----------
@router_especialista.get("/ninos/{nino_id}", response_model=list[PlanOut])
def ver(nino_id: UUID, u: dict = Depends(solo_especialista), db: Session = Depends(get_db)):
    _acceso(db, u, str(nino_id), "planes")
    return vigentes(db, str(nino_id))


@router_especialista.post("/ninos/{nino_id}", response_model=PlanOut, status_code=201)
@limiter.limit("20/minute")
def crear(request: Request, nino_id: UUID, datos: PlanIn, u: dict = Depends(solo_especialista), db: Session = Depends(get_db)):
    nid = str(nino_id)
    _acceso(db, u, nid, "crear_plan")
    # Un plan por actividad: el nuevo reemplaza al anterior de esa actividad
    db.execute(
        text("""UPDATE planes_trabajo SET terminado_en = now(), terminado_por = 'especialista'
                WHERE nino_id = CAST(:n AS uuid) AND habilidad = :h AND terminado_en IS NULL"""),
        {"n": nid, "h": datos.habilidad},
    )
    hoy = date.today()
    db.execute(
        text("""INSERT INTO planes_trabajo (nino_id, especialista_id, habilidad, estilo, nivel_max, preguntas,
                                            sesiones_semana, indicacion, desde, hasta)
                VALUES (CAST(:n AS uuid), CAST(:e AS uuid), :h, :es, :nm, :pr, :ss, :ind, :d, :ha)"""),
        {"n": nid, "e": u["id"], "h": datos.habilidad, "es": datos.estilo, "nm": datos.nivel_max, "pr": datos.preguntas,
         "ss": datos.sesiones_semana, "ind": cifrar(datos.indicacion, nid) if datos.indicacion else "",
         "d": hoy, "ha": hoy + timedelta(days=datos.dias - 1)},
    )
    db.commit()
    return next(p for p in vigentes(db, nid) if p["habilidad"] == datos.habilidad)


@router_especialista.delete("/ninos/{nino_id}/{plan_id}", status_code=204)
def terminar_esp(nino_id: UUID, plan_id: UUID, u: dict = Depends(solo_especialista), db: Session = Depends(get_db)):
    _acceso(db, u, str(nino_id), "terminar_plan")
    r = db.execute(
        text("""UPDATE planes_trabajo SET terminado_en = now(), terminado_por = 'especialista'
                WHERE id = CAST(:p AS uuid) AND nino_id = CAST(:n AS uuid) AND especialista_id = CAST(:e AS uuid)
                  AND terminado_en IS NULL"""),
        {"p": str(plan_id), "n": str(nino_id), "e": u["id"]},
    )
    db.commit()
    if r.rowcount == 0:
        raise _404
    return Response(status_code=204)


# ---------- Familia ----------
@router_familia.get("/ninos/{nino_id}", response_model=list[PlanOut])
def ver_familia(nino_id: UUID, u: dict = Depends(solo_padre), db: Session = Depends(get_db)):
    if not es_de_familia(db, u["id"], str(nino_id)):
        raise _404
    return vigentes(db, str(nino_id))


@router_familia.delete("/ninos/{nino_id}/{plan_id}", status_code=204)
def quitar(nino_id: UUID, plan_id: UUID, u: dict = Depends(padre_con_zona), db: Session = Depends(get_db)):
    if not es_de_familia(db, u["id"], str(nino_id)):
        raise _404
    r = db.execute(
        text("""UPDATE planes_trabajo SET terminado_en = now(), terminado_por = 'familia'
                WHERE id = CAST(:p AS uuid) AND nino_id = CAST(:n AS uuid) AND terminado_en IS NULL"""),
        {"p": str(plan_id), "n": str(nino_id)},
    )
    db.commit()
    if r.rowcount == 0:
        raise _404
    return Response(status_code=204)
