"""Historial de aprendizaje: qué practicó, con qué estilo, cómo le fue y cómo se sintió.

Junta lo que ya guarda cada sesión (kpi y resumen de emociones) y saca conclusiones con reglas
sencillas y explicables. No usa IA: el nombre y la condición del niño no salen de aquí.
Las conclusiones son orientativas; el especialista las confirma o corrige con sus notas.
"""
from collections import Counter, defaultdict

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.crypto import cifrar, descifrar_o_aviso
from app.modules.aprendizaje import niveles
from app.modules.emociones import service as emociones

NEGATIVAS = {"triste", "enojo", "miedo", "asco", "desprecio"}
NOMBRE_ESTILO = {"visual": "visual (escenas e imágenes)", "auditivo": "auditivo (escuchar)", "lectoescritura": "de lectura y escritura",
                 "movimiento": "de movimiento (tocar y contar)", "mixto": "mixto"}
NOMBRE_HABILIDAD = {"matematica_suma": "Sumas", "matematica_resta": "Restas",
                    "lectura_silabas": "Sílabas", "lectura_comprension": "Lectura"}
NOMBRE_EMOCION = {"neutral": "tranquilidad", "feliz": "alegría", "triste": "tristeza", "enojo": "enojo",
                  "miedo": "miedo", "sorpresa": "sorpresa", "asco": "desagrado", "desprecio": "desagrado"}
MIN_SESIONES = 2  # menos que esto no alcanza para concluir nada
NOMBRE_FRANJA = {"manana": "por la mañana", "tarde": "por la tarde", "noche": "por la noche"}


def franja_dia(hora: int) -> str:
    return "manana" if 6 <= hora < 12 else "tarde" if 12 <= hora < 19 else "noche"


class NoEncontrado(Exception):
    pass


def es_de_familia(db: Session, padre_id: str, nino_id: str) -> bool:
    return db.execute(
        text("SELECT 1 FROM ninos WHERE id = CAST(:n AS uuid) AND padre_id = CAST(:p AS uuid)"),
        {"n": nino_id, "p": padre_id},
    ).first() is not None


def _prec(correctas: int, respondidas: int) -> float | None:
    return round(correctas / respondidas, 3) if respondidas else None


def _media(xs: list[float]) -> float | None:
    return round(sum(xs) / len(xs), 3) if xs else None


def _sesiones(db: Session, nino_id: str, dias: int) -> list[dict]:
    filas = db.execute(
        text("""SELECT s.id::text AS id, s.inicio, s.ajustes, s.kpi, s.nota, s.detalle, e.resumen
                FROM sesiones s LEFT JOIN emociones_sesion e ON e.sesion_id = s.id
                WHERE s.nino_id = CAST(:n AS uuid) AND s.fin IS NOT NULL
                  AND s.inicio > now() - make_interval(days => :d)
                ORDER BY s.inicio"""),
        {"n": nino_id, "d": dias},
    ).mappings().all()
    salida = []
    for f in filas:
        kpi, res, det = f["kpi"] or {}, f["resumen"] or {}, f["detalle"] or {}
        interv = [i.get("motivo") for i in det.get("intervenciones") or []]
        apr = kpi.get("aprendizaje") or {}
        resp, ok = int(kpi.get("respondidas", 0)), int(kpi.get("correctas", 0))
        emos = {k: v for k, v in (res.get("emociones") or {}).items() if v > 0}
        principal = max(emos, key=emos.get) if emos else None
        neg = sum(v for k, v in emos.items() if k in NEGATIVAS)
        aten = res.get("atencion_media")
        if aten is None:
            aten = (kpi.get("atencion") or {}).get("atencion_media")
        salida.append({
            "id": f["id"],
            "fecha": f["inicio"],
            "habilidad": (f["ajustes"] or {}).get("habilidad", ""),
            "estilo": apr.get("estilo") or (f["ajustes"] or {}).get("estilo") or "mixto",
            "objetivo": int(kpi.get("objetivo", 0)),
            "respondidas": resp,
            "correctas": ok,
            "precision": _prec(ok, resp),
            "duracion_s": int(kpi.get("duracion_s", 0)),
            "atencion": aten,
            "emocion_principal": principal,
            "malestar_pct": round(neg / sum(emos.values()), 3) if emos else None,
            "adaptaciones": list(apr.get("adaptaciones", [])),
            "toques_conteo": int(apr.get("toques_conteo", 0)),
            "pistas": sum(int(e.get("pistas", 0)) for e in res.get("ejercicios") or []),
            "frustracion": sum(1 for e in res.get("eventos") or [] if e.get("tipo") == "frustracion"),
            "cansancio": sum(1 for e in res.get("eventos") or [] if e.get("tipo") == "cansancio"),
            # Veces que el sistema notó que se distrajo o salió de cámara (solo con permiso de cámara)
            "distracciones": sum(1 for m in interv if m in ("atencion_baja", "ausente")),
            "pausas": len(det.get("pausas") or []),
            "franja": franja_dia(f["inicio"].astimezone().hour),
            "mundo": apr.get("mundo"),
        })
    return salida


