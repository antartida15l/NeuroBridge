"""Álbum de colección permanente: cartas con las fotos de los mundos que el niño gana al acertar."""
import json
from functools import lru_cache
from pathlib import Path

from sqlalchemy import text
from sqlalchemy.orm import Session

CATALOGO = Path(__file__).resolve().parents[4] / "frontend" / "public" / "imagenes" / "catalogo.json"
ORDEN = {"normal": 0, "dorada": 1, "brillante": 2}


@lru_cache
def cartas_validas() -> dict[str, list[str]]:
    """mundo -> claves. Si el catálogo no está (otro despliegue), se aceptan por formato."""
    try:
        c = json.loads(CATALOGO.read_text(encoding="utf-8"))
        return {m: [i["clave"] for i in d["items"]] for m, d in c["temas"].items()}
    except (OSError, ValueError, KeyError):
        return {}


def guardar(db: Session, nino_id: str, premios: list[dict]) -> list[str]:
    """Suma las cartas de la sesión. No hace commit (va con el cierre). Devuelve las cartas nuevas."""
    validas = cartas_validas()
    mejores: dict[str, tuple[str, int]] = {}
    for p in premios:
        mundo, _, clave = p["carta"].partition("/")
        if validas and clave not in validas.get(mundo, []):
            continue
        r, n = mejores.get(p["carta"], ("normal", 0))
        mejores[p["carta"]] = (p["rareza"] if ORDEN[p["rareza"]] > ORDEN[r] else r, n + 1)
    if not mejores:
        return []
    existentes = {f for f in db.execute(
        text("SELECT carta FROM album WHERE nino_id = CAST(:n AS uuid) AND carta = ANY(:c)"),
        {"n": nino_id, "c": list(mejores)},
    ).scalars()}
    for carta, (rareza, veces) in mejores.items():
        db.execute(
            text("""INSERT INTO album (nino_id, carta, rareza, veces) VALUES (CAST(:n AS uuid), :c, :r, :v)
                    ON CONFLICT (nino_id, carta) DO UPDATE SET veces = album.veces + EXCLUDED.veces,
                      rareza = CASE WHEN array_position(ARRAY['normal','dorada','brillante'], EXCLUDED.rareza)
                                       > array_position(ARRAY['normal','dorada','brillante'], album.rareza)
                                    THEN EXCLUDED.rareza ELSE album.rareza END"""),
            {"n": nino_id, "c": carta, "r": rareza, "v": veces},
        )
    return sorted(set(mejores) - existentes)


def ver(db: Session, nino_id: str) -> dict:
    filas = db.execute(
        text("SELECT carta, rareza, veces, primera_en FROM album WHERE nino_id = CAST(:n AS uuid) ORDER BY primera_en"),
        {"n": nino_id},
    ).mappings().all()
    total = sum(len(v) for v in cartas_validas().values())
    return {"total": total, "conseguidas": len(filas), "cartas": [dict(f) for f in filas]}
