"""Resumen ANÓNIMO del reporte para el modelo de IA. Nunca incluye el nombre, la condición declarada ni el correo."""
from sqlalchemy.orm import Session

from app.modules.reportes import service as reportes
from app.modules.reportes.calculo import _nombre

TENDENCIA = {"mejora": "mejorando", "estable": "estable", "baja": "con notas a la baja", "insuficiente": "aún sin datos suficientes"}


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
    return "\n".join(lineas)