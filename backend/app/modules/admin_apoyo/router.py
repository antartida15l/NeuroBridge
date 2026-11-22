"""Administración del apoyo: pistas escritas a mano por ejercicio y estadísticas SIEMPRE agregadas.
Nada aquí identifica a un niño ni a una familia (solo ejercicios, conteos y promedios)."""
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import requiere_rol
from app.modules.apoyo.router import estrategia
from app.modules.gestion.service import auditar

router = APIRouter(prefix="/admin/apoyo", tags=["admin"])
solo_admin = requiere_rol("admin")


class PistaEjercicioIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    pista1: str = Field(min_length=3, max_length=300)
    pista2: str | None = Field(default=None, max_length=300)


class PistaEjercicioOut(BaseModel):
    id: str
    codigo: str
    habilidad: str
    nivel: int
    activo: bool
    enunciado: str
    pista1: str | None
    pista2: str | None
    general: str
    usos: int


@router.get("/pistas", response_model=list[PistaEjercicioOut])
def pistas(habilidad: str | None = None, nivel: int | None = Query(None, ge=1, le=5),
           estado: Literal["todas", "escritas", "generales"] = "todas",
           u: dict = Depends(solo_admin), db: Session = Depends(get_db)):
    filas = db.execute(
        text("""SELECT e.id::text AS id, e.codigo, e.habilidad, e.nivel, COALESCE(e.activo, false) AS activo,
                       COALESCE(e.contenido->>'enunciado', '') AS enunciado, p.pista1, p.pista2,
                       e.contenido->'pistas'->>0 AS banco1,
                       (SELECT count(*) FROM pistas_usadas pu WHERE pu.ejercicio_id = e.id) AS usos
                FROM ejercicios e LEFT JOIN pistas_ejercicio p ON p.ejercicio_id = e.id
                WHERE (CAST(:h AS text) IS NULL OR e.habilidad = :h)
                  AND (CAST(:n AS int) IS NULL OR e.nivel = :n)
                  AND (:est = 'todas' OR (:est = 'escritas') = (p.pista1 IS NOT NULL))
                ORDER BY usos DESC, e.habilidad, e.nivel, e.codigo
                LIMIT 300"""),
        {"h": habilidad, "n": nivel, "est": estado},
    ).mappings().all()
    # «general» = lo que recibe el niño si el equipo no escribe nada (la del banco o la de la actividad)
    return [{**{k: v for k, v in f.items() if k != "banco1"}, "general": f["banco1"] or estrategia(f["habilidad"] or "", f["enunciado"])} for f in filas]


@router.put("/pistas/{ejercicio_id}", status_code=status.HTTP_204_NO_CONTENT)
def guardar(ejercicio_id: UUID, datos: PistaEjercicioIn, u: dict = Depends(solo_admin), db: Session = Depends(get_db)):
    codigo = db.execute(text("SELECT codigo FROM ejercicios WHERE id = CAST(:e AS uuid)"), {"e": str(ejercicio_id)}).scalar()
    if codigo is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No encontrado")
    db.execute(
        text("""INSERT INTO pistas_ejercicio (ejercicio_id, pista1, pista2, actualizado_por)
                VALUES (CAST(:e AS uuid), :p1, :p2, CAST(:a AS uuid))
                ON CONFLICT (ejercicio_id) DO UPDATE SET pista1 = EXCLUDED.pista1, pista2 = EXCLUDED.pista2,
                    actualizado_por = EXCLUDED.actualizado_por, actualizado_en = now()"""),
        {"e": str(ejercicio_id), "p1": datos.pista1.strip(), "p2": (datos.pista2 or "").strip() or None, "a": u["id"]},
    )
    auditar(db, u, "editar_pista", codigo)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/pistas/{ejercicio_id}", status_code=status.HTTP_204_NO_CONTENT)
