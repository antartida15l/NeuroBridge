/** Preguntas frecuentes: explican POR QUÉ NeuroBridge funciona como funciona. Son honestas sobre sus límites. */
export interface Pregunta {
  q: string;
  a: string[];
}

export const PREGUNTAS: Pregunta[] = [
  {
    q: "¿Para quién es NeuroBridge y qué problema resuelve?",
    a: [
      "Para niños que necesitan apoyo al aprender (por ejemplo, para mantener la atención o avanzar a su ritmo) y para las familias que los acompañan en casa.",
      "Resuelve tres cosas: practicar con ejercicios que se ajustan a cada niño, darle una pausa o ánimo justo cuando lo necesita, y darle al adulto un reporte claro de cómo va.",
    ],
  },
  {
    q: "¿Por qué usa la cámara?",
    a: [
      "Un adulto no puede mirar la pantalla todo el tiempo. La cámara observa, en el propio equipo, hacia dónde mira y su expresión, para ofrecer una pausa o un recordatorio amable en el momento justo.",
      "Es opcional: sin cámara todo funciona igual. Y la imagen nunca se guarda ni se envía; solo se calculan números y etiquetas.",
    ],
  },
  {
    q: "¿Por qué el niño no ve la cámara?",
    a: [
      "Ver su propia cara puede distraerlo o hacerlo sentir vigilado. Por eso la cámara es invisible para él. El adulto la ve con su PIN (el botón del candado) y el niño no puede abrir ese panel.",
    ],
  },
  {
    q: "¿Por qué hay un PIN para los padres?",
    a: [
      "Porque la Zona de padres muestra información sensible (reportes, permisos, cámara). El PIN evita que un niño entre solo; se bloquea tras 5 intentos fallidos y la zona se cierra sola a los pocos minutos.",
    ],
  },
  {
    q: "¿Por qué se piden tantos permisos y por qué hay que elegir «Sí» o «No»?",
    a: [
      "Se trata de datos de menores. Cada permiso se explica (qué hace, qué NO hace y por qué), el adulto decide y queda registrado con fecha y versión. Así, ante cualquier duda o problema, hay constancia de lo que se aceptó.",
      "Decir «No» a un permiso opcional no impide usar NeuroBridge.",
    ],
  },
  {
    q: "¿Por qué la nota no depende de la atención?",
    a: [
      "Porque la atención se estima con señales aproximadas y sería injusto castigar a un niño por una lectura imperfecta. La nota (0 a 20) se calcula solo con aciertos y progreso. La atención solo sirve para ofrecer pausas y para el reporte.",
    ],
  },
  {
    q: "¿Por qué NeuroBridge no diagnostica?",
    a: [
      "Un diagnóstico solo lo puede dar un profesional de salud con una evaluación completa. La condición que el adulto declara se usa únicamente para elegir ajustes iniciales (duración, pausas), se guarda cifrada y nunca se muestra al niño ni a la IA.",
      "Las alertas se redactan como observaciones («se distrajo un momento»), nunca como etiquetas.",
    ],
  },
  {
    q: "¿Cómo se adaptan los ejercicios?",
    a: [
      "Hay tres niveles por habilidad. Si el niño acierta de forma sostenida, sube de nivel; si le cuesta, baja con suavidad. El objetivo es que practique algo alcanzable: ni tan fácil que se aburra, ni tan difícil que se frustre.",
    ],
  },
  {
    q: "¿Por qué sesiones cortas y con pausas?",
    a: [
      "Practicar poco y seguido suele funcionar mejor que sesiones largas, y las pausas ayudan a no llegar a la frustración. Por eso la duración y las pausas se ajustan al perfil, y el niño siempre puede pedir una pausa.",
    ],
  },
  {
    q: "¿Qué pasa con los datos de mi familia?",
    a: [
      "Cada consulta está limitada a tu familia: nadie más puede verlos. El detalle fino de las sesiones se borra a los 12 meses y se conserva solo el resumen. Puedes exportar o borrar todo (el borrado es definitivo). Un especialista solo ve lo que tú compartes, por máximo 90 días.",
    ],
  },
  {
    q: "¿Qué tan precisa es la cámara?",
    a: [
      "Es aproximada: estima hacia dónde mira la cabeza y la expresión, y puede equivocarse (iluminación, ángulo, edad). Por eso el sistema solo sugiere pausas y avisos suaves, nunca toma decisiones críticas.",
      "Antes de un lanzamiento amplio hace falta evaluarla por grupos de edad y hacer un piloto con familias.",
    ],
  },
  {
    q: "¿Quién revisa los ejercicios?",
    a: [
      "Un ejercicio solo llega a los niños cuando un docente lo revisa y un administrador lo activa; queda registrado quién lo hizo. Los ejercicios nuevos nacen como borrador.",
    ],
  },
  {
    q: "¿La guía usa inteligencia artificial?",
    a: [
      "Solo si el adulto lo permite en Permisos. Sin ese permiso responde con textos escritos, sin internet. Con permiso usa Google Gemini: recibe la pregunta y un resumen anónimo (sin nombre, condición ni correo) y puede revisar una foto que el adulto envíe, por ejemplo de una tarea.",
      "Las preguntas sobre emergencias o diagnósticos nunca se envían. NeuroBridge no guarda las preguntas ni las fotos, y hay un límite de preguntas por día.",
    ],
  },
];
