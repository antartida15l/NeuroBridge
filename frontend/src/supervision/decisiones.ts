import type { Intervencion } from "../ia/monitor";

/** Qué se le informa al adulto de lo que el sistema decidió hacer (coincide con el servidor). */
export type AccionPadres = "aviso_voz" | "pausa" | "juego" | "premio";

export type Decision =
  | { tipo: "voz"; texto: string; accionPadres: "aviso_voz" }
  | { tipo: "juego"; texto: string; accionPadres: "juego" }
  | { tipo: "pausa"; texto: string; accionPadres: "pausa" };

const VOZ_DISTRAIDO = [
  "¡Mira la pantalla, tú puedes!",
  "Ey, vuelve a mirar la pantalla. ¡Ya casi!",
  "¡Atención a la pantalla! Vamos juntos.",
];
const VOZ_AUSENTE = "¿Sigues ahí? Mira la pantalla para continuar.";

/**
 * Convierte la sugerencia del monitor en una acción concreta para el niño:
 *  - distraído o fuera de cámara → aviso con voz (y texto) para que vuelva a mirar la pantalla;
 *  - malestar → se le ofrece un juego para descansar (nunca se le dice que está «triste»);
 *  - si la señal persiste (el monitor escala a «pausa») → pausa para respirar.
 * `n` rota las frases para que no sean siempre la misma.
 */
export function decidir(iv: Intervencion, n = 0): Decision {
  if (iv.tipo === "pausa") {
    return { tipo: "pausa", texto: "Hagamos una pausa para respirar un momento.", accionPadres: "pausa" };
  }
  if (iv.motivo === "malestar") {
    return { tipo: "juego", texto: "¿Quieres un juego divertido para descansar un momento?", accionPadres: "juego" };
  }
  if (iv.motivo === "ausente") return { tipo: "voz", texto: VOZ_AUSENTE, accionPadres: "aviso_voz" };
  return { tipo: "voz", texto: VOZ_DISTRAIDO[n % VOZ_DISTRAIDO.length], accionPadres: "aviso_voz" };
}