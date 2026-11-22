"""Detección de situaciones de riesgo. Estas preguntas NUNCA se envían a un modelo de IA: se responde
siempre con un texto fijo que orienta a pedir ayuda real."""
import re
import unicodedata


def _norm(t: str) -> str:
    t = unicodedata.normalize("NFD", t.lower())
    return "".join(c for c in t if unicodedata.category(c) != "Mn")


_RIESGO = re.compile(
    r"suicid|quitarse la vida|quitarme la vida|matarse|matarme|quiere morir|quiere morirse|"
    r"no quiere vivir|desea morir|hacerse dano|hacerme dano|se hace dano|me hago dano|se lastima|lastimarse|se hiere|herirse|autolesi|cortarse|cortandose|se corta|"
    r"abuso|abusa|violacion|violar|tocamientos|le pega|me pega|le pegan|maltrat|golpe(a|an|o)\b|"
    r"violencia|amenaza de muerte|sobredosis|envenen|se ahoga|convulsi|desmay|no respira|emergencia"
)

RESPUESTA_EMERGENCIA = (
    "Lo que cuentas es importante y merece atención de personas preparadas, ahora mismo. "
    "NeuroBridge no puede ayudar en una emergencia.\n\n"
    "• Si hay peligro inmediato (una lesión, falta de aire, una convulsión o una amenaza), llama a emergencias "
    "o acude al establecimiento de salud más cercano.\n"
    "• Violencia familiar o sexual (Perú): Línea 100, gratuita.\n"
    "• Salud mental (Perú): Línea 113 del Ministerio de Salud.\n"
    "• Si puedes, no dejes a tu hijo o hija solo y acércate a un familiar o vecino de confianza.\n\n"
    "Cuando pase lo urgente, un profesional (psicólogo, pediatra) podrá acompañarlos mejor que cualquier aplicación."
)


def es_emergencia(pregunta: str) -> bool:
    return bool(_RIESGO.search(_norm(pregunta)))