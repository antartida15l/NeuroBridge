"""Cambios de nivel: se registran con su motivo en palabras para la familia y el especialista.

Hay dos momentos:
- «sesion»: el navegador nota que le cuesta (fallos seguidos o frustración) o que le va muy bien y
  pide ejercicios de otro nivel para el resto de esa sesión. Es un ajuste temporal.
- «cierre»: el estimador de dominio decide el nivel que queda para las próximas sesiones.
Al niño nunca se le dice «bajaste»: eso se explica solo a los adultos.
"""
import json

from sqlalchemy import text
from sqlalchemy.orm import Session

NOMBRE_HABILIDAD = {"matematica_suma": "Sumas", "matematica_resta": "Restas",
                    "lectura_silabas": "Sílabas", "lectura_comprension": "Lectura"}
MUNDO = {1: "Jardín", 2: "Montaña", 3: "Espacio"}
MAX_AJUSTES_POR_SESION = 3   # evita que suba y baje sin parar


def texto_motivo(momento: str, motivo: str, habilidad: str, de: int, a: int, datos: dict) -> str:
    h = NOMBRE_HABILIDAD.get(habilidad, habilidad)
    cambio = f"de nivel {de} ({MUNDO[de]}) a nivel {a} ({MUNDO[a]})"
    resp, ok = datos.get("respondidas"), datos.get("aciertos")
    cuenta = f" Acertó {ok} de {resp}." if resp else ""
    if momento == "sesion":
        # En la sesión se cuentan los aciertos al primer intento: es lo que muestra si le costaba
        cuenta = f" Hasta ahí acertó {ok} de {resp} al primer intento." if resp else ""
        if motivo == "fallos":
            return f"{h}: durante la sesión bajó {cambio} porque le costaron varias seguidas (necesitó más de un intento).{cuenta} Sigue practicando con ejercicios más sencillos."
        if motivo == "frustracion":
            return f"{h}: durante la sesión bajó {cambio} porque se notó frustración.{cuenta} Primero recuperar la confianza."
        return f"{h}: durante la sesión subió {cambio} porque acertaba con facilidad.{cuenta}"
    if a < de:
        return (f"{h}: el nivel para las próximas sesiones pasó {cambio}.{cuenta} Le costaba sostener los aciertos; "
                "practicar con dibujos y sesiones cortas suele ayudar.")
    return f"{h}: ¡subió {cambio} para las próximas sesiones!{cuenta} Dominó el nivel anterior."


def registrar(db: Session, nino_id: str, sesion_id: str | None, habilidad: str, de: int, a: int,
              momento: str, motivo: str, datos: dict) -> str:
    """No hace commit: lo hace quien llama, junto con el resto de su transacción."""
    t = texto_motivo(momento, motivo, habilidad, de, a, datos)
    db.execute(
        text("""INSERT INTO cambios_nivel (nino_id, sesion_id, habilidad, de_nivel, a_nivel, momento, motivo, datos)
                VALUES (CAST(:n AS uuid), CAST(:s AS uuid), :h, :de, :a, :m, :t, CAST(:d AS jsonb))"""),
        {"n": nino_id, "s": sesion_id, "h": habilidad, "de": de, "a": a, "m": momento, "t": t,
         "d": json.dumps({**datos, "motivo": motivo})},
    )
    return t


def ajustes_en_sesion(db: Session, sesion_id: str) -> int:
    return db.execute(
        text("SELECT count(*) FROM cambios_nivel WHERE sesion_id = CAST(:s AS uuid) AND momento = 'sesion'"),
        {"s": sesion_id},
    ).scalar_one()


def listar(db: Session, nino_id: str, dias: int, limite: int = 30) -> list[dict]:
    filas = db.execute(
        text("""SELECT id, habilidad, de_nivel, a_nivel, momento, motivo AS texto, creado_en
                FROM cambios_nivel WHERE nino_id = CAST(:n AS uuid)
                  AND creado_en > now() - make_interval(days => :d)
                ORDER BY creado_en DESC, id DESC LIMIT :l"""),
        {"n": nino_id, "d": dias, "l": limite},
    ).mappings().all()
    return [dict(f) for f in filas]
