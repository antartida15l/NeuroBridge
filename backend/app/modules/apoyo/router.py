"""Fase D: pistas graduadas (como en los tutores inteligentes).

Nivel 1: una estrategia para pensar (no da la respuesta).
Nivel 2: además quita una opción incorrecta (solo si quedan al menos 2 opciones).
El nivel 3 (un ejemplo resuelto PARECIDO, nunca el mismo) se arma en el navegador.
"""
import hashlib
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db import get_db
from app.modules.apoyo.pistas_auto import pistas_para
from app.modules.zona import padre

router = APIRouter(prefix="/apoyo", tags=["apoyo"])


class PistaIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    nivel: Literal[1, 2]


class PistaOut(BaseModel):
    nivel: int
    texto: str
    descartar: list[int]


def estrategia(habilidad: str, enunciado: str) -> str:
    """Pista 1 calculada para ESTE ejercicio a partir de su enunciado (la usa también el panel de admin)."""
    return pistas_para(habilidad, enunciado)[0]


@router.post("/sesiones/{sesion_id}/ejercicios/{ejercicio_id}/pista", response_model=PistaOut)
def pista(sesion_id: UUID, ejercicio_id: UUID, datos: PistaIn, u: dict = Depends(padre), db: Session = Depends(get_db)):
    abierta = db.execute(
        text("""SELECT 1 FROM sesiones s JOIN ninos n ON n.id = s.nino_id
                WHERE s.id = CAST(:s AS uuid) AND n.padre_id = CAST(:p AS uuid) AND s.fin IS NULL"""),
        {"s": str(sesion_id), "p": u["id"]},
    ).first()
    ej = db.execute(
        text("""SELECT e.habilidad, e.contenido, p.pista1, p.pista2
                FROM ejercicios e LEFT JOIN pistas_ejercicio p ON p.ejercicio_id = e.id
                WHERE e.id = CAST(:e AS uuid)"""),
        {"e": str(ejercicio_id)},
    ).mappings().first()
    if abierta is None or ej is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No encontrado")
    c = ej["contenido"] or {}
    opciones = c.get("opciones") or []
    descartar: list[int] = []
    if datos.nivel == 2 and isinstance(c.get("correcta"), int):
        malas = [i for i in range(len(opciones)) if i != c["correcta"]]
        if len(opciones) >= 3 and malas:
            # Siempre la misma para este ejercicio en esta sesión (pedirla de nuevo no quita otra)
            k = int(hashlib.sha256(f"{sesion_id}{ejercicio_id}".encode()).hexdigest(), 16)
            descartar = [malas[k % len(malas)]]
    db.execute(
        text("INSERT INTO pistas_usadas (sesion_id, ejercicio_id, nivel) VALUES (CAST(:s AS uuid), CAST(:e AS uuid), :n)"),
        {"s": str(sesion_id), "e": str(ejercicio_id), "n": datos.nivel},
    )
    db.commit()
    # Prioridad: 1) pista escrita por el equipo en el panel  2) pista del banco (contenido.pistas)
    #            3) pista calculada para ESTE ejercicio (sirve para los ejercicios ya cargados sin pistas)
    banco = [p for p in (c.get("pistas") or []) if isinstance(p, str) and p.strip()]
    auto1, auto2 = pistas_para(ej["habilidad"] or "", c.get("enunciado", ""))
    texto = ej["pista1"] or (banco[0] if banco else None) or auto1
    if datos.nivel == 2:
        segunda = ej["pista2"] or (banco[1] if len(banco) > 1 and not ej["pista1"] else None) or (auto2 if not ej["pista1"] else texto)
        texto = ("Quité una respuesta que no es. " if descartar else "") + segunda
    return {"nivel": datos.nivel, "texto": texto, "descartar": descartar}
