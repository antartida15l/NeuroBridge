/**
 * Voz natural (Piper) para la app: un solo worker, una voz cargada a la vez y una caché pequeña de
 * frases repetidas («¡Muy bien!», «Casi. Inténtalo otra vez»). Todo corre en el navegador.
 * Voces (gratuitas, descargadas por scripts/preparar-ia.mjs a public/models/voces):
 *   - es_MX-claude-high: calidad alta, Apache 2.0.
 *   - es_MX-ald-medium:  calidad media, Unlicense (dominio público).
 */
import type { EntradaPiper, SalidaPiper } from "./piper.worker";

export const VOCES_NATURALES = [
  { id: "es_MX-claude-high", nombre: "Clara (natural)", detalle: "Calidad alta · acento latino" },
  { id: "es_MX-ald-medium", nombre: "Aldo (natural)", detalle: "Calidad media · acento latino · más rápida" },
] as const;
export type VozNatural = (typeof VOCES_NATURALES)[number]["id"];
export const PREFIJO = "piper:";
export const esNatural = (v: string): v is `piper:${VozNatural}` => v.startsWith(PREFIJO) && VOCES_NATURALES.some((x) => `${PREFIJO}${x.id}` === v);

const base = import.meta.env.BASE_URL;
// Rutas ABSOLUTAS: en desarrollo, Vite intercepta los import() relativos a public/ (igual que en ia/clasificador.ts)
const abs = (r: string) => new URL(`${base}${r}`, location.href).href;
const rutas = (voz: string) => ({
  modelo: abs(`models/voces/${voz}.onnx`),
  config: abs(`models/voces/${voz}.onnx.json`),
  ortWasm: abs("ort/"),
  piperWasm: abs("piper/piper_phonemize.wasm"),
  piperData: abs("piper/piper_phonemize.data"),
});

let worker: Worker | null = null;
let cargada: string | null = null;
let cargando: Promise<void> | null = null;
let siguienteId = 0;
const pendientes = new Map<number, { ok: (a: Audio) => void; mal: (e: Error) => void }>();
let alListo: ((voz: string) => void) | null = null;
let alFallarCarga: ((e: Error) => void) | null = null;

export type Audio = { pcm: Float32Array; frecuencia: number };

function hilo(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL("./piper.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (e: MessageEvent<SalidaPiper>) => {
    const m = e.data;
    if (m.tipo === "listo") alListo?.(m.voz);
    else if (m.tipo === "audio") {
      pendientes.get(m.id)?.ok({ pcm: m.pcm, frecuencia: m.frecuencia });
      pendientes.delete(m.id);
    } else if (m.id !== undefined) {
      pendientes.get(m.id)?.mal(new Error(m.mensaje));
      pendientes.delete(m.id);
    } else alFallarCarga?.(new Error(m.mensaje));
  };
  return worker;
}

/** ¿Están los archivos de esta voz en la app? (sin descargar el modelo entero) */
const disponibles = new Map<string, Promise<boolean>>();
export function vozDisponible(voz: VozNatural): Promise<boolean> {
  if (!disponibles.has(voz)) {
    disponibles.set(voz, fetch(rutas(voz).config, { method: "HEAD" }).then((r) => r.ok, () => false));
  }
  return disponibles.get(voz)!;
}

/** Carga la voz (la primera vez tarda unos segundos; después queda en memoria y en caché). */
export function cargarVoz(voz: VozNatural): Promise<void> {
  if (cargada === voz) return Promise.resolve();
  if (cargando) return cargando.then(() => cargarVoz(voz));
  cargando = new Promise<void>((ok, mal) => {
    alListo = (v) => { if (v === voz) { cargada = voz; ok(); } };
    alFallarCarga = mal;
    hilo().postMessage({ tipo: "cargar", voz, ...rutas(voz) } satisfies EntradaPiper);
  }).finally(() => { cargando = null; });
  return cargando;
}

// Caché de frases ya dichas (las felicitaciones y avisos se repiten mucho)
const cache = new Map<string, Audio>();
const MAX_CACHE = 40;

export async function sintetizar(texto: string, voz: VozNatural, velocidad: number): Promise<Audio> {
  const clave = `${voz}|${velocidad}|${texto}`;
  const guardado = cache.get(clave);
  if (guardado) return guardado;
  await cargarVoz(voz);
  const audio = await new Promise<Audio>((ok, mal) => {
    const id = ++siguienteId;
    pendientes.set(id, { ok, mal });
    hilo().postMessage({ tipo: "sintetizar", id, texto, velocidad } satisfies EntradaPiper);
  });
  cache.set(clave, audio);
  if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value as string);
  return audio;
}

// ---------- Reproducción ----------
let ctxAudio: AudioContext | null = null;
let fuente: AudioBufferSourceNode | null = null;

export function detener(): void {
  try { fuente?.stop(); } catch { /* ya terminó */ }
  fuente = null;
}

/** Reproduce el audio y espera a que termine (o a que alguien lo detenga). */
export async function reproducir(a: Audio, volumen: number): Promise<void> {
  ctxAudio ??= new AudioContext();
  if (ctxAudio.state === "suspended") await ctxAudio.resume().catch(() => undefined);
  const buffer = ctxAudio.createBuffer(1, a.pcm.length, a.frecuencia);
  buffer.copyToChannel(new Float32Array(a.pcm), 0);
  detener();
  const f = ctxAudio.createBufferSource();
  const g = ctxAudio.createGain();
  g.gain.value = Math.max(0, Math.min(1, volumen));
  f.buffer = buffer;
  f.connect(g).connect(ctxAudio.destination);
  fuente = f;
  await new Promise<void>((fin) => {
    f.onended = () => fin();
    f.start();
  });
}
