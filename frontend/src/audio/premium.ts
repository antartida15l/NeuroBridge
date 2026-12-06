/**
 * Voz premium PREGRABADA: las frases fijas de la app (preguntas y respuestas del banco, pistas,
 * felicitaciones, avisos, cuentos…) grabadas una vez con Supertonic 3 (video/voz/pregrabar.py).
 * Suena mucho más natural que cualquier voz generada en el navegador y no pesa en el equipo del niño:
 * cada frase es un MP3 de pocos KB que se descarga cuando hace falta.
 * Se reproduce con <audio> para poder cambiar la VELOCIDAD sin cambiar el tono (preservesPitch).
 * Lo que no esté pregrabado (frases con el nombre del niño, ejercicios nuevos) lo dice Piper en vivo.
 * Modelo: Supertonic 3 (Supertone), licencia OpenRAIL-M: voz generada por IA.
 */
export const VOZ_PREMIUM = "F1";
const base = import.meta.env.BASE_URL;
const carpeta = `${base}audio/voz/${VOZ_PREMIUM}/`;

let indice: Promise<Record<string, string> | null> | null = null;
export function indicePremium(): Promise<Record<string, string> | null> {
  indice ??= fetch(`${carpeta}indice.json`).then((r) => (r.ok ? (r.json() as Promise<Record<string, string>>) : null)).catch(() => null);
  return indice;
}

export async function hayPremium(): Promise<boolean> {
  const i = await indicePremium();
  return !!i && Object.keys(i).length > 0;
}

/** El audio pregrabado de esta frase (ya normalizada), listo para sonar, o null si no existe. */
export async function clipPremium(frase: string): Promise<HTMLAudioElement | null> {
  const i = await indicePremium();
  const archivo = i?.[frase];
  if (!archivo) return null;
  const el = new Audio(`${carpeta}${archivo}`);
  el.preload = "auto";
  el.preservesPitch = true;
  // Espera a que se pueda reproducir (así la frase siguiente se prepara mientras suena la actual)
  await new Promise<void>((ok) => {
    if (el.readyState >= 3) return ok();
    el.addEventListener("canplaythrough", () => ok(), { once: true });
    el.addEventListener("error", () => ok(), { once: true });
    el.load();
  });
  return el.error ? null : el;
}

let sonando: HTMLAudioElement | null = null;

export function detenerPremium(): void {
  sonando?.pause();
  sonando = null;
}

/** Reproduce el clip a la velocidad pedida, sin cambiar el tono, y espera a que termine. */
export function reproducirPremium(el: HTMLAudioElement, velocidad: number, volumen: number): Promise<void> {
  detenerPremium();
  el.playbackRate = velocidad;
  el.volume = Math.max(0, Math.min(1, volumen));
  sonando = el;
  return new Promise<void>((fin) => {
    el.onended = () => fin();
    el.onpause = () => fin();
    el.onerror = () => fin();
    void el.play().catch(() => fin());
  });
}
