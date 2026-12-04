import base64
import binascii
import logging
from concurrent.futures import ThreadPoolExecutor
from concurrent.futures import TimeoutError as TiempoAgotado
from datetime import date

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.modules.asistente import conocimiento, contexto, perfil, progreso, proveedores, seguridad
from app.modules.consentimientos.service import consentimiento_vigente
from app.modules.ninos import service as ninos

MAX_IMAGEN = 4 * 1024 * 1024
log = logging.getLogger("asistente")
# La IA corre aparte: si tarda más que el límite, el adulto recibe la guía escrita sin esperar.
_IA = ThreadPoolExecutor(max_workers=4, thread_name_prefix="asistente-ia")
SIN_IA_IMAGEN = (
    "Para que pueda mirar una foto necesito la guía con IA: actívala en Zona de padres → Permisos → «Guía con inteligencia artificial». "
    "Mientras tanto, cuéntame con palabras qué ves y te ayudo."
)
SIN_IMAGENES = "Por privacidad, la guía no recibe fotos. Cuéntame con palabras qué ves y te ayudo."


class LimiteDiario(Exception):
    pass


class NinoNoEncontrado(Exception):
    pass


class ImagenInvalida(Exception):
    pass


def _restantes(db: Session, padre_id: str) -> int:
    n = db.execute(
        text("SELECT n FROM asistente_uso WHERE padre_id = CAST(:p AS uuid) AND dia = :d"),
        {"p": padre_id, "d": date.today()},
    ).scalar() or 0
    return max(0, get_settings().asistente_limite_diario - n)


def _consumir(db: Session, padre_id: str) -> None:
    """Suma una pregunta del día de forma atómica; si ya llegó al límite, no suma y avisa."""
    fila = db.execute(
        text("""INSERT INTO asistente_uso (padre_id, dia, n) VALUES (CAST(:p AS uuid), :d, 1)
                ON CONFLICT (padre_id, dia) DO UPDATE SET n = asistente_uso.n + 1
                WHERE asistente_uso.n < :lim
                RETURNING n"""),
        {"p": padre_id, "d": date.today(), "lim": get_settings().asistente_limite_diario},
    ).first()
    db.commit()
    if fila is None:
        raise LimiteDiario()


def _ia_activa(db: Session, padre_id: str) -> bool:
    return proveedores.configurado() and consentimiento_vigente(db, padre_id, "asistente_ia")


def estado(db: Session, padre_id: str) -> dict:
    activa = _ia_activa(db, padre_id)
    return {
        "restantes": _restantes(db, padre_id),
        "limite": get_settings().asistente_limite_diario,
        "ia_disponible": proveedores.configurado(),
        "ia_activada": activa,
        "imagenes": activa and proveedores.acepta_imagenes(),
        "sugerencias": list(conocimiento.SUGERENCIAS_INICIALES),
    }


def _validar_imagen(imagen: dict | None) -> None:
    if not imagen:
        return
    try:
        crudo = base64.b64decode(imagen["datos"], validate=True)
    except (binascii.Error, ValueError):
        raise ImagenInvalida()
    if len(crudo) > MAX_IMAGEN:
        raise ImagenInvalida()


def _con_limite(pregunta: str, resumen: str | None, historial: list[dict], imagen: dict | None) -> str | None:
    """Pregunta a la IA, pero espera como mucho `asistente_espera_max_s`. None = usar la guía escrita."""
    tarea = _IA.submit(proveedores.preguntar_modelo, pregunta, resumen, historial, imagen)
    try:
        return tarea.result(timeout=get_settings().asistente_espera_max_s)
    except TiempoAgotado:
        log.warning("La IA no respondió a tiempo: se usa la guía escrita")
        return None


