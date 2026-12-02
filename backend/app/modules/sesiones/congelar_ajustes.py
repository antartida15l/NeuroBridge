from datetime import datetime, timezone

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.modules.consentimientos.service import consentimiento_vigente
from app.modules.sesiones.calificacion import OBJETIVO_POR_DEFECTO
from app.modules.atencion.reglas import PARAMS as PARAMS_ATENCION
from app.modules.preferencias.router import leer as leer_preferencias
from app.modules.aprendizaje import adaptativo


def preguntas_por_edad(edad: int | None) -> int:
    """Sesiones más cortas para los más pequeños: 10 preguntas como máximo."""
    if edad is None:
        return OBJETIVO_POR_DEFECTO
    if edad <= 4:
        return 5
    if edad <= 6:
        return 6
    if edad == 7:
        return 8
    return OBJETIVO_POR_DEFECTO


def congelar(db: Session, padre_id: str, nino: dict, habilidad: str) -> dict:
    """Copia los ajustes del perfil y el estado de la cámara. No incluye el código del
    perfil ni la condición: lo que ve la aplicación del niño no debe delatarla."""
    fila = db.execute(
        text("SELECT ajustes FROM perfiles_apoyo WHERE codigo = :c"),
        {"c": nino["perfil"]},
    ).mappings().one()
    ajustes = dict(fila["ajustes"])
    base = min(int(ajustes.get("ejercicios_objetivo", OBJETIVO_POR_DEFECTO)), preguntas_por_edad(nino.get("edad")))
    ajuste_nino = leer_preferencias(db, padre_id).ninos.get(nino["id"])
    # El sistema aprende de sus sesiones: estilo (si la familia lo permite) y cuántas preguntas
    prox = adaptativo.proxima_sesion(db, nino, base, ajuste_nino)
    ajustes["ejercicios_objetivo"] = prox["preguntas"]
    ajustes["estilo"] = prox["estilo"]
    ajustes["estilo_origen"] = prox["estilo_origen"]
    ajustes["habilidad"] = habilidad
    ajustes["camara"] = consentimiento_vigente(db, padre_id, "camara")
    ajustes["congelado_en"] = datetime.now(timezone.utc).isoformat()
    ajustes["atencion"] = dict(PARAMS_ATENCION)
    # Plan del especialista para esta actividad (si hay uno vigente): manda sobre lo anterior
    from app.modules.planes.router import aplicar
    try:
        nivel = int(((nino.get("dominio") or {}).get(habilidad) or {}).get("nivel", 1))
    except (TypeError, ValueError):
        nivel = 1
    return aplicar(db, nino["id"], habilidad, ajustes, nivel)