def quitar(ejercicio_id: UUID, u: dict = Depends(solo_admin), db: Session = Depends(get_db)):
    codigo = db.execute(
        text("DELETE FROM pistas_ejercicio p USING ejercicios e WHERE p.ejercicio_id = CAST(:e AS uuid) AND e.id = p.ejercicio_id RETURNING e.codigo"),
        {"e": str(ejercicio_id)},
    ).scalar()
    if codigo is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No encontrado")
    auditar(db, u, "quitar_pista", codigo)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


class Conteo(BaseModel):
    clave: str
    total: int


class EjercicioConPistas(BaseModel):
    codigo: str
    habilidad: str
    nivel: int
    pistas: int
    escrita: bool


class EstadisticasApoyo(BaseModel):
    pistas_30d: int
    sesiones_con_pistas_30d: int
    sesiones_con_emociones_30d: int
    atencion_media_30d: float | None
    por_nivel_pista: list[Conteo]
    nivel_apoyo: list[Conteo]
    por_habilidad: list[Conteo]
    ejercicios_mas_pistas: list[EjercicioConPistas]
    pistas_escritas: int
    ejercicios_total: int


@router.get("/estadisticas", response_model=EstadisticasApoyo)
def estadisticas(u: dict = Depends(solo_admin), db: Session = Depends(get_db)):
    t = db.execute(text("""
        SELECT (SELECT count(*) FROM pistas_usadas WHERE creado_en > now() - interval '30 days') AS pistas_30d,
               (SELECT count(DISTINCT sesion_id) FROM pistas_usadas WHERE creado_en > now() - interval '30 days') AS sesiones_con_pistas_30d,
               (SELECT count(*) FROM emociones_sesion WHERE creado_en > now() - interval '30 days') AS sesiones_con_emociones_30d,
               (SELECT round(avg((resumen->>'atencion_media')::numeric), 3) FROM emociones_sesion
                 WHERE creado_en > now() - interval '30 days' AND resumen->>'atencion_media' IS NOT NULL) AS atencion_media_30d,
               (SELECT count(*) FROM pistas_ejercicio) AS pistas_escritas,
               (SELECT count(*) FROM ejercicios) AS ejercicios_total
    """)).mappings().one()
    por_nivel = db.execute(text("""SELECT nivel::text AS clave, count(*) AS total FROM pistas_usadas
                                   WHERE creado_en > now() - interval '30 days' GROUP BY nivel ORDER BY nivel""")).mappings().all()
    apoyo = db.execute(text("""SELECT COALESCE(resumen->>'apoyo_max', '0') AS clave, count(*) AS total FROM emociones_sesion
                               WHERE creado_en > now() - interval '30 days' GROUP BY 1 ORDER BY 1""")).mappings().all()
    hab = db.execute(text("""SELECT e.habilidad AS clave, count(*) AS total FROM pistas_usadas pu JOIN ejercicios e ON e.id = pu.ejercicio_id
                             WHERE pu.creado_en > now() - interval '30 days' GROUP BY e.habilidad ORDER BY total DESC""")).mappings().all()
    top = db.execute(text("""SELECT e.codigo, e.habilidad, e.nivel, count(*) AS pistas, bool_or(p.ejercicio_id IS NOT NULL) AS escrita
                             FROM pistas_usadas pu JOIN ejercicios e ON e.id = pu.ejercicio_id
                             LEFT JOIN pistas_ejercicio p ON p.ejercicio_id = e.id
                             WHERE pu.creado_en > now() - interval '30 days'
                             GROUP BY e.id, e.codigo, e.habilidad, e.nivel HAVING count(*) >= 3
                             ORDER BY pistas DESC LIMIT 10""")).mappings().all()
    return {**dict(t), "por_nivel_pista": [dict(x) for x in por_nivel], "nivel_apoyo": [dict(x) for x in apoyo],
            "por_habilidad": [dict(x) for x in hab], "ejercicios_mas_pistas": [dict(x) for x in top]}