def _agrupar(sesiones: list[dict], clave: str) -> list[dict]:
    grupos: dict[str, list[dict]] = defaultdict(list)
    for s in sesiones:
        grupos[s[clave]].append(s)
    salida = []
    for k, ss in grupos.items():
        resp = sum(s["respondidas"] for s in ss)
        ok = sum(s["correctas"] for s in ss)
        mitad = len(ss) // 2
        tendencia = None
        if len(ss) >= 4:
            a = _prec(sum(s["correctas"] for s in ss[:mitad]), sum(s["respondidas"] for s in ss[:mitad]))
            b = _prec(sum(s["correctas"] for s in ss[mitad:]), sum(s["respondidas"] for s in ss[mitad:]))
            if a is not None and b is not None:
                tendencia = "sube" if b - a >= 0.08 else "baja" if a - b >= 0.08 else "estable"
        salida.append({
            clave: k, "sesiones": len(ss), "respondidas": resp, "correctas": ok, "precision": _prec(ok, resp),
            "atencion": _media([s["atencion"] for s in ss if s["atencion"] is not None]),
            "malestar": _media([s["malestar_pct"] for s in ss if s["malestar_pct"] is not None]),
            "tendencia": tendencia,
        })
    return sorted(salida, key=lambda x: -x["sesiones"])


