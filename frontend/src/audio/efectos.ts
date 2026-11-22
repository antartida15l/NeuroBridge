import { leerAjustes } from "./ajustes";

/** Sonidos cortos y suaves generados en el navegador (sin archivos ni internet). */
export type Sonido = "acierto" | "intento" | "siguiente" | "estrella" | "aviso" | "pausa" | "fin" | "toque";

let ctx: AudioContext | null = null;

function contexto(): AudioContext | null {
  try {
    if (!ctx) {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!C) return null;
      ctx = new C();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function nota(c: AudioContext, frec: number, desde: number, dur: number, vol: number, tipo: OscillatorType = "sine") {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = tipo;
  o.frequency.value = frec;
  const t = c.currentTime + desde;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

const MELODIAS: Record<Sonido, [number, number, number, OscillatorType?][]> = {
  acierto: [[523.25, 0, 0.18], [659.25, 0.09, 0.2], [783.99, 0.18, 0.32]],
  intento: [[440, 0, 0.18, "triangle"], [392, 0.14, 0.26, "triangle"]],
  siguiente: [[392, 0, 0.22, "triangle"]],
  estrella: [[1046.5, 0, 0.14], [1318.5, 0.07, 0.14], [1568, 0.14, 0.3]],
  aviso: [[659.25, 0, 0.3], [880, 0.18, 0.45]],
  pausa: [[528, 0, 0.9], [396, 0.3, 0.9]],
  fin: [[523.25, 0, 0.16], [659.25, 0.12, 0.16], [783.99, 0.24, 0.16], [1046.5, 0.36, 0.5]],
  toque: [[880, 0, 0.08, "triangle"]],
};

/** Reproduce un sonido si el adulto los dejó activados. `forzar` lo ignora (para el botón «Probar»). */
export function sonido(tipo: Sonido, forzar = false): void {
  const a = leerAjustes();
  if (!forzar && (a.silencio || !a.sonidos)) return;
  const c = contexto();
  if (!c) return;
  const vol = 0.18 * Math.max(0, Math.min(1, a.volumenSonidos));
  for (const [f, d, dur, tipoOnda] of MELODIAS[tipo]) nota(c, f, d, dur, vol, tipoOnda ?? "sine");
}
