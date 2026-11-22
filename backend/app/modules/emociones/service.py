"""Fase C: emociones y atención por sesión y por ejercicio.

El navegador del niño calcula el resumen al terminar (con las lecturas que ya tenía) y lo envía.
Nunca hay imágenes. Si la familia no tiene vigente el permiso de cámara, se guarda solo lo que
no viene de la cámara (intentos, pistas, tiempos) y se descarta todo lo demás.
"""
import json
from collections import defaultdict

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.modules.consentimientos.service import consentimiento_vigente
from app.modules.emociones.schemas import ResumenIn


class NoEncontrado(Exception):
    pass


def _sesion_de(db: Session, padre_id: str, sesion_id: str) -> str:
    nino = db.execute(
        text("""SELECT s.nino_id::text FROM sesiones s JOIN ninos n ON n.id = s.nino_id
                WHERE s.id = CAST(:s AS uuid) AND n.padre_id = CAST(:p AS uuid)"""),
        {"s": sesion_id, "p": padre_id},
    ).scalar()
    if nino is None:
        raise NoEncontrado()
    return nino


def _sin_camara(r: ResumenIn) -> ResumenIn:
    return r.model_copy(update={
        "atencion_media": None, "sin_rostro_pct": None, "emociones": {}, "linea": [],
        "ejercicios": [e.model_copy(update={"atencion": None, "emocion": None, "distracciones": 0}) for e in r.ejercicios],
        "eventos": [e for e in r.eventos if e.tipo in ("pausa", "pista", "apoyo")],
    })


def guardar(db: Session, padre_id: str, sesion_id: str, r: ResumenIn) -> None:
    nino = _sesion_de(db, padre_id, sesion_id)
    if not consentimiento_vigente(db, padre_id, "camara"):
        r = _sin_camara(r)
    db.execute(
        text("""INSERT INTO emociones_sesion (sesion_id, nino_id, resumen)
                VALUES (CAST(:s AS uuid), CAST(:n AS uuid), CAST(:r AS jsonb))
                ON CONFLICT (sesion_id) DO UPDATE SET resumen = EXCLUDED.resumen, creado_en = now()"""),
        {"s": sesion_id, "n": nino, "r": json.dumps(r.model_dump())},
    )
    db.commit()


def obtener(db: Session, padre_id: str, sesion_id: str) -> dict:
    _sesion_de(db, padre_id, sesion_id)
    f = db.execute(
        text("SELECT resumen, creado_en FROM emociones_sesion WHERE sesion_id = CAST(:s AS uuid)"), {"s": sesion_id}
    ).mappings().first()
    if f is None:
        raise NoEncontrado()
    return {**f["resumen"], "creado_en": f["creado_en"]}


def _media(xs: list[float]) -> float | None:
    return round(sum(xs) / len(xs), 3) if xs else None


def agregado(db: Session, padre_id: str, nino_id: str, dias: int) -> dict:
    ok = db.execute(
        text("SELECT 1 FROM ninos WHERE id = CAST(:n AS uuid) AND padre_id = CAST(:p AS uuid)"), {"n": nino_id, "p": padre_id}
    ).first()
    if ok is None:
        raise NoEncontrado()
    return agregado_de(db, nino_id, dias)


def lista_sesiones(db: Session, nino_id: str, dias: int) -> list[dict]:
    filas = db.execute(
        text("""SELECT sesion_id::text, creado_en, resumen FROM emociones_sesion
                WHERE nino_id = CAST(:n AS uuid) AND creado_en > now() - make_interval(days => :d)
                ORDER BY creado_en DESC LIMIT 60"""),
        {"n": nino_id, "d": dias},
    ).mappings().all()
    return [{"sesion_id": f["sesion_id"], "creado_en": f["creado_en"], "habilidad": f["resumen"].get("habilidad", ""),
             "duracion_s": f["resumen"].get("duracion_s", 0), "atencion_media": f["resumen"].get("atencion_media"),
             "apoyo_max": f["resumen"].get("apoyo_max", 0)} for f in filas]


def detalle_de(db: Session, sesion_id: str) -> tuple[str, dict]:
    f = db.execute(
        text("SELECT nino_id::text AS nino_id, resumen, creado_en FROM emociones_sesion WHERE sesion_id = CAST(:s AS uuid)"),
        {"s": sesion_id},
    ).mappings().first()
    if f is None:
        raise NoEncontrado()
    return f["nino_id"], {**f["resumen"], "creado_en": f["creado_en"]}


def agregado_de(db: Session, nino_id: str, dias: int) -> dict:
    filas = db.execute(
        text("""SELECT resumen FROM emociones_sesion
                WHERE nino_id = CAST(:n AS uuid) AND creado_en > now() - make_interval(days => :d)
                ORDER BY creado_en"""),
        {"n": nino_id, "d": dias},
    ).scalars().all()

    emo: dict[str, int] = defaultdict(int)
    minutos: dict[int, list[float]] = defaultdict(list)
    hab: dict[str, dict] = defaultdict(lambda: {"sesiones": 0, "aten": [], "pistas": 0, "distracciones": 0})
    medias, pistas, con_pista, explicito, con_camara = [], 0, 0, 0, 0
    for r in filas:
        if r.get("atencion_media") is not None:
            medias.append(r["atencion_media"])
            con_camara += 1
        for k, s in (r.get("emociones") or {}).items():
            emo[k] += int(s)
        for p in r.get("linea") or []:
            if p.get("a") is not None and p["t"] < 1800:
                minutos[p["t"] // 60].append(p["a"])
        h = hab[r.get("habilidad") or "otra"]
        h["sesiones"] += 1
        if r.get("atencion_media") is not None:
            h["aten"].append(r["atencion_media"])
        for e in r.get("ejercicios") or []:
            pistas += e.get("pistas", 0)
            con_pista += 1 if e.get("pistas", 0) > 0 else 0
            h["pistas"] += e.get("pistas", 0)
            h["distracciones"] += e.get("distracciones", 0)
        explicito += 1 if r.get("apoyo_max", 0) >= 2 else 0

    total = sum(emo.values()) or 1
    return {
        "sesiones": len(filas),
        "con_camara": con_camara,
        "atencion_media": _media(medias),
        "emociones": sorted(
            [{"emocion": k, "segundos": s, "pct": round(s / total, 3)} for k, s in emo.items() if s > 0],
            key=lambda x: -x["segundos"],
        ),
        "por_minuto": [{"minuto": m, "atencion": _media(v), "muestras": len(v)} for m, v in sorted(minutos.items()) if len(v) >= 2],
        "por_habilidad": [
            {"habilidad": k, "sesiones": v["sesiones"], "atencion": _media(v["aten"]), "pistas": v["pistas"], "distracciones": v["distracciones"]}
            for k, v in hab.items()
        ],
        "pistas": pistas,
        "ejercicios_con_pista": con_pista,
        "sesiones_apoyo_explicito": explicito,
    }
