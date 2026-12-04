VENTANA = 10
UMBRAL_SUBIDA = 0.75   # más del 75 % de aciertos en su ventana (antes 65 %: subía demasiado rápido)
RACHA_SUBE = 2
RACHA_BAJA = -2
MIN_MUESTRAS = 8       # al menos 8 respuestas en su nivel antes de subir (antes 5)
NIVEL_MIN, NIVEL_MAX = 1, 3


def estado_inicial() -> dict:
    return {"nivel": NIVEL_MIN, "dominio": 0.0, "racha": 0, "ventana": []}


def _siguiente_nivel(e: dict) -> int:
    nivel = e["nivel"]
    if e["racha"] <= RACHA_BAJA and nivel > NIVEL_MIN:
        return nivel - 1
    if (e["racha"] >= RACHA_SUBE and e["dominio"] > UMBRAL_SUBIDA
            and len(e["ventana"]) >= MIN_MUESTRAS and nivel < NIVEL_MAX):
        return nivel + 1
    return nivel


def progreso(e: dict) -> float:
    """Cuánto le falta para subir de nivel, de 0 a 1 (lo ve el niño como una barra).

    40 % por practicar lo suficiente (MIN_MUESTRAS respuestas en su nivel) y 60 % por acertar
    (llegar a UMBRAL_SUBIDA). Sin una racha de aciertos al final no llega al 100 %: así la barra
    nunca dice «listo» si el estimador todavía no lo va a subir. En el último nivel muestra el dominio.
    """
    n = len(e.get("ventana", []))
    dominio = float(e.get("dominio", 0.0))
    if int(e.get("nivel", NIVEL_MIN)) >= NIVEL_MAX:
        return round(min(1.0, dominio), 3)
    p = 0.4 * min(1.0, n / MIN_MUESTRAS) + 0.6 * min(1.0, dominio / UMBRAL_SUBIDA)
    # Sin TODAS las condiciones de subida, nunca llega al 100 % (con justo 75 % todavía no sube)
    if int(e.get("racha", 0)) < RACHA_SUBE or dominio <= UMBRAL_SUBIDA or n < MIN_MUESTRAS:
        p = min(p, 0.9)
    return round(p, 3)


def actualizar(estado: dict, resultados: list[tuple[int, bool]]) -> tuple[dict, list[dict]]:
    """resultados = [(nivel_del_ejercicio, acertó)] en el orden en que se respondieron.
    Devuelve (estado_nuevo, cambios_de_nivel). No modifica el estado recibido."""
    e = {
        "nivel": min(NIVEL_MAX, max(NIVEL_MIN, int(estado.get("nivel", NIVEL_MIN)))),
        "dominio": float(estado.get("dominio", 0.0)),
        "racha": int(estado.get("racha", 0)),
        "ventana": list(estado.get("ventana", [])),
    }
    cambios: list[dict] = []

    for nivel_ejercicio, acierto in resultados:
        if nivel_ejercicio != e["nivel"]:
            continue
        e["ventana"] = (e["ventana"] + [1 if acierto else 0])[-VENTANA:]
        if acierto:
            e["racha"] = e["racha"] + 1 if e["racha"] > 0 else 1
        else:
            e["racha"] = e["racha"] - 1 if e["racha"] < 0 else -1
        e["dominio"] = round(sum(e["ventana"]) / len(e["ventana"]), 4)

        nuevo = _siguiente_nivel(e)
        if nuevo != e["nivel"]:
            cambios.append({"de": e["nivel"], "a": nuevo,
                            "motivo": "subida" if nuevo > e["nivel"] else "bajada"})
            e.update(nivel=nuevo, racha=0, ventana=[], dominio=0.0)
    return e, cambios