export const EMOJI_EMOCION: Record<string, string> = {
  neutral: "😐", feliz: "😊", triste: "😢", enojo: "😠", miedo: "😨", sorpresa: "😮", asco: "🤢", desprecio: "😒",
};

/** Palabras para el adulto. Describen una expresión, no una emoción confirmada. */
export const PALABRA_EMOCION: Record<string, string> = {
  neutral: "tranquila", feliz: "contenta", triste: "triste", enojo: "de enojo", miedo: "de susto",
  sorpresa: "de sorpresa", asco: "de asco", desprecio: "de desagrado",
};

export function expresion(emocion: string | null | undefined): string {
  if (!emocion) return "sin dato";
  return `expresión ${PALABRA_EMOCION[emocion] ?? emocion}`; // sin emoji: el lector de pantalla lo leería en voz alta
}

export function porcentaje(x: number | null | undefined): string {
  return x === null || x === undefined ? "—" : `${Math.round(x * 100)} %`;
}