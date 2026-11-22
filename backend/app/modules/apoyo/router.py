"""Fase D: pistas graduadas (como en los tutores inteligentes).

Nivel 1: una estrategia para pensar (no da la respuesta).
Nivel 2: además quita una opción incorrecta (solo si quedan al menos 2 opciones).
El nivel 3 (un ejemplo resuelto PARECIDO, nunca el mismo) se arma en el navegador.
"""
import hashlib
import re
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db import get_db
from app.modules.zona import padre

router = APIRouter(prefix="/apoyo", tags=["apoyo"])


class PistaIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    nivel: Literal[1, 2]


class PistaOut(BaseModel):
    nivel: int
    texto: str
    descartar: list[int]


_OP = re.compile(r"(\d+)\s*([+\-−])\s*(\d+)")


def estrategia(habilidad: str, enunciado: str) -> str:
    m = _OP.search(enunciado or "")
    if habilidad.endswith("suma") and m:
        return f"Empieza en {m.group(1)} y cuenta {m.group(3)} más hacia adelante. Puedes usar tus dedos."
    if habilidad.endswith("resta") and m:
        return f"Empieza en {m.group(1)} y cuenta {m.group(3)} hacia atrás. Lo que queda es la respuesta."
    if "silaba" in habilidad:
        return "Di la palabra despacio, separando cada golpe de voz, y aplaude en cada uno."
    if "lectura" in habilidad or "comprension" in habilidad:
        return "Vuelve a leer la frase con calma y busca la palabra más importante."
    return "Lee la pregunta otra vez, despacio. Piensa qué te pide antes de elegir."


@router.post("/sesiones/{sesion_id}/ejercicios/{ejercicio_id}/pista", response_model=PistaOut)
def pista(sesion_id: UUID, ejercicio_id: UUID, datos: PistaIn, u: dict = Depends(padre), db: Session = Depends(get_db)):
    abierta = db.execute(
        text("""SELECT 1 FROM sesiones s JOIN ninos n ON n.id = s.nino_id
                WHERE s.id = CAST(:s AS uuid) AND n.padre_id = CAST(:p AS uuid) AND s.fin IS NULL"""),
        {"s": str(sesion_id), "p": u["id"]},
    ).first()
    ej = db.execute(
        text("SELECT habilidad, contenido FROM ejercicios WHERE id = CAST(:e AS uuid)"), {"e": str(ejercicio_id)}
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
    texto = estrategia(ej["habilidad"] or "", c.get("enunciado", ""))
    if datos.nivel == 2:
        texto = ("Quité una respuesta que no es. " if descartar else "") + texto
    return {"nivel": datos.nivel, "texto": texto, "descartar": descartar}
