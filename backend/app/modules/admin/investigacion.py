"""Datos para investigación y para entrenar modelos, solo de familias que lo aceptaron.

Qué sale (una línea JSON por sesión):
- Seudónimo del niño (HMAC con la clave del .env: estable, irreversible), franja de edad y semana.
- Habilidad, nivel, estilo, adaptaciones, cada respuesta (acierto, intentos, tiempo, pistas).
- Atención media, emociones en porcentaje, eventos (frustración, cansancio, distracciones, pausas).
- Opcional: la serie de lecturas (segundo, atención, emoción, rostro): solo números.

Qué NO sale nunca: nombre, correo, condición o perfil, ids reales, fechas exactas, notas de texto
ni imágenes (las imágenes no existen en el servidor). Cada exportación queda en auditoria_admin.
"""
import json
from collections import Counter

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.crypto import seudonimo
from app.db import get_db
from app.deps import requiere_rol
from app.modules.admin.service import auditar
from app.modules.consentimientos.service import VERSIONES

router = APIRouter(prefix="/admin/investigacion", tags=["admin"])
solo_admin = requiere_rol("admin")
MIN_FAMILIAS = 3  # con menos, la exportación podría identificar a alguien: no se entrega

# Sesiones cuya familia tiene vigente el último consentimiento de «investigacion»
_CON_CONSENTIMIENTO = """
    SELECT s.id, s.nino_id, n.padre_id, n.edad, s.inicio, s.ajustes, s.kpi, s.detalle, e.resumen
    FROM sesiones s
    JOIN ninos n ON n.id = s.nino_id
    LEFT JOIN emociones_sesion e ON e.sesion_id = s.id
    WHERE s.fin IS NOT NULL AND s.inicio > now() - make_interval(days => :d)
      AND (SELECT c.aceptado AND c.version = :v FROM consentimientos c
           WHERE c.usuario_id = n.padre_id AND c.tipo = 'investigacion'
           ORDER BY c.fecha DESC LIMIT 1) IS TRUE
    ORDER BY s.inicio
"""


def franja_edad(edad: int | None) -> str:
    if edad is None:
        return "desconocida"
    if edad <= 5:
        return "4-5"
    if edad <= 7:
        return "6-7"
    if edad <= 10:
        return "8-10"
    return "11+"


def fila_dataset(f: dict, respuestas: list[dict], series: bool) -> dict:
    kpi, det, res, aj = f["kpi"] or {}, f["detalle"] or {}, f["resumen"] or {}, f["ajustes"] or {}
    apr = kpi.get("aprendizaje") or {}
    interv = Counter(i.get("motivo") for i in det.get("intervenciones") or [])
    eventos = Counter(e.get("tipo") for e in res.get("eventos") or [])
    pistas = [int(x.get("pistas", 0)) for x in res.get("ejercicios") or []]
    iso = f["inicio"].isocalendar()
    salida = {
        "nino": seudonimo(str(f["nino_id"])),
        "sesion": seudonimo(str(f["id"])),
        "edad": franja_edad(f["edad"]),
        "semana": f"{iso[0]}-W{iso[1]:02d}",
        "franja_dia": franja_dia(f["inicio"].hour),
        "habilidad": aj.get("habilidad"),
        "nivel": aj.get("nivel"),
        "estilo": apr.get("estilo") or aj.get("estilo"),
        "adaptaciones": list(apr.get("adaptaciones", []))[:30],
        "duracion_s": int(kpi.get("duracion_s", 0)),
        "objetivo": int(kpi.get("objetivo", 0)),
        "respuestas": [
            {"n": i, "nivel": r["nivel"], "acierto": r["correcta"], "intentos": r["intentos"], "ms": r["ms"],
             "pistas": pistas[i] if i < len(pistas) else None}
            for i, r in enumerate(respuestas)
        ],
        "atencion_media": res.get("atencion_media"),
        "emociones": res.get("emociones") or {},
        "eventos": {
            "frustracion": eventos.get("frustracion", 0),
            "cansancio": eventos.get("cansancio", 0),
            "distraccion": interv.get("atencion_baja", 0),
            "ausencia": interv.get("ausente", 0),
            "malestar": interv.get("malestar", 0),
            "pausas": len(det.get("pausas") or []),
        },
        "toques_conteo": int(apr.get("toques_conteo", 0)),
    }
    if series:
        salida["lecturas"] = [
            {"t": l.get("t"), "atencion": l.get("atencion"), "emocion": l.get("emocion"), "rostro": l.get("rostro")}
            for l in (det.get("lecturas") or [])[:1500]
        ]
    return salida


def franja_dia(hora: int) -> str:
    return "manana" if 6 <= hora < 12 else "tarde" if 12 <= hora < 19 else "noche"


class ResumenOut(BaseModel):
    familias_con_consentimiento: int
    ninos: int
    sesiones: int
    respuestas: int
    se_puede_exportar: bool
    minimo_familias: int


@router.get("/resumen", response_model=ResumenOut)
def resumen(dias: int = Query(365, ge=1, le=730), u: dict = Depends(solo_admin), db: Session = Depends(get_db)):
    filas = db.execute(text(_CON_CONSENTIMIENTO), {"d": dias, "v": VERSIONES["investigacion"]}).mappings().all()
    familias = {f["padre_id"] for f in filas}
    n_resp = db.execute(
        text("SELECT count(*) FROM respuestas WHERE sesion_id = ANY(CAST(:ids AS uuid[]))"),
        {"ids": [str(f["id"]) for f in filas]},
    ).scalar_one() if filas else 0
    return {"familias_con_consentimiento": len(familias), "ninos": len({f["nino_id"] for f in filas}),
            "sesiones": len(filas), "respuestas": n_resp, "se_puede_exportar": len(familias) >= MIN_FAMILIAS,
            "minimo_familias": MIN_FAMILIAS}


@router.get("/dataset")
def dataset(dias: int = Query(365, ge=1, le=730), series: bool = False,
            u: dict = Depends(solo_admin), db: Session = Depends(get_db)):
    """Descarga en JSON Lines. Con menos de MIN_FAMILIAS familias devuelve un archivo vacío."""
    filas = db.execute(text(_CON_CONSENTIMIENTO), {"d": dias, "v": VERSIONES["investigacion"]}).mappings().all()
    if len({f["padre_id"] for f in filas}) < MIN_FAMILIAS:
        filas = []
    resp = db.execute(
        text("""SELECT r.sesion_id::text AS sesion, r.correcta, r.intentos, r.ms, e.nivel
                FROM respuestas r JOIN ejercicios e ON e.id = r.ejercicio_id
                WHERE r.sesion_id = ANY(CAST(:ids AS uuid[])) ORDER BY r.id"""),
        {"ids": [str(f["id"]) for f in filas]},
    ).mappings().all() if filas else []
    por_sesion: dict[str, list[dict]] = {}
    for r in resp:
        por_sesion.setdefault(r["sesion"], []).append(dict(r))
    lineas = [json.dumps(fila_dataset(dict(f), por_sesion.get(str(f["id"]), []), series), ensure_ascii=False)
              for f in filas]
    auditar(db, u, "exportar_dataset", f"{len(lineas)} sesiones, {dias} días, series={series}")
    db.commit()
    return StreamingResponse(
        iter([l + "\n" for l in lineas]), media_type="application/x-ndjson",
        headers={"Content-Disposition": 'attachment; filename="neurobridge_investigacion.jsonl"'},
    )
