"""«¿Qué estilo de aprendizaje le funciona?»: se responde SIN IA, con los datos reales del niño.

Junta lo que el sistema ya sabe (estilo que mejor le funciona, el que usa ahora y por qué, qué le
ayuda, su mejor momento, niveles y plan del especialista) y sirve para dos cosas:
1. La respuesta escrita al instante (`respuesta`), que ve solo la familia.
2. El bloque anónimo que recibe la IA (`para_ia`): sin nombre, sin condición, sin notas ni
   indicaciones del especialista (van cifradas y son del especialista, no de la IA).
Nunca diagnostica ni etiqueta: los estilos son formas de presentar la misma pregunta.
"""
import re

from sqlalchemy.orm import Session

from app.modules.aprendizaje import adaptativo
from app.modules.aprendizaje import service as aprendizaje
from app.modules.asistente.conocimiento import norm
from app.modules.emociones import service as emociones
from app.modules.preferencias.router import leer as leer_preferencias

DIAS = 30
_PATRON = re.compile(
    r"estilo|aprendi[sz]+aje|aprende mejor|como aprende|forma de aprender|manera de aprender|"
    r"tipo de aprend|se adapta a (el|ella|mi)\b|le funciona mejor|le sirve mas|como le ensen"
)
ESTILO = aprendizaje.NOMBRE_ESTILO
HABILIDAD = aprendizaje.NOMBRE_HABILIDAD
MUNDO_NIVEL = {1: "Jardín", 2: "Montaña", 3: "Espacio"}
MUNDO = {"oceano": "Océano", "granja": "Granja", "frutas": "Frutas", "espacio": "Espacio", "dinos": "Dinosaurios",
         "vehiculos": "Vehículos", "selva": "Selva", "heroes": "Héroes", "deportes": "Deportes"}
DONDE = "Zona de padres → Aprendizaje"
SUGERENCIAS = ("¿Cómo le va esta semana?", "Se frustra con los ejercicios, ¿qué hago?")

GENERAL = (
    "NeuroBridge presenta la misma pregunta de **5 formas**:\n"
    "- **Visual:** escenas con fotos y dibujos para contar.\n"
    "- **Auditivo:** la voz lee la pregunta y las opciones.\n"
    "- **Lectura y escritura:** la operación en palabras y un campo para escribir.\n"
    "- **Movimiento:** tocar cada figura y pausas para moverse.\n"
    "- **Mixto:** un poco de todo; es el punto de partida.\n\n"
    "El sistema compara sus aciertos, su atención y cómo se siente con cada uno. "
    "Elige a tu hijo o hija en el menú «Sobre…» de arriba y te digo cuál le funciona a él o a ella."
)


def es_pregunta(pregunta: str) -> bool:
    return bool(_PATRON.search(norm(pregunta)))


def _pct(x: float | None) -> str:
    return f"{round(x * 100)} %" if x is not None else "sin dato"


def datos(db: Session, padre_id: str, nino: dict) -> dict:
    """Todo lo que el sistema sabe de cómo aprende, de los últimos 30 días. Sin IA."""
    nid = nino["id"]
    sesiones = aprendizaje._sesiones(db, nid, DIAS)
    por_estilo = aprendizaje._agrupar(sesiones, "estilo")
    por_habilidad = aprendizaje._agrupar(sesiones, "habilidad")
    emo = emociones.agregado_de(db, nid, DIAS)
    oro = aprendizaje.momento_oro(sesiones, emo["por_minuto"])
    ficha = aprendizaje.ficha(db, nid, sesiones, por_estilo, oro)
    ajuste = leer_preferencias(db, padre_id).ninos.get(nid)
    rec = adaptativo.recomendar(aprendizaje._sesiones(db, nid, adaptativo.DIAS), nino.get("perfil", "general"),
                                nino.get("edad"), bool(ajuste and ajuste.leer_en_voz))
    from app.modules.planes.router import vigentes  # import tardío: planes importa módulos de sesiones
    planes = vigentes(db, nid)
    auto = bool(ajuste and ajuste.estilo_auto)
    plan_estilo = next((p for p in planes if p.get("estilo")), None)
    if plan_estilo:
        actual, origen = plan_estilo["estilo"], "especialista"
    elif auto:
        actual, origen = rec["estilo"], "sistema"
    else:
        actual, origen = (ajuste.estilo if ajuste else "mixto"), "familia"
    comparables = [e for e in por_estilo if e["sesiones"] >= aprendizaje.MIN_SESIONES and e["precision"] is not None]
    return {
        "nombre": nino["nombre"],
        "sesiones": len(sesiones),
        "comparables": sorted(comparables, key=lambda e: -(e["precision"] or 0)),
        "mejor": ficha["estilo"],
        "mejor_precision": ficha["estilo_precision"],
        "actual": actual,
        "origen": origen,
        "auto": auto,
        "motivo": rec["motivo"] if origen == "sistema" else None,
        "le_ayuda": ficha["le_ayuda"],
        "momento": oro,
        "mundo": MUNDO.get(ficha["mundo_favorito"] or "", None),
        "niveles": ficha["niveles"],
        "distracciones": ficha["distracciones_por_sesion"],
        "por_habilidad": por_habilidad,
        "conclusiones": [c["texto"] for c in aprendizaje.conclusiones(
            sesiones, por_habilidad, por_estilo, emo["emociones"], emo["por_minuto"]) if c["tipo"] != "info"],
        "planes": [p["resumen"] for p in planes],
    }


