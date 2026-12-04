"""Respuestas guiadas, escritas a mano. Funcionan sin internet ni modelo de IA.
`producto=True` → habla de cómo funciona NeuroBridge: se responde siempre con este texto (es exacto)."""
import re
import unicodedata
from dataclasses import dataclass


def norm(t: str) -> str:
    t = unicodedata.normalize("NFD", t.lower())
    return "".join(c for c in t if unicodedata.category(c) != "Mn")


@dataclass(frozen=True)
class Tema:
    id: str
    patron: re.Pattern
    respuesta: str
    producto: bool = False
    siguientes: tuple[str, ...] = ()


def _t(id: str, patron: str, respuesta: str, producto: bool = False, siguientes: tuple[str, ...] = ()) -> Tema:
    return Tema(id, re.compile(patron), respuesta.strip(), producto, siguientes)


TEMAS: tuple[Tema, ...] = (
    _t("diagnostico", r"(tiene|sera|es) (autis|tdah|dislexia|discalculia|asperger|retraso)|diagnost|trastorno|padece",
       "No puedo decir si tu hijo o hija tiene o no una condición: NeuroBridge no diagnostica y yo tampoco. "
       "Lo que sí puedes hacer es anotar lo que observas (cuándo se distrae, qué le cuesta, qué le gusta) y llevarlo a "
       "una evaluación con un psicólogo, neuropediatra o el servicio de salud de tu zona. Un especialista puede ver su "
       "reporte si le das acceso desde la pestaña «Especialistas».",
       siguientes=("¿Cómo comparto el reporte con un especialista?",)),
    _t("distrae", r"se distrae|distraid|distraccion|no se concentra|no presta atencion|no atiende|se aburre",
       "Distraerse es normal, sobre todo en sesiones largas. Algunas ideas:\n"
       "• Sesiones cortas (10 a 15 minutos) y a la misma hora, mejor que una larga.\n"
       "• Un lugar tranquilo, sin televisor ni otros aparatos cerca.\n"
       "• Una pausa antes de que se canse: el botón «Necesito una pausa» existe para eso.\n"
       "• Reconoce el esfuerzo («me gustó cómo lo intentaste»), más que el resultado.\n"
       "En el reporte, la sección de atención te muestra en qué momentos bajó. Si te preocupa mucho, coméntalo con un profesional.",
       siguientes=("¿Cuánto tiempo debería jugar al día?", "¿Qué significan los avisos?")),
    _t("tiempo", r"cuanto tiempo|cuantas veces|cuanto debe|cuanto deberia|frecuencia|cada cuanto|horas al dia|minutos",
       "No hay un tiempo mágico, pero suele funcionar mejor practicar poco y seguido: sesiones de 10 a 15 minutos, "
       "3 a 5 veces por semana, que una sesión larga de vez en cuando. Fíjate en cómo termina: si acaba con ganas, "
       "el tiempo es el adecuado; si termina frustrado o cansado, acórtala. Puedes ajustar la duración y las pausas "
       "del perfil en la Zona de padres.",
       siguientes=("Se frustra o se enoja con los ejercicios, ¿qué hago?",)),
    _t("frustra", r"frustr|se enoja|enojo|rabia|llora|berrinche|rabieta|no quiere (jugar|seguir|hacer)|se niega|no quiere practicar",
       "Cuando se frustra, lo primero es bajar la tensión, no insistir:\n"
       "• Pausa corta y respirar juntos (NeuroBridge tiene una pausa de respiración).\n"
       "• Dile lo que ves, con calma: «Veo que este te costó. Es difícil y está bien».\n"
       "• Vuelve a un ejercicio más fácil para que termine con una pequeña victoria.\n"
       "• Evita comparar con otros niños o decir «es fácil».\n"
       "Si la frustración es muy frecuente o intensa, vale la pena hablarlo con un profesional.",
       siguientes=("¿Cómo lo motivo sin presionarlo?",)),
    _t("motivacion", r"motiv|premio|recompensa|animar|ganas|aburr",
       "Lo que más motiva suele ser sentirse capaz: celebra los intentos y el progreso («hoy lo hiciste más rápido que ayer»), "
       "deja que elija la actividad y mantén sesiones cortas. Los premios pequeños y poco frecuentes (una estrella, un abrazo, "
       "elegir una canción) funcionan mejor que premios grandes prometidos de antemano.",
       siguientes=("¿Qué son las estrellas de concentración?",)),
    _t("estrellas", r"estrella|puntos de concentracion|puntos|insignia",
       "Las estrellas premian la concentración: el niño gana una cuando mantiene la atención un buen rato seguido. "
       "Son un reconocimiento aparte: no cambian su nota. La nota se calcula solo con sus aciertos y su progreso.",
       producto=True, siguientes=("¿Cómo se calcula la nota?",)),
    _t("nota", r"\bnota\b|\bnotas\b|calificacion|puntaje|como se calcula|aciertos",
       "La nota (de 0 a 20) se calcula únicamente con los aciertos y el progreso en los ejercicios. Nunca depende de la atención "
       "ni de lo que detecta la cámara. Es una referencia para ver su evolución, no una calificación escolar.",
       producto=True, siguientes=("¿Cómo leo el reporte?",)),
    _t("reporte", r"reporte|informe|como leo|grafico|tendencia|evolucion|avance|progreso",
       "En «Reporte» eliges al niño y el período. Verás cuántas sesiones hizo, sus aciertos y la tendencia (mejora, estable o baja), "
       "el nivel por habilidad y, si usas la cámara, un resumen de atención. Fíjate más en la tendencia de varias semanas que en un día malo: "
       "es normal que haya altibajos. Las recomendaciones del reporte son sugerencias, no diagnósticos.",
       producto=True, siguientes=("¿Qué significan los avisos?",)),
    _t("avisos", r"aviso|alerta|notificacion|que significa|en vivo",
       "Los avisos son observaciones del momento: «se distrajo», «se ofreció un juego de calma», «ganó puntos de concentración». "
       "Se generan con señales aproximadas (hacia dónde mira y su expresión) y pueden equivocarse. No son un diagnóstico: "
       "úsalos para acompañar mejor y para ver en qué momentos necesita una pausa.",
       producto=True, siguientes=("¿Cómo funciona la cámara?",)),
    _t("camara", r"camara|imagen|foto|video|grab|privacidad de la camara",
       "La cámara es opcional. Si la activas en «Consentimientos», se analiza en el navegador la orientación de la cabeza y la "
       "expresión cada 3 segundos. Las imágenes nunca se guardan ni se envían: solo viajan etiquetas y números. El niño no ve la cámara; "
       "tú sí, con tu PIN (el botón del candado). Sin cámara, todo funciona igual. Puedes retirar el permiso cuando quieras.",
       producto=True, siguientes=("¿Qué datos guarda NeuroBridge?",)),
    _t("datos", r"datos|privacidad|seguridad|quien ve|borrar|eliminar|cuenta|guarda",
       "Solo tú ves los datos de tu familia. Nadie más, salvo un especialista al que tú le des acceso (máximo 90 días, y puedes quitarlo). "
       "La condición que declares se guarda cifrada y nunca se muestra al niño. Puedes exportar o borrar todo desde «Mi cuenta»: "
       "el borrado es definitivo.",
       producto=True, siguientes=("¿Cómo comparto el reporte con un especialista?",)),
    _t("especialista", r"especialista|terapeuta|psicolog|docente|profesor|compartir|acceso",
       "Para compartir el reporte: Zona de padres → «Especialistas» → escribe el correo que usa en NeuroBridge, elige qué puede ver y por cuántos días "
       "(máximo 90). Puedes quitarle el acceso cuando quieras y cada consulta queda registrada. Nunca ve las respuestas una por una ni la condición declarada.",
       producto=True),
    _t("pin", r"\bpin\b|olvide mi pin|clave de padres|contrasena",
       "El PIN (4 a 6 números) protege la Zona de padres. Si lo olvidas, puedes crear uno nuevo en «Mi cuenta» confirmando con tu contraseña. "
       "Tras 5 intentos fallidos se bloquea 15 minutos.",
       producto=True),
    _t("habilidades", r"habilidad|suma|resta|silaba|lectura|nivel|dominio|ejercicio",
       "NeuroBridge tiene sumas, restas, sílabas y comprensión de lectura, en 3 niveles. El nivel sube cuando el niño acierta de forma sostenida y "
       "baja con suavidad si le cuesta, para que siempre practique algo alcanzable.",
       producto=True),
    _t("ia", r"inteligencia artificial|\bia\b|chatbot|asistente",
       "Soy la guía de NeuroBridge: respondo dudas sobre cómo usar la plataforma y doy ideas generales para acompañar el aprendizaje. "
       "No diagnostico, no receto y no reemplazo a un profesional. Con el permiso «Asistente con IA», puedo usar un modelo de IA y un resumen "
       "anónimo del reporte (sin nombre ni condición) para responderte mejor.",
       producto=True),
   _t("porque_diagnostico", r"por que no diagnostic|no diagnostica|puede diagnosticar|diagnostican",
       "NeuroBridge no diagnostica porque un diagnóstico solo lo puede dar un profesional de salud tras una evaluación completa. "
       "La condición que el adulto declara solo sirve para elegir ajustes iniciales (duración y pausas), se guarda cifrada y nunca se muestra al niño ni a la IA. "
       "Las alertas se redactan como observaciones («se distrajo un momento»), nunca como etiquetas.",
       producto=True, siguientes=("¿Cómo comparto el reporte con un especialista?",)),
    _t("porque_camara", r"por que (usa|usan|necesita|se usa|piden|pide).{0,20}camara|para que sirve la camara",
       "La cámara existe porque un adulto no puede mirar la pantalla todo el tiempo. Observa, en tu propio equipo, hacia dónde mira y su expresión para ofrecer una pausa "
       "o un recordatorio amable justo cuando hace falta. Es opcional, la imagen nunca se guarda ni se envía, y el niño no la ve.",
       producto=True, siguientes=("¿Qué tan precisa es la cámara?",)),
    _t("precision", r"precis|confiable|se equivoca|que tan bien|exactitud|validad|cientific",
       "Es aproximada. Estima hacia dónde mira la cabeza y la expresión, y puede equivocarse (luz, ángulo, edad). Por eso solo sugiere pausas y avisos suaves y nunca toma "
       "decisiones críticas ni cambia la nota. Antes de un lanzamiento amplio hace falta evaluarla por grupos de edad y hacer un piloto con familias.",
       producto=True),
    _t("adapta", r"como se adapt|adaptativ|sube de nivel|baja de nivel|cambia de nivel|se ajustan los ejercicios",
       "Cada habilidad tiene 3 niveles. Si el niño acierta de forma sostenida, sube; si le cuesta, baja con suavidad. Así practica algo alcanzable: "
       "ni tan fácil que se aburra, ni tan difícil que se frustre.",
       producto=True, siguientes=("¿Cómo se calcula la nota?",)),
    _t("permisos", r"por que (piden|pide|se piden|tantos)|permiso|consentimiento",
       "Se trata de datos de menores, así que cada permiso se explica (qué hace, qué NO hace y por qué), tú decides «Sí» o «No» y queda registrado con fecha y versión. "
       "Así, ante cualquier duda, hay constancia de lo que aceptaste. Puedes cambiarlo cuando quieras en Zona de padres → Permisos; decir «No» no impide usar NeuroBridge.",
       producto=True, siguientes=("¿Qué datos guarda NeuroBridge?",)),
)

