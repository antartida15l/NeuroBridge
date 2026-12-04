"""«¿Cómo le va?»: se responde SIN IA, con los datos reales del niño de los últimos 7 días.
Los datos salen del módulo de reportes (no se repite SQL). Es una lectura de datos, no una evaluación:
nunca diagnostica ni etiqueta."""
import re

from sqlalchemy.orm import Session

from app.modules.asistente.conocimiento import norm
from app.modules.reportes import service as reportes
from app.modules.reportes.calculo import NOTA_BAJA, SESIONES_MIN_POR_SEMANA, _nombre

DIAS = 7
_PATRON = re.compile(r"\bcomo (le )?va\b|\bcomo le fue\b|\bavances?\b|\bprogreso\b|\bcomo esta (mi )?(hij|nin|peque)")

ELEGIR_NINO = ("Para contarte cómo le va, primero elige a tu hijo o hija en el menú «Sobre…» de arriba "
               "y vuelve a preguntarme.")
SUGERENCIAS = ("¿Qué estilo de aprendizaje le funciona?", "¿Qué hago si se distrae?")
# Diferencia mínima de nota (0 a 20) para decir que algo «le cuesta más». Por debajo, le va parecido.
DIFERENCIA_NOTA = 1.5

_TENDENCIA = {
    "mejora": "sus notas van mejorando",
    "estable": "sus notas se mantienen estables",
    "baja": "sus notas bajaron un poco (los altibajos son normales)",
    "insuficiente": "todavía son pocas sesiones para ver una tendencia",
}


def es_pregunta(pregunta: str) -> bool:
    return bool(_PATRON.search(norm(pregunta)))


def _plural(n: int, singular: str, plural: str) -> str:
    return f"{n} {singular if n == 1 else plural}"


def _consejo(res: dict, fuerte: dict | None, cuesta: dict | None) -> str:
    if res["tendencia"] == "baja" or (res["nota_media"] is not None and res["nota_media"] < NOTA_BAJA):
        tema = f"de {_nombre(cuesta['habilidad'])} " if cuesta else ""
        return (f"Acompáñale en la próxima sesión y empiecen con ejercicios {tema}más sencillos. "
                "Terminen con algo que ya le sale bien, para que se quede con la sensación de logro.")
    if res["sesiones"] < SESIONES_MIN_POR_SEMANA:
        return "Intenten 2 o 3 sesiones cortas por semana, a la misma hora: la regularidad ayuda más que las sesiones largas."
    if fuerte and cuesta:
        return (f"Alternen: unos minutos de {_nombre(cuesta['habilidad'])} y luego {_nombre(fuerte['habilidad'])}, "
                "que le da seguridad.")
    return "Reconoce su esfuerzo con algo concreto, por ejemplo: «hoy practicaste sin rendirte aunque costaba»."


def respuesta(db: Session, padre_id: str, nino_id: str) -> str:
    r = reportes.reporte_para_padre(db, padre_id, nino_id, DIAS)
    if r is None:
        return ELEGIR_NINO
    nombre, res = r["nino"]["nombre"], r["resumen"]

    if not res["sesiones"]:
        return (f"{nombre} no hizo sesiones en los últimos {DIAS} días. ¡Es un buen momento para empezar! "
                "Una sesión corta de 10 minutos basta: elijan juntos una actividad que le guste y celebren el intento.")

    lineas = [f"**Así le fue a {nombre}** · últimos {DIAS} días",
              f"- {_plural(res['sesiones'], 'sesión', 'sesiones')}, {_plural(res['minutos'], 'minuto', 'minutos')} en total."]
    if res["nota_media"] is not None:
        lineas.append(f"- **Nota media:** {res['nota_media']:g} de 20; "
                      f"{_TENDENCIA.get(res['tendencia'], res['tendencia'])}.")

    practicadas = sorted((h for h in r["habilidades"] if h["sesiones"] and h["nota_media"] is not None),
                         key=lambda h: (h["nota_media"], h["dominio"]))
    fuerte = practicadas[-1] if practicadas else None
    cuesta = practicadas[0] if len(practicadas) >= 2 else None
    if fuerte and cuesta and fuerte["nota_media"] - cuesta["nota_media"] >= DIFERENCIA_NOTA:
        lineas.append(f"- **Donde mejor le va:** {_nombre(fuerte['habilidad'])} (nota {fuerte['nota_media']:g}).")
        lineas.append(f"- **Lo que más le cuesta:** {_nombre(cuesta['habilidad'])} (nota {cuesta['nota_media']:g}).")
    elif fuerte and cuesta:
        lineas.append("- **Le va parecido en todo:** " + ", ".join(
            f"{_nombre(h['habilidad'])} {h['nota_media']:g}" for h in reversed(practicadas)) + ".")
        cuesta = None  # sin una diferencia clara, el consejo no habla de «lo que le cuesta»
    elif fuerte:
        lineas.append(f"- Practicó {_nombre(fuerte['habilidad'])} (nota {fuerte['nota_media']:g}).")

    a = r.get("atencion")
    if a and a["sesiones_con_camara"]:
        lineas.append(f"- **Con la cámara** ({_plural(a['sesiones_con_camara'], 'sesión', 'sesiones')}): "
                      f"{_plural(a['avisos'], 'aviso', 'avisos')} y "
                      f"{_plural(a['pausas_sugeridas'], 'pausa sugerida', 'pausas sugeridas')}.")

    lineas.append(f"\n**Consejo:** {_consejo(res, fuerte, cuesta)}")
    lineas.append("*Son datos orientativos de la práctica, no una evaluación.*")
    return "\n".join(lineas)
