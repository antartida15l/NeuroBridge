"""El sistema aprende de cada niño y ajusta la próxima sesión.

- Estilo: si la familia lo permite («que el sistema elija»), primero prueba los estilos que más
  suelen ayudar con su perfil y edad (dos sesiones cada uno) y después se queda con el que mejor le
  funciona (aciertos, atención y menos malestar). Sigue revisándolo con cada sesión nueva.
- Cantidad de preguntas: parte de su edad y baja si en las últimas sesiones se cansaba antes de terminar.
- Nivel: lo lleva el módulo de dominio (sube o baja según sus aciertos).

Son reglas simples y explicables; cada decisión trae su motivo en palabras para la familia.
"""
from sqlalchemy.orm import Session

from app.modules.aprendizaje import service

ESTILOS = ("visual", "auditivo", "lectoescritura", "movimiento", "mixto")
NOMBRE = {"visual": "visual", "auditivo": "auditivo", "lectoescritura": "de lectura y escritura",
          "movimiento": "de movimiento", "mixto": "mixto"}

# Orden en que conviene probar los estilos según el perfil interno (no es un diagnóstico)
ORDEN_POR_PERFIL = {
    "tdah": ("movimiento", "visual", "mixto", "auditivo", "lectoescritura"),
    "tea": ("visual", "lectoescritura", "mixto", "auditivo", "movimiento"),
    "dislexia": ("auditivo", "visual", "movimiento", "mixto", "lectoescritura"),
    "discalculia": ("movimiento", "visual", "mixto", "auditivo", "lectoescritura"),
    "general": ("mixto", "visual", "movimiento", "auditivo", "lectoescritura"),
}
PRUEBAS_POR_ESTILO = 2   # sesiones con cada estilo antes de comparar
A_PROBAR = 3             # cuántos estilos se prueban como máximo
DIAS = 60


def candidatos(perfil: str, edad: int | None, no_lee: bool = False) -> list[str]:
    orden = list(ORDEN_POR_PERFIL.get(perfil, ORDEN_POR_PERFIL["general"]))
    # Antes de los 6 años, o si aún no lee, el estilo de lectura y escritura no le sirve
    if no_lee or (edad is not None and edad < 6):
        orden.remove("lectoescritura")
    return orden


def puntaje(g: dict) -> float:
    prec = g["precision"] if g["precision"] is not None else 0.0
    aten = g["atencion"] if g["atencion"] is not None else 0.5
    mal = g["malestar"] or 0.0
    return round(0.6 * prec + 0.3 * aten - 0.3 * mal, 4)


def recomendar(sesiones: list[dict], perfil: str, edad: int | None, no_lee: bool = False) -> dict:
    """Qué estilo usar en la próxima sesión y por qué."""
    orden = candidatos(perfil, edad, no_lee)
    grupos = {g["estilo"]: g for g in service._agrupar(sesiones, "estilo")}
    if not sesiones:
        return {"estilo": orden[0], "explorando": True,
                "motivo": f"Para empezar, el estilo {NOMBRE[orden[0]]} suele ayudar a niños con un perfil parecido."}
    for e in orden[:A_PROBAR]:
        hechas = grupos.get(e, {}).get("sesiones", 0)
        if hechas < PRUEBAS_POR_ESTILO:
            return {"estilo": e, "explorando": True,
                    "motivo": f"Probando el estilo {NOMBRE[e]} ({hechas + 1} de {PRUEBAS_POR_ESTILO}) para comparar cuál le funciona mejor."}
    validos = [g for g in grupos.values() if g["estilo"] in orden and g["sesiones"] >= PRUEBAS_POR_ESTILO]
    mejor = max(validos, key=puntaje)
    pct = round((mejor["precision"] or 0) * 100)
    return {"estilo": mejor["estilo"], "explorando": False,
            "motivo": f"Con el estilo {NOMBRE[mejor['estilo']]} le va mejor: {pct} % de aciertos"
                      + (f" y {round(mejor['atencion'] * 100)} % de atención." if mejor["atencion"] is not None else ".")}


def preguntas(sesiones: list[dict], base: int) -> dict:
    """Cantidad de preguntas de la próxima sesión: la de su edad, menos si se cansaba antes de terminar."""
    ultimas = list(reversed(sesiones))[:3]

    def corta(s: dict) -> bool:
        return s["cansancio"] > 0 or (s["objetivo"] > 0 and s["respondidas"] < 0.6 * s["objetivo"])

    if len(ultimas) >= 2 and corta(ultimas[0]) and corta(ultimas[1]):
        return {"preguntas": max(4, base - 2), "motivo": "En sus últimas sesiones se cansaba antes de terminar: la próxima será más corta."}
    if ultimas and corta(ultimas[0]):
        return {"preguntas": max(4, base - 1), "motivo": "La última vez no llegó al final: la próxima tendrá una pregunta menos."}
    if len(ultimas) >= 3 and all((s["precision"] or 0) >= 0.85 and not corta(s) for s in ultimas):
        return {"preguntas": base, "motivo": "Termina sus sesiones con buenos resultados: mantiene las preguntas de su edad."}
    return {"preguntas": base, "motivo": "Las preguntas que corresponden a su edad."}


def proxima_sesion(db: Session, nino: dict, base_preguntas: int, ajuste) -> dict:
    """Lo que el sistema decidió para la próxima sesión (también se muestra a la familia)."""
    sesiones = service._sesiones(db, nino["id"], DIAS)
    no_lee = bool(ajuste and ajuste.leer_en_voz)
    rec = recomendar(sesiones, nino.get("perfil", "general"), nino.get("edad"), no_lee)
    auto = bool(ajuste and ajuste.estilo_auto)
    estilo = rec["estilo"] if auto else (ajuste.estilo if ajuste else "mixto")
    return {
        "estilo": estilo,
        "estilo_origen": "automatico" if auto else "familia",
        "recomendacion": rec,
        **preguntas(sesiones, base_preguntas),
    }
