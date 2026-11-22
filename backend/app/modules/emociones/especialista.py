"""El especialista ve emociones y atención SOLO de los niños que una familia le compartió, mientras el
acceso esté vigente, y según el alcance que eligió la familia:
  - «resumen»:  solo el resumen del período (sin sesiones una por una).
  - «completo»: además, cada sesión minuto a minuto y ejercicio por ejercicio.
Cada consulta queda en el registro de accesos que ve la familia.
"""
import json
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import requiere_rol
from app.modules.emociones import service
from app.modules.emociones.schemas import AgregadoOut, ResumenOut, SesionLista

router = APIRouter(prefix="/especialista/emociones", tags=["especialista"])
solo_especialista = requiere_rol("especialista")


def _acceso(db: Session, esp: dict, nino_id: str, que: str) -> dict:
    a = db.execute(
        text("""SELECT id::text AS id, alcance FROM accesos_especialista
                WHERE nino_id = CAST(:n AS uuid) AND especialista_id = CAST(:e AS uuid)
                  AND revocado_en IS NULL AND expira_en > now()
                ORDER BY creado_en DESC LIMIT 1"""),
        {"n": nino_id, "e": esp["id"]},
    ).mappings().first()
    if a is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No encontrado")
    # Queda registrado para la familia. Si el registro falla, no se bloquea la consulta.
    try:
        with db.begin_nested():
            db.execute(
                text("""INSERT INTO auditoria_accesos (nino_id, acceso_id, especialista_id, especialista_email, actor_id, accion, alcance, detalle)
                        VALUES (CAST(:n AS uuid), CAST(:a AS uuid), CAST(:e AS uuid), :m, CAST(:e AS uuid), 'consultado', :al, CAST(:d AS jsonb))"""),
                {"n": nino_id, "a": a["id"], "e": esp["id"], "m": esp.get("email", ""), "al": a["alcance"], "d": json.dumps({"que": que})},
            )
        db.commit()
    except Exception:  # noqa: BLE001
        db.rollback()
    return dict(a)


def _completo(a: dict) -> None:
    if a["alcance"] != "completo":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "La familia compartió solo el resumen: las sesiones una por una no están incluidas.")


@router.get("/ninos/{nino_id}", response_model=AgregadoOut)
def agregado(nino_id: UUID, dias: int = Query(30, ge=1, le=90), u: dict = Depends(solo_especialista), db: Session = Depends(get_db)):
    _acceso(db, u, str(nino_id), "emociones_resumen")
    return service.agregado_de(db, str(nino_id), dias)


@router.get("/ninos/{nino_id}/sesiones", response_model=list[SesionLista])
def sesiones(nino_id: UUID, dias: int = Query(30, ge=1, le=90), u: dict = Depends(solo_especialista), db: Session = Depends(get_db)):
    _completo(_acceso(db, u, str(nino_id), "emociones_sesiones"))
    return service.lista_sesiones(db, str(nino_id), dias)


@router.get("/sesiones/{sesion_id}", response_model=ResumenOut)
def detalle(sesion_id: UUID, u: dict = Depends(solo_especialista), db: Session = Depends(get_db)):
    try:
        nino_id, r = service.detalle_de(db, str(sesion_id))
    except service.NoEncontrado:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No encontrado")
    _completo(_acceso(db, u, nino_id, "emociones_sesion"))
    return r
