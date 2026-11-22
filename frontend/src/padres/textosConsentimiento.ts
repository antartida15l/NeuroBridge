export interface TextoConsentimiento {
  titulo: string;
  detalle: string;
}

export const TEXTOS: Record<string, TextoConsentimiento> = {
  terminos: { titulo: "Términos de uso", detalle: "Necesarios para usar la plataforma. Para retirarlos, elimina la cuenta." },
  camara: {
    titulo: "Cámara (atención y expresión)",
    detalle:
      "Con tu permiso, la cámara analiza en el navegador la orientación de la cabeza y la expresión del niño, cada 3 segundos, para: " +
      "avisarle con voz cuando se distrae, ofrecerle un juego para descansar si parece decaído, premiar su concentración y mostrarte en " +
      "la zona de padres cómo va. Las imágenes nunca se guardan ni se envían: solo viajan etiquetas y números. " +
      "Sin este permiso la sesión funciona igual.",
  },
  investigacion: { titulo: "Investigación", detalle: "Permite usar datos anonimizados para mejorar la plataforma." },
  asistente_ia: {
    titulo: "Asistente con IA (opcional)",
    detalle:
      "La guía para padres funciona sin este permiso con respuestas escritas. Si lo activas y el servidor tiene un modelo de IA configurado, " +
      "tu pregunta y un resumen anónimo del reporte (edad aproximada, aciertos, niveles y atención; sin nombre, sin condición y sin correo) " +
      "se envían a ese servicio para responderte mejor. Las preguntas sobre emergencias y sobre diagnósticos nunca se envían. Puedes retirarlo cuando quieras.",
  },
  especialista: {
    titulo: "Compartir con especialistas",
    detalle:
      "Se activa cuando das acceso a un especialista (psicopedagogo, terapeuta, docente). Él solo ve el reporte de ese niño, por el tiempo que elijas (máximo 90 días) y queda registrado. Si lo desactivas aquí, se quitan todos los accesos de inmediato.",
  },
};

/** Un tipo de consentimiento que esta pantalla aún no conoce no debe romperla: se muestra con un texto genérico. */
export function textoDe(tipo: string): TextoConsentimiento {
  return TEXTOS[tipo] ?? { titulo: tipo.replace(/_/g, " "), detalle: "Consulta los detalles con quien administra la plataforma." };
}