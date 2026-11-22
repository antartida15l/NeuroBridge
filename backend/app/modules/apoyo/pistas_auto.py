"""Pistas ESPECÍFICAS para cada ejercicio del banco (seeds/generar.py), calculadas a partir del enunciado.

No hace falta recargar los ejercicios: funciona con los que ya están en la base.
Reglas: nunca dicen la respuesta. La pista 1 da una estrategia; la 2, un paso más concreto.
Si el equipo escribió una pista a mano (panel de administración), esa tiene prioridad.
"""
import re

_SUMA = re.compile(r"^\s*(\d+)\s*\+\s*(\d+)\s*=")
_RESTA = re.compile(r"^\s*(\d+)\s*[−\-]\s*(\d+)\s*=")
_PALABRA = re.compile(r"«([^»]+)»")


def _suma(a: int, b: int) -> tuple[str, str]:
    mayor, menor = max(a, b), min(a, b)
    if a + b <= 10:
        return (f"Empieza en el número más grande, {mayor}, y cuenta {menor} más hacia adelante.",
                f"Levanta {mayor} dedos y luego {menor} más. Cuenta todos los dedos levantados.")
    if a < 10 and b < 10 or a + b <= 20:
        falta = 10 - mayor if mayor < 10 else 0
        if falta:
            return (f"Primero completa el 10: a {mayor} le faltan {falta} para llegar a 10.",
                    f"{mayor} + {falta} = 10. Ahora súmale los {menor - falta} que te quedaban.")
        return (f"Separa {mayor} en 10 y {mayor - 10}. Primero suma {mayor - 10} + {menor}.",
                f"Lo que te dio, súmale 10.")
    ua, ub = a % 10, b % 10
    if ua + ub >= 10:
        return (f"Empieza por las unidades: {ua} + {ub}. Si pasa de 9, escribes las unidades y «llevas» 1 a las decenas.",
                f"{ua} + {ub} = {ua + ub}. Escribe {(ua + ub) % 10} y lleva 1. Ahora suma las decenas: {a // 10} + {b // 10} + 1.")
    return (f"Suma primero las unidades ({ua} + {ub}) y después las decenas ({a // 10} + {b // 10}).",
            f"Unidades: {ua} + {ub}. Decenas: {a // 10} + {b // 10}. Junta los dos resultados.")


def _resta(a: int, b: int) -> tuple[str, str]:
    if a <= 10:
        return (f"Empieza en {a} y cuenta {b} hacia atrás. Lo que queda es la respuesta.",
                f"Levanta {a} dedos y baja {b}. Cuenta los que siguen levantados.")
    if a <= 20:
        hasta10 = a - 10
        if b == 10:
            return ("Quitar 10 es fácil: el número pierde su decena y quedan solo las unidades.",
                    f"Mira el {a}: tapa el 1 de adelante con tu dedo. ¿Qué número ves?")
        if b == hasta10:
            return (f"Fíjate: le quitas exactamente las unidades de {a}.",
                    "Si le quitas todas las unidades, ¿qué número redondo queda?")
        if b > hasta10 > 0:
            resto = b - hasta10
            dice = f"los {resto} que faltan" if resto != 10 - resto else "lo que te faltaba"
            return (f"Baja primero hasta el 10 quitando {hasta10}.",
                    f"Ya llegaste al 10. Ahora quítale {dice}.")
        return (f"Empieza en {a} y cuenta {b} hacia atrás despacio.",
                f"Separa {a} en 10 y {a - 10}. Quita {b} de las unidades y suma el 10.")
    ua, ub = a % 10, b % 10
    if ua < ub:
        return (f"Mira las unidades: a {ua} no le puedes quitar {ub}. Pide prestada una decena: ahora tienes {ua + 10}.",
                f"{ua + 10} − {ub} en las unidades. En las decenas quedó {a // 10 - 1} (prestaste 1): {a // 10 - 1} − {b // 10}.")
    return (f"Resta primero las unidades ({ua} − {ub}) y después las decenas ({a // 10} − {b // 10}).",
            f"Unidades: {ua} − {ub}. Decenas: {a // 10} − {b // 10}. Junta los dos resultados.")


def _silabas(enunciado: str) -> tuple[str, str]:
    m = _PALABRA.search(enunciado)
    p = m.group(1) if m else "la palabra"
    if "empieza" in enunciado:
        return (f"Di «{p}» despacio y escucha el PRIMER golpe de voz.",
                f"Aplaude al decir «{p}». Quédate solo con el primer aplauso: esa es la sílaba.")
    if "termina" in enunciado:
        return (f"Di «{p}» despacio y escucha el ÚLTIMO golpe de voz.",
                f"Aplaude al decir «{p}». Quédate con el último aplauso: esa es la sílaba.")
    return (f"Di «{p}» despacio y aplaude una vez por cada golpe de voz.",
            "Pon la mano bajo tu barbilla y di la palabra: cada vez que baja la barbilla es una sílaba.")


def _comprension(enunciado: str) -> tuple[str, str]:
    if "justo después" in enunciado:
        return ("Busca en la historia lo que la pregunta nombra y lee la oración que viene JUSTO después.",
                "Fíjate en las palabras «Primero», «Luego» y «Después»: te dicen el orden.")
    if "color" in enunciado:
        m = re.search(r"de (\w+)\?$", enunciado.strip())
        quien = m.group(1) if m else "esa persona"
        return (f"Busca en el texto dónde aparece {quien} y mira el color que va con su objeto.",
                f"Hay dos personas. Lee solo la oración que empieza con «{quien}».")
    m = re.search(r"^(\w+) tiene", enunciado.strip())
    quien = m.group(1) if m else "la persona"
    return (f"Vuelve a leer la oración: lo que viene después de «{quien} tiene» es la respuesta.",
            "Busca en las respuestas la misma palabra que está en la oración.")


def general(habilidad: str) -> str:
    if "suma" in habilidad:
        return "Cuenta hacia adelante desde el número más grande. Puedes usar tus dedos."
    if "resta" in habilidad:
        return "Cuenta hacia atrás. Lo que queda es la respuesta."
    if "silaba" in habilidad:
        return "Di la palabra despacio y aplaude en cada golpe de voz."
    return "Lee la pregunta otra vez, despacio. Piensa qué te pide antes de elegir."


def pistas_para(habilidad: str, enunciado: str) -> tuple[str, str]:
    """(pista1, pista2) específicas para el ejercicio; si no se reconoce, la general."""
    habilidad, enunciado = habilidad or "", enunciado or ""
    try:
        if "suma" in habilidad and (m := _SUMA.search(enunciado)):
            return _suma(int(m.group(1)), int(m.group(2)))
        if "resta" in habilidad and (m := _RESTA.search(enunciado)):
            return _resta(int(m.group(1)), int(m.group(2)))
        if "silaba" in habilidad:
            return _silabas(enunciado)
        if "comprension" in habilidad or "lectura" in habilidad:
            return _comprension(enunciado)
    except (ValueError, IndexError):
        pass
    g = general(habilidad)
    return g, g
