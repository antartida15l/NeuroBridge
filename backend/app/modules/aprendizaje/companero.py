"""Compañero del niño: un animal (foto real) al que pone nombre y que crece con su esfuerzo.

La experiencia no se guarda: se calcula de sus sesiones (10 por acierto y 5 por sesión terminada).
Así premia el esfuerzo y la constancia, y nunca baja: un mal día no le quita nada al compañero.
"""
from sqlalchemy import text
from sqlalchemy.orm import Session

ANIMALES = ("perrito", "gatito", "conejo", "panda", "buho", "pinguino", "zorro", "tortuga")
# (experiencia mínima, nombre de la etapa)
ETAPAS = ((0, "Bebé"), (100, "Explorador"), (300, "Aventurero"), (700, "Héroe"), (1500, "Leyenda"))


def experiencia(db: Session, nino_id: str) -> int:
    f = db.execute(
        text("""SELECT count(*) AS sesiones, COALESCE(sum((kpi->>'correctas')::int), 0) AS aciertos
                FROM sesiones WHERE nino_id = CAST(:n AS uuid) AND fin IS NOT NULL"""),
        {"n": nino_id},
    ).mappings().one()
    return int(f["aciertos"]) * 10 + int(f["sesiones"]) * 5


def etapa(xp: int) -> dict:
    i = max(k for k, (minimo, _) in enumerate(ETAPAS) if xp >= minimo)
    siguiente = ETAPAS[i + 1][0] if i + 1 < len(ETAPAS) else None
    base = ETAPAS[i][0]
    progreso = 1.0 if siguiente is None else round((xp - base) / (siguiente - base), 3)
    return {"etapa": i, "etapa_nombre": ETAPAS[i][1], "siguiente_xp": siguiente, "progreso": progreso}


def obtener(db: Session, nino_id: str) -> dict:
    f = db.execute(text("SELECT animal, nombre FROM companeros WHERE nino_id = CAST(:n AS uuid)"),
                   {"n": nino_id}).mappings().first()
    xp = experiencia(db, nino_id)
    return {"animal": f["animal"] if f else None, "nombre": f["nombre"] if f else None, "xp": xp, **etapa(xp)}


def guardar(db: Session, nino_id: str, animal: str, nombre: str) -> dict:
    db.execute(
        text("""INSERT INTO companeros (nino_id, animal, nombre) VALUES (CAST(:n AS uuid), :a, :x)
                ON CONFLICT (nino_id) DO UPDATE SET animal = EXCLUDED.animal, nombre = EXCLUDED.nombre,
                                                    actualizado_en = now()"""),
        {"n": nino_id, "a": animal, "x": nombre},
    )
    db.commit()
    return obtener(db, nino_id)
