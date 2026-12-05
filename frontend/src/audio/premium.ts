/**
 * Voz premium PREGRABADA: las frases fijas de la app (preguntas y respuestas del banco, pistas,
 * felicitaciones, avisos, cuentos…) grabadas una vez con Supertonic 3 (video/voz/pregrabar.py).
 * Suena mucho más natural que cualquier voz generada en el navegador y no pesa en el equipo del niño:
 * cada frase es un MP3 de pocos KB que se descarga cuando hace falta.
 * Lo que no esté pregrabado (frases con el nombre del niño, ejercicios nuevos) lo dice Piper en vivo.
 * Modelo: Supertonic 3 (Supertone), licencia OpenRAIL-M: voz generada por IA.
 */
import type { Audio } from "./piper";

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

let ctx: AudioContext | null = null;
const cache = new Map<string, Promise<Audio | null>>();
const MAX = 60;

/** El audio pregrabado de esta frase (ya normalizada), o null si no existe. */
export async function clipPremium(frase: string): Promise<Audio | null> {
  const i = await indicePremium();
  const archivo = i?.[frase];
  if (!archivo) return null;
  let p = cache.get(archivo);
  if (!p) {
    p = fetch(`${carpeta}${archivo}`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((buf) => {
        ctx ??= new AudioContext();
        return ctx.decodeAudioData(buf);
      })
      .then((b) => ({ pcm: b.getChannelData(0).slice(), frecuencia: b.sampleRate }))
      .catch(() => null);
    cache.set(archivo, p);
    if (cache.size > MAX) cache.delete(cache.keys().next().value as string);
  }
  return p;
}
