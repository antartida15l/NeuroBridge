import json

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db import get_db
from app.modules.preferencias.schemas import Preferencias
from app.modules.zona import padre, padre_con_zona

router = APIRouter(prefix="/preferencias-avisos", tags=["preferencias"])


def leer(db: Session, padre_id: str) -> Preferencias:
    d = db.execute(text("SELECT datos FROM preferencias_avisos WHERE padre_id = CAST(:p AS uuid)"), {"p": padre_id}).scalar()
    if not d:
        return Preferencias()
    # Si en el futuro se agregan opciones, las guardadas se completan con los valores por defecto
    return Preferencias.model_validate({k: v for k, v in d.items() if k in Preferencias.model_fields})


@router.get("", response_model=Preferencias)
def obtener(u: dict = Depends(padre), db: Session = Depends(get_db)):
    """La lee también el equipo donde juega el niño (sin PIN): no contiene datos del niño."""
    return leer(db, u["id"])


@router.put("", response_model=Preferencias)
def guardar(datos: Preferencias, u: dict = Depends(padre_con_zona), db: Session = Depends(get_db)):
    # Solo se guardan ajustes de niños de ESTA familia
    if datos.ninos:
        propios = set(db.execute(
            text("SELECT id::text FROM ninos WHERE padre_id = CAST(:p AS uuid)"), {"p": u["id"]}
        ).scalars().all())
        datos = datos.model_copy(update={"ninos": {k: v for k, v in datos.ninos.items() if k in propios}})
    db.execute(
        text("""INSERT INTO preferencias_avisos (padre_id, datos) VALUES (CAST(:p AS uuid), CAST(:d AS jsonb))
                ON CONFLICT (padre_id) DO UPDATE SET datos = EXCLUDED.datos, actualizado_en = now()"""),
        {"p": u["id"], "d": json.dumps(datos.model_dump())},
    )
    db.commit()
    return datos
