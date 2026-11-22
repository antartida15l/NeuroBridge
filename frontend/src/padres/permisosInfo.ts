import type { Consentimiento } from "../api/tipos";
import type { NombreIcono } from "../marca/Iconos";

export interface InfoPermiso {
  tipo: Consentimiento["tipo"] | "asistente_ia" | "llamadas" | "video_en_vivo";
  icono: NombreIcono;
  color: "azul" | "turquesa" | "sol" | "violeta";
  titulo: string;
  corto: string;
  resumen: string;
  hace: string[];
  noHace: string[];
  porque: string;
  /** Los términos son indispensables; los demás son opcionales, pero la decisión (sí o no) es obligatoria. */
  obligatorio?: boolean;
  /** Se decide al entrar por primera vez. «especialista» se activa solo cuando compartes con alguien. */
  decisionInicial: boolean;
}

export const PERMISOS: InfoPermiso[] = [
  {
    tipo: "terminos",
    icono: "documento",
    color: "azul",
    titulo: "Términos de uso y datos",
    corto: "Términos",
    resumen: "Las reglas para usar NeuroBridge y cómo cuidamos la información de tu hijo o hija.",
    hace: [
      "Guarda sus respuestas y su progreso para armar el reporte",
      "Te deja exportar o borrar todo cuando quieras",
      "Guarda cifrada la condición que declares, solo para elegir sus ajustes",
    ],
    noHace: [
      "No vende ni cede datos para publicidad",
      "No muestra la condición a nadie, tampoco al niño",
      "No diagnostica",
    ],
    porque:
      "Es la base para usar la plataforma con información de un menor, por eso es obligatorio. Los textos legales están en revisión por un abogado antes del lanzamiento.",
    obligatorio: true,
    decisionInicial: false,
  },
  {
    tipo: "camara",
    icono: "camara",
    color: "turquesa",
    titulo: "Cámara para cuidar su atención",
    corto: "Cámara",
    resumen: "Ayuda a saber cuándo tu hijo o hija necesita una pausa, sin que tengas que vigilar todo el tiempo.",
    hace: [
      "Observa, en tu propio equipo, hacia dónde mira y su expresión, cada 3 segundos",
      "Le recuerda con voz amable que mire la pantalla si se distrae",
      "Le ofrece un juego para descansar si parece decaído",
      "Te muestra cómo va, en la Zona de padres, con tu PIN",
    ],
    noHace: [
      "No guarda fotos ni videos",
      "No envía imágenes por internet: solo números y etiquetas",
      "El niño no ve la cámara; solo tú, con tu PIN",
      "No cambia su nota",
    ],
    porque:
      "Los niños que necesitan apoyo suelen requerir pausas y recordatorios a tiempo. La cámara permite ofrecerlos justo cuando hacen falta. Sin ella, todo funciona igual.",
    decisionInicial: true,
  },
  {
    tipo: "investigacion",
    icono: "investigacion",
    color: "violeta",
    titulo: "Ayudar a mejorar NeuroBridge",
    corto: "Investigación",
    resumen: "Permite usar resultados anónimos para comprobar si los ejercicios realmente ayudan a aprender.",
    hace: [
      "Usa resultados sin nombre, sin correo y sin condición",
      "Sirve para mejorar los ejercicios y evaluar la plataforma",
    ],
    noHace: [
      "No se comparte con empresas ni con publicidad",
      "No cambia lo que ves ni lo que recibe tu hijo o hija",
    ],
    porque:
      "Para saber si una herramienta educativa funciona hay que revisar resultados de muchas familias en conjunto. Es totalmente voluntario.",
    decisionInicial: true,
  },
  {
    tipo: "asistente_ia",
    icono: "chispa",
    color: "violeta",
    titulo: "Guía con inteligencia artificial",
    corto: "Guía con IA",
    resumen: "La guía responde con textos escritos. Con IA (Google Gemini) contesta dudas abiertas y puede mirar fotos que tú envíes.",
    hace: [
      "Envía tu pregunta a un servicio de IA externo (Google Gemini) para responderte mejor",
      "Incluye solo un resumen anónimo del reporte: edad aproximada, aciertos y niveles",
      "Si adjuntas una foto (por ejemplo, de una tarea), esa foto se envía para analizarla",
    ],
    noHace: [
      "No envía nombre, condición ni correo",
      "No envía preguntas sobre emergencias o diagnósticos: esas nunca salen",
      "No guarda tus preguntas ni tus fotos en NeuroBridge",
      "No diagnostica ni receta",
    ],
    porque:
      "Las respuestas escritas cubren lo básico sin internet. La IA es un extra para preguntas distintas y para revisar tareas en foto. No subas fotos con la cara o el nombre de tu hijo o hija.",
    decisionInicial: true,
  },
  {
    tipo: "video_en_vivo",
    icono: "ojo",
    color: "violeta",
    titulo: "Ver la cámara en vivo desde la zona de padres",
    corto: "Cámara en vivo",
    resumen: "Te deja ver a tu hijo o hija en tiempo real mientras juega, desde otro celular o computadora, junto con su atención y su expresión.",
    hace: [
      "Muestra el video solo cuando tú lo pides con tu PIN, y solo mientras está jugando",
      "El video va directo de su dispositivo al tuyo, sin pasar por el servidor de NeuroBridge",
      "Tu hijo o hija ve un aviso: «Tu familia te está acompañando»",
      "Puedes mandarle frases de ánimo que se leen en voz alta en su pantalla",
      "Cada vista dura como máximo 10 minutos y queda en un registro (sin imágenes)",
    ],
    noHace: [
      "No graba ni guarda imágenes ni video",
      "No envía su micrófono: solo la imagen",
      "No funciona si la cámara del juego está desactivada",
      "No deja que otras personas o especialistas lo vean",
    ],
    porque:
      "Algunas familias quieren acompañar sin estar al lado (por ejemplo, desde otra habitación). Es opcional y necesita también el permiso de Cámara. La atención y la expresión son estimaciones, no diagnósticos.",
    decisionInicial: true,
  },
  {
    tipo: "llamadas",
    icono: "video",
    color: "turquesa",
    titulo: "Llamadas y videollamadas con especialistas",
    corto: "Llamadas",
    resumen: "Permite que tú y el especialista que elegiste hablen por voz o por video desde NeuroBridge.",
    hace: [
      "Abre una sala privada de Jitsi Meet solo para cada cita, que confirman las dos partes",
      "Funciona solo con especialistas a los que tú diste acceso, y mientras ese acceso siga vigente",
      "Puedes elegir llamada de voz (sin cámara) o videollamada",
    ],
    noHace: [
      "No graba las llamadas",
      "No envía a Jitsi el nombre de tu hijo ni tu correo",
      "No abre ninguna llamada sin que tú la confirmes",
    ],
    porque:
      "Hablar con el especialista ayuda a entender sus recomendaciones. La llamada pasa por los servidores de Jitsi Meet (un servicio externo gratuito); por eso te pedimos permiso. Sin él, igual puedes usar mensajes o un enlace de Meet o Zoom.",
    decisionInicial: true,
  },
  {
    tipo: "especialista",
    icono: "especialista",
    color: "sol",
    titulo: "Compartir con especialistas",
    corto: "Especialistas",
    resumen: "Se usa cuando le das acceso al reporte a un terapeuta, psicopedagogo o docente.",
    hace: [
      "Permite que un especialista vea el reporte resumido de ese niño",
      "Dura el tiempo que elijas (máximo 90 días) y puedes quitarlo cuando quieras",
      "Cada consulta queda registrada",
    ],
    noHace: [
      "No ve las respuestas una por una",
      "No ve la condición declarada",
      "Si lo desactivas aquí, todos los accesos se quitan al instante",
    ],
    porque:
      "Muchos niños tienen un profesional que los acompaña. Compartir un resumen ayuda a coordinarse contigo, siempre bajo tu control.",
    decisionInicial: false,
  },
];

export const infoDe = (tipo: string): InfoPermiso | undefined => PERMISOS.find((p) => p.tipo === tipo);
