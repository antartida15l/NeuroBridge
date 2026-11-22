import json
from collections import Counter

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.modules.consentimientos.service import consentimiento_vigente

VENTANA_VIVO_S = 45     # si no llega un latido en este tiempo, se considera que ya no está jugando


class NoEncontrada(Exception):
    pass


class SesionCerrada(Exception):
    pass


def redactar(nombre: str, motivo: str, accion: str) -> str:
    """Texto para el adulto: observaciones neutras, sin diagnósticos ni etiquetas de género."""
    frases = {
        ("atencion_baja", "aviso_voz"): f"{nombre} se distrajo un momento y miró hacia otro lado. Se le recordó con un aviso de voz que mirara la pantalla.",
        ("ausente", "aviso_voz"): f"No se detectó el rostro de {nombre} por unos segundos. Se le avisó con la voz que volviera a la pantalla.",
        ("atencion_baja", "pausa"): f"La atención de {nombre} siguió baja después del aviso; se sugirió una pausa para respirar.",
        ("ausente", "pausa"): f"{nombre} siguió fuera de cámara después del aviso; se sugirió una pausa.",
        ("malestar", "juego"): f"Se observó una expresión de malestar en {nombre}. Se le ofreció un juego de calma.",
        ("malestar", "pausa"): f"Se volvió a observar malestar en {nombre}; se sugirió una pausa para respirar.",
        ("concentracion", "premio"): f"{nombre} mantuvo la concentración un buen rato y ganó puntos de concentración.",
    }
    return frases.get((motivo, accion), f"Se registró una señal de {motivo.replace('_', ' ')} en {nombre}.")


def _promedio(valores: list[float]) -> float | None:
    return round(sum(valores) / len(valores), 2) if valores else None


def registrar_latido(db: Session, padre_id: str, sesion_id: str, datos: dict) -> bool:
    """Guarda el estado en vivo y las alertas. Devuelve False (sin guardar nada) si no hay permiso
    de cámara vigente, para que un permiso retirado corte la supervisión de inmediato."""
    s = db.execute(
        text("""SELECT s.ajustes, s.fin, s.nino_id::text AS nino_id
                FROM sesiones s JOIN ninos n ON n.id = s.nino_id
                WHERE s.id = CAST(:s AS uuid) AND n.padre_id = CAST(:p AS uuid)
                FOR UPDATE OF s"""),
        {"s": sesion_id, "p": padre_id},
    ).mappings().first()
    if s is None:
        db.rollback()
        raise NoEncontrada()
    if s["fin"] is not None:
        db.rollback()
        raise SesionCerrada()
        # Sin permiso de cámara vigente solo se guarda que sigue jugando y su avance (sin lecturas ni alertas).
    con_camara = bool(s["ajustes"].get("camara")) and consentimiento_vigente(db, padre_id, "camara")
    lecturas = datos.get("lecturas", []) if con_camara else []

    nuevo: dict = {"puntos": datos.get("puntos", 0), "camara": con_camara}
    if lecturas:
        con_atencion = [l["atencion"] for l in lecturas if l.get("atencion") is not None]
        emociones = [l["emocion"] for l in lecturas if l.get("emocion")]
        nuevo["rostro"] = bool(lecturas[-1].get("rostro", True))
        nuevo["atencion"] = _promedio(con_atencion)
        nuevo["emocion"] = Counter(emociones).most_common(1)[0][0] if emociones else None
    if datos.get("progreso"):
        nuevo["hechos"] = datos["progreso"]["hechos"]
        nuevo["total"] = datos["progreso"]["total"]

    db.execute(
        text("""UPDATE sesiones SET estado_vivo = estado_vivo || CAST(:e AS jsonb), actualizado_en = now()
                WHERE id = CAST(:s AS uuid)"""),
        {"e": json.dumps(nuevo), "s": sesion_id},
    )
    alertas = datos.get("alertas", []) if con_camara else []
    if alertas:
        db.execute(
            text("""INSERT INTO alertas_padres (sesion_id, nino_id, motivo, accion, t)
                    VALUES (CAST(:s AS uuid), CAST(:n AS uuid), :m, :a, :t)"""),
            [{"s": sesion_id, "n": s["nino_id"], "m": a["motivo"], "a": a["accion"], "t": a["t"]}
             for a in alertas],
        )
    db.commit()
    return con_camara


def vivo(db: Session, padre_id: str) -> list[dict]:
    filas = db.execute(
        text("""SELECT n.id::text AS nino_id, n.nombre,
                       s.id IS NOT NULL AS jugando,
                       s.ajustes->>'habilidad' AS habilidad,
                       EXTRACT(EPOCH FROM (now() - s.actualizado_en))::int AS hace_s,
                       s.estado_vivo AS estado,
                       (SELECT count(*) FROM alertas_padres a
                         WHERE a.nino_id = n.id AND a.leida_en IS NULL) AS sin_leer
                FROM ninos n
                LEFT JOIN LATERAL (
                    SELECT * FROM sesiones x
                    WHERE x.nino_id = n.id AND x.fin IS NULL
                      AND x.actualizado_en > now() - make_interval(secs => :v)
                    ORDER BY x.actualizado_en DESC LIMIT 1) s ON true
                WHERE n.padre_id = CAST(:p AS uuid)
                ORDER BY n.creado_en"""),
        {"p": padre_id, "v": VENTANA_VIVO_S},
    ).mappings().all()
    salida = []
    for f in filas:
        d = dict(f)
        if not d["jugando"]:
            d["estado"], d["hace_s"] = None, None
        salida.append(d)
    return salida


def listar_alertas(db: Session, padre_id: str, nino_id: str | None, limite: int) -> list[dict]:
    filas = db.execute(
        text("""SELECT a.id, a.nino_id::text AS nino_id, n.nombre, a.motivo, a.accion,
                       a.creado_en, a.leida_en IS NOT NULL AS leida
                FROM alertas_padres a JOIN ninos n ON n.id = a.nino_id
                WHERE n.padre_id = CAST(:p AS uuid)
                  AND (CAST(:n AS text) IS NULL OR a.nino_id = CAST(:n AS uuid))
                ORDER BY a.creado_en DESC, a.id DESC LIMIT :l"""),
        {"p": padre_id, "n": nino_id, "l": limite},
    ).mappings().all()
    return [{**dict(f), "texto": redactar(f["nombre"], f["motivo"], f["accion"])} for f in filas]


def marcar_leidas(db: Session, padre_id: str, nino_id: str | None) -> int:
    n = db.execute(
        text("""UPDATE alertas_padres a SET leida_en = now()
                FROM ninos n
                WHERE a.nino_id = n.id AND n.padre_id = CAST(:p AS uuid) AND a.leida_en IS NULL
                  AND (CAST(:n AS text) IS NULL OR a.nino_id = CAST(:n AS uuid))"""),
        {"p": padre_id, "n": nino_id},
    ).rowcount
    db.commit()
    return n