SALUDO = re.compile(r"^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|gracias|ok|vale)\b")
RESPUESTA_SALUDO = (
    "¡Hola! Soy la guía de NeuroBridge. Puedo ayudarte con dudas sobre cómo usar la plataforma y con ideas para acompañar a tu hijo o hija. "
    "¿Qué te gustaría saber?"
)
SUGERENCIAS_INICIALES = (
    "¿Cómo le va esta semana?",
    "¿Qué estilo de aprendizaje le funciona?",
    "Se distrae mucho, ¿qué hago?",
    "¿Cuánto tiempo debería jugar al día?",
)
RESPUESTA_GENERICA = (
    "No encontré una respuesta guiada para eso. Puedo ayudarte con: cuánto tiempo practicar, qué hacer si se distrae o se frustra, "
    "cómo motivarlo, cómo leer el reporte, la cámara, la privacidad o cómo compartir con un especialista. "
    "Si es algo sobre su salud o desarrollo, lo mejor es consultarlo con un profesional."
)


def buscar(pregunta: str) -> Tema | None:
    n = norm(pregunta)
    for t in TEMAS:
        if t.patron.search(n):
            return t
    return None


def es_saludo(pregunta: str) -> bool:
    """Solo un saludo suelto («hola», «gracias»): «Hola, ¿cómo le va?» es una pregunta y se responde."""
    n = norm(pregunta).strip()
    return bool(SALUDO.match(n)) and len(n.split()) <= 3