def preguntar(db: Session, padre_id: str, pregunta: str, nino_id: str | None,
              historial: list[dict] | None = None, imagen: dict | None = None) -> dict:
    pregunta = " ".join(pregunta.split())
    historial = historial or []

    # 1) Riesgo: texto fijo, nada sale a la IA (ni la foto) y no gasta el límite
    if seguridad.es_emergencia(pregunta):
        return {"respuesta": seguridad.RESPUESTA_EMERGENCIA, "origen": "emergencia",
                "restantes": _restantes(db, padre_id), "sugerencias": []}

    _validar_imagen(imagen)
    if nino_id and ninos.obtener(db, padre_id, nino_id) is None:
        raise NinoNoEncontrado()

    _consumir(db, padre_id)
    restantes = lambda: _restantes(db, padre_id)  # noqa: E731

    if imagen and not proveedores.acepta_imagenes():
        return {"respuesta": SIN_IMAGENES, "origen": "guia", "restantes": restantes(), "sugerencias": []}
    if imagen and not _ia_activa(db, padre_id):
        return {"respuesta": SIN_IA_IMAGEN, "origen": "guia", "restantes": restantes(), "sugerencias": []}

    if not imagen and conocimiento.es_saludo(pregunta):
        return {"respuesta": conocimiento.RESPUESTA_SALUDO, "origen": "guia",
                "restantes": restantes(), "sugerencias": list(conocimiento.SUGERENCIAS_INICIALES)}

    # «¿Cómo le va?» y «¿qué estilo le funciona?»: sus datos reales, al instante y sin IA (la IA inventaba
    # estilos que el sistema no había medido). Si la pregunta trae las dos cosas, se responden las dos.
    quiere_progreso = not imagen and progreso.es_pregunta(pregunta)
    quiere_estilo = not imagen and perfil.es_pregunta(pregunta)
    if quiere_progreso or quiere_estilo:
        sugerencias = perfil.SUGERENCIAS if quiere_estilo and not quiere_progreso else progreso.SUGERENCIAS
        if not nino_id:
            texto = perfil.GENERAL if quiere_estilo and not quiere_progreso else progreso.ELEGIR_NINO
            return {"respuesta": texto, "origen": "guia", "restantes": restantes(), "sugerencias": list(sugerencias)}
        partes = []
        if quiere_progreso:
            partes.append(progreso.respuesta(db, padre_id, nino_id))
        if quiere_estilo:
            partes.append(perfil.respuesta(db, padre_id, ninos.obtener(db, padre_id, nino_id)))
        if quiere_progreso and quiere_estilo:
            sugerencias = ("Se distrae mucho, ¿qué hago?", "¿Cuánto tiempo debería jugar al día?")
        return {"respuesta": "\n\n".join(partes), "origen": "datos", "restantes": restantes(),
                "sugerencias": list(sugerencias)}

    tema = None if imagen else conocimiento.buscar(pregunta)

    # 2) Cómo funciona NeuroBridge: siempre la respuesta escrita (es exacta)
    if tema is not None and tema.producto:
        return {"respuesta": tema.respuesta, "origen": "guia", "restantes": restantes(), "sugerencias": list(tema.siguientes)}

    # 3) IA solo con permiso del adulto; los diagnósticos nunca van a la IA
    if _ia_activa(db, padre_id) and (not tema or tema.id != "diagnostico"):
        resumen = contexto.resumen_anonimo(db, padre_id, nino_id) if nino_id else None
        # Aunque el adulto escriba el nombre del niño, a la IA no le llega
        nombres = contexto.nombres_de_la_familia(db, padre_id)
        pregunta_ia = contexto.anonimizar(pregunta, nombres)
        historial_ia = [{**m, "texto": contexto.anonimizar(m["texto"], nombres)} for m in historial]
        texto = _con_limite(pregunta_ia, resumen, historial_ia, imagen)
        if texto:
            return {"respuesta": texto, "origen": "ia", "restantes": restantes(),
                    "sugerencias": list(tema.siguientes) if tema else []}
        if imagen:
            return {"respuesta": "No pude revisar la imagen en este momento. Inténtalo en un rato o descríbeme lo que ves.",
                    "origen": "guia", "restantes": restantes(), "sugerencias": []}

    # 4) Guía escrita
    if tema is not None:
        return {"respuesta": tema.respuesta, "origen": "guia", "restantes": restantes(), "sugerencias": list(tema.siguientes)}
    return {"respuesta": conocimiento.RESPUESTA_GENERICA, "origen": "guia", "restantes": restantes(),
            "sugerencias": list(conocimiento.SUGERENCIAS_INICIALES)}
