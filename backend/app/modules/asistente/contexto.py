"""Resumen ANÓNIMO del reporte para el modelo de IA. Nunca incluye el nombre, la condición declarada ni el correo."""
import re
import unicodedata

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.modules.asistente import perfil
from app.modules.ninos import service as ninos
from app.modules.reportes import service as reportes
from app.modules.reportes.calculo import _nombre

TENDENCIA = {"mejora": "mejorando", "estable": "estable", "baja": "con notas a la baja", "insuficiente": "aún sin datos suficientes"}


SUSTITUTO = "mi hijo o hija"
_VOCALES = {"a": "aáàä", "e": "eéèë", "i": "iíìï", "o": "oóòö", "u": "uúùü", "n": "nñ"}


def _patron(palabra: str) -> str:
    """La palabra, sin importar mayúsculas ni tildes (Lucía = lucia = LUCIA)."""
    palabra = "".join(c for c in unicodedata.normalize("NFD", palabra) if not unicodedata.combining(c))
    return "".join(f"[{_VOCALES[c]}]" if c in _VOCALES else re.escape(c) for c in palabra.lower())


def nombres_de_la_familia(db: Session, padre_id: str) -> list[str]:
    filas = db.execute(text("SELECT nombre FROM ninos WHERE padre_id = CAST(:p AS uuid)"), {"p": padre_id}).scalars()
    return [n for n in filas if n]


def anonimizar(texto_: str, nombres: list[str]) -> str:
    """Quita de un texto libre los nombres de los niños de la familia antes de enviarlo a la IA.
    Se borra el nombre completo y cada parte de 3 letras o más (así «Luis» cae aunque el perfil sea «Luis Ángel»)."""
    partes: set[str] = set()
    for nombre in nombres:
        limpio = " ".join(nombre.split())
        if limpio:
            partes.add(limpio)
            partes.update(p for p in limpio.split(" ") if len(p) >= 3)
    for p in sorted(partes, key=len, reverse=True):  # primero el nombre completo
        patron = r"(?<![\wáéíóúüñ])" + _patron(p).replace(r"\ ", r"\s+") + r"(?![\wáéíóúüñ])"
        texto_ = re.sub(patron, SUSTITUTO, texto_, flags=re.IGNORECASE)
    return texto_


def _rango_edad(edad: int) -> str:
    if edad <= 5: return "3 a 5 años"
    if edad <= 8: return "6 a 8 años"
    if edad <= 11: return "9 a 11 años"
    return "12 años o más"


def resumen_anonimo(db: Session, padre_id: str, nino_id: str, dias: int = 30) -> str | None:
    r = reportes.reporte_para_padre(db, padre_id, nino_id, dias)
    if r is None:
        return None
    res = r["resumen"]
    lineas = [
        f"Edad del niño o niña: {_rango_edad(r['nino']['edad'])}.",
        f"Período: últimos {dias} días. Sesiones: {res['sesiones']}. Minutos jugados: {res['minutos']}.",
    ]
    if res["sesiones"]:
        if res["nota_media"] is not None:
            lineas.append(f"Nota media (de 0 a 20, calculada solo con aciertos): {res['nota_media']}.")
        if res["aciertos_pct"] is not None:
            lineas.append(f"Aciertos: {round(res['aciertos_pct'])} %.")
        lineas.append(f"Tendencia: {TENDENCIA.get(res['tendencia'], res['tendencia'])}.")
        for h in r["habilidades"]:
            lineas.append(f"- {_nombre(h['habilidad'])}: nivel {h['nivel']} de 3, dominio {round(h['dominio'] * 100)} %, {h['sesiones']} sesiones.")
    a = r.get("atencion")
    if a and a["sesiones_con_camara"]:
        if a["atencion_media"] is not None:
            lineas.append(f"Atención media aproximada (orientación de la cabeza): {round(a['atencion_media'] * 100)} %.")
        lineas.append(f"Expresiones de malestar: {round(a['pct_malestar'] * 100)} % de las lecturas. Avisos: {a['avisos']}. Pausas sugeridas: {a['pausas_sugeridas']}.")
    # La semana, igual que la respuesta escrita «¿cómo le va?»: así la IA no contradice a la guía
    r7 = reportes.reporte_para_padre(db, padre_id, nino_id, 7)
    if r7 and r7["resumen"]["sesiones"]:
        s7 = r7["resumen"]
        nota7 = f", nota media {s7['nota_media']}" if s7["nota_media"] is not None else ""
        lineas.append(f"Últimos 7 días: {s7['sesiones']} sesiones, {s7['minutos']} minutos{nota7}.")
    nino = ninos.obtener(db, padre_id, nino_id)
    if nino:
        lineas.append(perfil.para_ia(perfil.datos(db, padre_id, nino)))
    return "\n".join(lineas)