def conclusiones(sesiones: list[dict], por_habilidad: list[dict], por_estilo: list[dict],
                 emociones_tot: list[dict], por_minuto: list[dict]) -> list[dict]:
    """Reglas simples y explicables. Cada conclusión dice en qué se basa."""
    c: list[dict] = []
    if len(sesiones) < MIN_SESIONES:
        return [{"tipo": "info", "texto": "Todavía hay pocas sesiones. Con 2 o más aparecerán aquí las primeras conclusiones."}]

    # Estilo que mejor le funciona (se compara solo con suficientes datos de cada uno)
    validos = [e for e in por_estilo if e["sesiones"] >= MIN_SESIONES and e["precision"] is not None]
    if len(validos) >= 2:
        mejor = max(validos, key=lambda e: (e["precision"], e["atencion"] or 0))
        peor = min(validos, key=lambda e: (e["precision"], e["atencion"] or 0))
        if mejor["precision"] - peor["precision"] >= 0.1:
            c.append({"tipo": "fortaleza", "texto":
                      f"Aprende mejor con el estilo {NOMBRE_ESTILO.get(mejor['estilo'], mejor['estilo'])}: "
                      f"acierta el {round(mejor['precision'] * 100)} % frente al {round(peor['precision'] * 100)} % "
                      f"con el estilo {NOMBRE_ESTILO.get(peor['estilo'], peor['estilo'])}."})
    elif len(validos) == 1:
        c.append({"tipo": "sugerencia", "texto":
                  "Hasta ahora practicó con un solo estilo. Prueba otro durante unas sesiones para comparar cuál le funciona mejor."})

    # Avance por actividad
    for h in por_habilidad:
        nombre = NOMBRE_HABILIDAD.get(h["habilidad"], h["habilidad"])
        if h["tendencia"] == "sube":
            c.append({"tipo": "fortaleza", "texto": f"{nombre}: va mejorando de una sesión a otra."})
        elif h["tendencia"] == "baja":
            c.append({"tipo": "cuidado", "texto": f"{nombre}: los aciertos bajaron en las últimas sesiones. Puede que el nivel sea alto o que esté cansado; conviene revisarlo con el especialista."})
        elif h["precision"] is not None and h["sesiones"] >= MIN_SESIONES and h["precision"] >= 0.85:
            c.append({"tipo": "fortaleza", "texto": f"{nombre}: lo domina bien ({round(h['precision'] * 100)} % de aciertos). Está listo para retos un poco mayores."})

    # Atención a lo largo de la sesión: ¿a partir de qué minuto baja?
    puntos = [p for p in por_minuto if p["atencion"] is not None]
    if len(puntos) >= 4:
        inicio = _media([p["atencion"] for p in puntos[:2]]) or 0
        for p in puntos[2:]:
            if inicio - p["atencion"] >= 0.15:
                c.append({"tipo": "atencion", "texto":
                          f"Su atención suele bajar a partir del minuto {p['minuto']}. Sesiones más cortas o una pausa en ese momento le pueden ayudar."})
                break

    # Emociones
    total_neg = sum(e["pct"] for e in emociones_tot if e["emocion"] in NEGATIVAS)
    if emociones_tot and total_neg >= 0.25:
        c.append({"tipo": "cuidado", "texto":
                  f"En el {round(total_neg * 100)} % del tiempo con cámara mostró expresiones de malestar. "
                  "Vale la pena conversarlo con el especialista: la expresión de la cara no siempre refleja lo que siente."})
    elif emociones_tot:
        principal = emociones_tot[0]["emocion"]
        c.append({"tipo": "info", "texto": f"La expresión más frecuente durante las sesiones fue de {NOMBRE_EMOCION.get(principal, principal)}."})

    frustradas = sum(1 for s in sesiones if s["frustracion"] > 0)
    if frustradas >= max(2, len(sesiones) // 3):
        c.append({"tipo": "cuidado", "texto":
                  f"Se frustró en {frustradas} de {len(sesiones)} sesiones. El sistema le dio más apoyo visual y pistas; si sigue igual, bajar un nivel puede ayudar."})
    cansadas = sum(1 for s in sesiones if s["cansancio"] > 0)
    if cansadas >= max(2, len(sesiones) // 3):
        c.append({"tipo": "atencion", "texto":
                  f"Mostró cansancio en {cansadas} sesiones. Prueba otro horario (por ejemplo, después de comer algo o antes de la tarde)."})

    # Adaptaciones frecuentes: el sistema tuvo que pasarse a lo visual
    visuales = sum(1 for s in sesiones if "visual" in s["adaptaciones"] and s["estilo"] != "visual")
    if visuales >= MIN_SESIONES:
        c.append({"tipo": "sugerencia", "texto":
                  f"En {visuales} sesiones el sistema tuvo que mostrarle escenas con dibujos para ayudarle. Probar el estilo visual puede funcionarle mejor."})
    # Distracciones: cuántas por sesión y si mejora
    con_dato = [s for s in sesiones if s["atencion"] is not None]
    if len(con_dato) >= MIN_SESIONES:
        media = sum(s["distracciones"] for s in con_dato) / len(con_dato)
        if media >= 3:
            c.append({"tipo": "atencion", "texto":
                      f"Se distrae unas {round(media)} veces por sesión. Sesiones más cortas, un lugar sin ruido "
                      "o el estilo de movimiento pueden ayudarle."})
        elif media <= 1 and len(con_dato) >= 3:
            c.append({"tipo": "fortaleza", "texto": "Casi no se distrae durante las sesiones: mantiene muy bien la atención."})

    # Momento del día en que le va mejor
    franjas = [g for g in _agrupar(sesiones, "franja") if g["sesiones"] >= MIN_SESIONES and g["precision"] is not None]
    if len(franjas) >= 2:
        mejor = max(franjas, key=lambda g: (g["precision"], g["atencion"] or 0))
        peor = min(franjas, key=lambda g: (g["precision"], g["atencion"] or 0))
        if mejor["precision"] - peor["precision"] >= 0.1:
            c.append({"tipo": "sugerencia", "texto":
                      f"Le va mejor {NOMBRE_FRANJA[mejor['franja']]} ({round(mejor['precision'] * 100)} % de aciertos) "
                      f"que {NOMBRE_FRANJA[peor['franja']]} ({round(peor['precision'] * 100)} %)."})

    if sum(s["pistas"] for s in sesiones) >= 3 * len(sesiones):
        c.append({"tipo": "sugerencia", "texto": "Pide muchas pistas. Puede que el nivel actual le quede un poco alto."})
    return c


def momento_oro(sesiones: list[dict], por_minuto: list[dict]) -> dict | None:
    """Cuándo y cuánto rinde mejor: franja del día y duración, según sus propias sesiones.
    Puntaje = 0,6 × aciertos + 0,4 × atención (sin cámara, solo aciertos). Necesita 3 sesiones o más."""
    validas = [s for s in sesiones if s["precision"] is not None and s["duracion_s"] > 30]
    if len(validas) < 3:
        return None

    def puntaje(ss: list[dict]) -> float:
        prec = sum(s["precision"] for s in ss) / len(ss)
        aten = [s["atencion"] for s in ss if s["atencion"] is not None]
        return 0.6 * prec + 0.4 * (sum(aten) / len(aten)) if aten else prec

    franjas: dict[str, list[dict]] = defaultdict(list)
    for s in validas:
        franjas[s["franja"]].append(s)
    candidatas = {k: v for k, v in franjas.items() if len(v) >= 2}
    franja = max(candidatas, key=lambda k: puntaje(candidatas[k])) if candidatas else None

    # Duración: tramo de minutos con mejor puntaje; si la atención cae en un minuto, no pasar de ahí
    tramos = {"corta": [s for s in validas if s["duracion_s"] <= 360],
              "media": [s for s in validas if 360 < s["duracion_s"] <= 720],
              "larga": [s for s in validas if s["duracion_s"] > 720]}
    tramos = {k: v for k, v in tramos.items() if len(v) >= 2}
    minutos = None
    if tramos:
        mejor = max(tramos, key=lambda k: puntaje(tramos[k]))
        durs = sorted(s["duracion_s"] for s in tramos[mejor])
        minutos = max(3, round(durs[len(durs) // 2] / 60))
    puntos = [p for p in por_minuto if p["atencion"] is not None]
    if len(puntos) >= 4:
        inicio = sum(p["atencion"] for p in puntos[:2]) / 2
        caida = next((p["minuto"] for p in puntos[2:] if inicio - p["atencion"] >= 0.15), None)
        if caida is not None:
            minutos = min(minutos or caida, max(3, caida))
    if franja is None and minutos is None:
        return None
    partes = []
    if franja:
        partes.append(NOMBRE_FRANJA[franja])
    if minutos:
        partes.append(f"sesiones de unos {minutos} minutos")
    confianza = "alta" if len(validas) >= 10 else "media" if len(validas) >= 6 else "baja"
    return {"franja": franja, "minutos": minutos, "confianza": confianza, "sesiones": len(validas),
            "texto": "Rinde mejor " + " y con ".join(partes) + "."}


AYUDA = {"visual": "ver la escena con dibujos o fotos", "pista": "recibir pistas", "pausa": "hacer pausas",
         "voz": "escuchar la pregunta", "baja_nivel": "bajar un poco la dificultad"}


def ficha(db: Session, nino_id: str, sesiones: list[dict], por_estilo: list[dict], oro: dict | None) -> dict:
    """«Así aprende»: el perfil vivo del niño en una sola vista (estilo, momento, mundo, niveles y
    qué le ayuda). Todo sale de sus sesiones con reglas simples; nada de IA ni de su condición."""
    mundos = Counter(s["mundo"] for s in sesiones if s.get("mundo"))
    estilos = [e for e in por_estilo if e["sesiones"] >= MIN_SESIONES and e["precision"] is not None]
    mejor = max(estilos, key=lambda e: (e["precision"], e["atencion"] or 0)) if estilos else None
    dominio = db.execute(text("SELECT dominio FROM ninos WHERE id = CAST(:n AS uuid)"), {"n": nino_id}).scalar() or {}
    niveles = {h: int((e or {}).get("nivel", 1)) for h, e in dominio.items()}
    ayudas = []
    for clave, texto in AYUDA.items():
        con = [s for s in sesiones if clave in s["adaptaciones"] and s["precision"] is not None]
        sin = [s for s in sesiones if clave not in s["adaptaciones"] and s["precision"] is not None]
        if len(con) >= MIN_SESIONES and len(sin) >= MIN_SESIONES:
            dif = sum(s["precision"] for s in con) / len(con) - sum(s["precision"] for s in sin) / len(sin)
            if dif >= 0.08:
                ayudas.append(texto)
    con_cam = [s for s in sesiones if s["atencion"] is not None]
    return {
        "estilo": mejor["estilo"] if mejor else None,
        "estilo_precision": mejor["precision"] if mejor else None,
        "momento": oro["texto"] if oro else None,
        "mundo_favorito": mundos.most_common(1)[0][0] if mundos else None,
        "niveles": niveles,
        "le_ayuda": ayudas[:3],
        "distracciones_por_sesion": round(sum(s["distracciones"] for s in con_cam) / len(con_cam), 1) if con_cam else None,
        "sesiones": len(sesiones),
    }


def _notas(db: Session, nino_id: str) -> list[dict]:
    filas = db.execute(
        text("""SELECT n.id::text AS id, n.autor_rol, n.tipo, n.estilo_sugerido, n.texto, n.creado_en,
                       CASE WHEN n.autor_rol = 'especialista' THEN u.email ELSE NULL END AS autor
                FROM notas_aprendizaje n LEFT JOIN usuarios u ON u.id = n.autor_id
                WHERE n.nino_id = CAST(:n AS uuid) ORDER BY n.creado_en DESC LIMIT 50"""),
        {"n": nino_id},
    ).mappings().all()
    return [{**dict(f), "texto": descifrar_o_aviso(f["texto"], nino_id), "autor": str(f["autor"]) if f["autor"] else None}
            for f in filas]


def historial(db: Session, nino_id: str, dias: int) -> dict:
    sesiones = _sesiones(db, nino_id, dias)
    por_habilidad = _agrupar(sesiones, "habilidad")
    por_estilo = _agrupar(sesiones, "estilo")
    emo = emociones.agregado_de(db, nino_id, dias)
    resp = sum(s["respondidas"] for s in sesiones)
    ok = sum(s["correctas"] for s in sesiones)
    return {
        "dias": dias,
        "resumen": {
            "sesiones": len(sesiones), "respondidas": resp, "correctas": ok, "precision": _prec(ok, resp),
            "minutos": round(sum(s["duracion_s"] for s in sesiones) / 60),
            "atencion": emo["atencion_media"],
            "distracciones": sum(s["distracciones"] for s in sesiones),
            "pausas": sum(s["pausas"] for s in sesiones),
        },
        "por_franja": _agrupar(sesiones, "franja"),
        "sesiones": list(reversed(sesiones))[:60],
        "por_habilidad": por_habilidad,
        "por_estilo": por_estilo,
        "emociones": emo["emociones"],
        "por_minuto": emo["por_minuto"],
        "conclusiones": conclusiones(sesiones, por_habilidad, por_estilo, emo["emociones"], emo["por_minuto"]),
        "notas": _notas(db, nino_id),
        "cambios_nivel": niveles.listar(db, nino_id, dias),
        "momento_oro": (oro := momento_oro(sesiones, emo["por_minuto"])),
        "ficha": ficha(db, nino_id, sesiones, por_estilo, oro),
    }


def agregar_nota(db: Session, nino_id: str, autor_id: str, rol: str, datos: dict) -> dict:
    """El texto se guarda cifrado (AES-GCM) y atado al niño: copiado a otro, no se puede leer."""
    fila = db.execute(
        text("""INSERT INTO notas_aprendizaje (nino_id, autor_id, autor_rol, tipo, estilo_sugerido, texto)
                VALUES (CAST(:n AS uuid), CAST(:a AS uuid), :r, :t, :e, :x)
                RETURNING id::text AS id, autor_rol, tipo, estilo_sugerido, texto, creado_en"""),
        {"n": nino_id, "a": autor_id, "r": rol, "t": datos["tipo"], "e": datos.get("estilo_sugerido"),
         "x": cifrar(datos["texto"], nino_id)},
    ).mappings().one()
    db.commit()
    return {**dict(fila), "texto": datos["texto"], "autor": None}


def borrar_nota(db: Session, nino_id: str, nota_id: str, autor_id: str) -> bool:
    """Cada quien borra solo sus propias notas."""
    r = db.execute(
        text("""DELETE FROM notas_aprendizaje WHERE id = CAST(:i AS uuid) AND nino_id = CAST(:n AS uuid)
                AND autor_id = CAST(:a AS uuid)"""),
        {"i": nota_id, "n": nino_id, "a": autor_id},
    )
    db.commit()
    return r.rowcount > 0