def _siguiente_paso(d: dict) -> str:
    if d["origen"] == "especialista":
        return "sigan el plan de su especialista; si algo no le funciona, coméntenselo."
    if len(d["comparables"]) < 2:
        if d["auto"]:
            return "sigan practicando: el sistema está probando estilos y elegirá el que mejor le funcione."
        return (f"activa «Que el sistema elija el estilo» en {DONDE}. Probará varios estilos "
                "(2 sesiones cada uno) y se quedará con el que mejor le funcione.")
    if d["mejor"] and d["mejor"] != d["actual"] and not d["auto"]:
        return f"prueben unas sesiones con el estilo {ESTILO.get(d['mejor'], d['mejor'])}. Se cambia en {DONDE}."
    return "sigan así: el sistema lo revisa en cada sesión."


def respuesta(db: Session, padre_id: str, nino: dict) -> str:
    d = datos(db, padre_id, nino)
    nombre = d["nombre"]
    if not d["sesiones"]:
        return (f"**{nombre}** todavía no tiene sesiones en los últimos {DIAS} días, así que aún no sé qué estilo le funciona.\n\n"
                f"**Siguiente paso:** {_siguiente_paso(d)}")

    lineas = [f"**Cómo aprende {nombre}** · últimos {DIAS} días ({d['sesiones']} "
              f"{'sesión' if d['sesiones'] == 1 else 'sesiones'})"]
    comp = d["comparables"]
    if len(comp) >= 2:
        lineas.append(f"- **Le funciona mejor:** estilo {ESTILO.get(d['mejor'], d['mejor'])} "
                      f"({_pct(d['mejor_precision'])} de aciertos).")
        lineas.append("- **Comparación:** " + " · ".join(f"{e['estilo']} {_pct(e['precision'])}" for e in comp[:4]) + ".")
    elif len(comp) == 1:
        lineas.append(f"- **Hasta ahora:** practicó con el estilo {ESTILO.get(comp[0]['estilo'], comp[0]['estilo'])} "
                      f"({_pct(comp[0]['precision'])} de aciertos). Falta compararlo con otro estilo.")
    else:
        lineas.append("- **Aún no hay datos suficientes** para comparar estilos: hacen falta 2 sesiones con cada uno.")

    quien = {"familia": "lo eligió la familia", "sistema": "lo eligió el sistema",
             "especialista": "lo fijó su especialista"}[d["origen"]]
    actual = f"- **Ahora usa:** estilo {ESTILO.get(d['actual'], d['actual'])} ({quien})."
    if d["motivo"]:
        actual += f" {d['motivo']}"
    lineas.append(actual)
    if d["le_ayuda"]:
        lineas.append(f"- **Le ayuda:** {', '.join(d['le_ayuda'])}.")
    if d["momento"]:
        lineas.append(f"- **Mejor momento:** {d['momento']['texto'][0].lower()}{d['momento']['texto'][1:]} "
                      f"(confianza {d['momento']['confianza']}).")
    lineas.append(f"\n**Siguiente paso:** {_siguiente_paso(d)}")
    lineas.append("*Son datos de su práctica, no un diagnóstico.*")
    return "\n".join(lineas)


def para_ia(d: dict) -> str:
    """El mismo perfil, ANÓNIMO, para el modelo. Sin nombre, sin condición, sin notas ni indicaciones."""
    if not d["sesiones"]:
        return f"Cómo aprende: aún no tiene sesiones en los últimos {DIAS} días."
    lineas = [f"Cómo aprende (últimos {DIAS} días, {d['sesiones']} sesiones):"]
    comp = d["comparables"]
    if len(comp) >= 2:
        lineas.append(f"- Estilo que mejor le funciona según sus datos: {d['mejor']} ({_pct(d['mejor_precision'])} de aciertos).")
        lineas.append("- Aciertos por estilo: " + ", ".join(f"{e['estilo']} {_pct(e['precision'])} en {e['sesiones']} sesiones"
                                                             for e in comp) + ".")
    elif len(comp) == 1:
        lineas.append(f"- Solo practicó con el estilo {comp[0]['estilo']} ({_pct(comp[0]['precision'])} de aciertos): "
                      "todavía no se puede decir qué estilo le funciona mejor.")
    else:
        lineas.append("- Todavía no hay datos para comparar estilos (hacen falta 2 sesiones con cada uno).")
    lineas.append(f"- Estilo que usa ahora: {d['actual']} (elegido por {d['origen']}).")
    if d["le_ayuda"]:
        lineas.append(f"- Le ayuda: {', '.join(d['le_ayuda'])}.")
    if d["momento"]:
        lineas.append(f"- Mejor momento: {d['momento']['texto']} (confianza {d['momento']['confianza']}).")
    if d["mundo"]:
        lineas.append(f"- Mundo de fotos favorito: {d['mundo']}.")
    if d["niveles"]:
        lineas.append("- Nivel actual: " + ", ".join(
            f"{HABILIDAD.get(h, h)} {n} de 3 ({MUNDO_NIVEL.get(n, n)})" for h, n in sorted(d["niveles"].items())) + ".")
    for h in d["por_habilidad"]:
        if h["precision"] is not None:
            tend = f", tendencia {h['tendencia']}" if h["tendencia"] else ""
            lineas.append(f"- {HABILIDAD.get(h['habilidad'], h['habilidad'])}: {_pct(h['precision'])} de aciertos "
                          f"en {h['sesiones']} sesiones{tend}.")
    if d["distracciones"] is not None:
        lineas.append(f"- Distracciones por sesión (con cámara): {d['distracciones']:g}.")
    for c in d["conclusiones"][:4]:
        lineas.append(f"- Observación del sistema: {c}")
    for p in d["planes"]:
        lineas.append(f"- Plan vigente de su especialista: {p}.")
    return "\n".join(lineas)
