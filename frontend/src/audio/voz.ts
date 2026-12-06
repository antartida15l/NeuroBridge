import { leerAjustes, VELOCIDAD } from "./ajustes";
import { sonido } from "./efectos";
import { frasesParaVoz } from "./normalizar";
import { cargarVoz, detener, esNatural, PREFIJO, reproducir, sintetizar, vozDisponible, type Audio, type VozNatural } from "./piper";
import { clipPremium, detenerPremium, hayPremium, reproducirPremium } from "./premium";

/**
 * Voz para leerle al niño. Reglas:
 *  - Primero la voz NATURAL (Piper, generada en este navegador; ver piper.ts). Si no está o falla,
 *    las voces en español INSTALADAS en el equipo (localService). En ningún caso el texto sale a internet.
 *  - Frases cortas, una tras otra (algunos navegadores cortan las frases largas).
 *  - Una sola voz a la vez: lo nuevo interrumpe lo anterior.
 *  - Si no hay voz en español, se usa un sonido suave en su lugar.
 */
let voces: SpeechSynthesisVoice[] = [];
let turno = 0;

const sintesis = (): SpeechSynthesis | null => (typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null);

function cargarVoces(): Promise<SpeechSynthesisVoice[]> {
  const s = sintesis();
  if (!s) return Promise.resolve([]);
  const ya = s.getVoices();
  if (ya.length) return Promise.resolve((voces = ya));
  return new Promise((ok) => {
    const listo = () => ok((voces = s.getVoices()));
    s.addEventListener?.("voiceschanged", listo, { once: true });
    window.setTimeout(listo, 1500);
  });
}

/** Voces en español de este equipo, primero las de Latinoamérica. */
export async function vocesEspanol(): Promise<SpeechSynthesisVoice[]> {
  const todas = await cargarVoces();
  const es = todas.filter((v) => v.lang?.toLowerCase().startsWith("es") && v.localService !== false);
  const peso = (v: SpeechSynthesisVoice) => (/-(MX|US|419|PE|CO|AR|CL)/i.test(v.lang) ? 0 : 1);
  return es.sort((a, b) => peso(a) - peso(b));
}

// Si la voz natural falla una vez (equipo muy antiguo, sin WASM…), no se reintenta en esta visita
let naturalRota = false;

/** Qué voz natural usar ahora, o null si toca la del navegador. */
async function vozNatural(): Promise<VozNatural | null> {
  if (naturalRota) return null;
  const pedida = leerAjustes().voz;
  const id = esNatural(pedida) ? (pedida.slice(PREFIJO.length) as VozNatural) : pedida === "" ? "es_MX-claude-high" : null;
  return id && (await vozDisponible(id)) ? id : null;
}

/** Carga la voz natural en segundo plano (al entrar a la zona de juegos o a una sesión). */
export async function precargarVoz(): Promise<void> {
  const id = await vozNatural();
  if (!id) return;
  try {
    await cargarVoz(id);
    // Las frases de siempre quedan listas para sonar al instante (decir() las parte por oraciones)
    const vel = VELOCIDAD[leerAjustes().velocidad];
    for (const f of ["¡Muy bien!", "Casi.", "Inténtalo otra vez.", "Vamos con otro.", "¡Tú puedes!"]) await sintetizar(f, id, vel);
  } catch {
    naturalRota = true;
  }
}

/** Voz premium pregrabada: con la voz «Automática» (la que viene por defecto). */
async function usarPremium(): Promise<boolean> {
  return leerAjustes().voz === "" && (await hayPremium());
}

export async function hayVoz(): Promise<boolean> {
  return (await usarPremium()) || (await vozNatural()) !== null || (await vocesEspanol()).length > 0;
}

async function elegirVoz(): Promise<SpeechSynthesisVoice | null> {
  const lista = await vocesEspanol();
  const pedida = leerAjustes().voz;
  return lista.find((v) => v.voiceURI === pedida) ?? lista[0] ?? null;
}

export function callarVoz(): void {
  turno++;
  sintesis()?.cancel();
  detener();
  detenerPremium();
}

/**
 * Pausa entre frases: entre la pregunta y cada respuesta hace falta aire para entenderlas.
 * Más larga después de una pregunta y más larga aún con la velocidad «lenta».
 */
export function pausaEntre(frase: string, velocidad: number): number {
  const base = /[?¿]$/.test(frase) ? 650 : /[.!]$/.test(frase) ? 420 : 250;
  return Math.round(base / velocidad);
}
const esperar = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/**
 * Voz natural: cada frase suena pregrabada (premium) si existe; si no, la genera Piper en vivo.
 * La frase siguiente se prepara mientras suena la actual, para que no haya silencios largos.
 */
async function decirNatural(frases: string[], id: VozNatural | null, premium: boolean, mio: number): Promise<boolean> {
  const a = leerAjustes();
  const vel = VELOCIDAD[a.velocidad];
  type Pieza = { clip: HTMLAudioElement } | { pcm: Audio };
  const obtener = async (f: string): Promise<Pieza> => {
    const clip = premium ? await clipPremium(f) : null;
    if (clip) return { clip };
    if (!id) throw new Error("sin voz para esta frase");
    return { pcm: await sintetizar(f, id, vel) };
  };
  try {
    let proxima = obtener(frases[0]);
    for (let i = 0; i < frases.length; i++) {
      const audio = await proxima;
      if (mio !== turno) return true;
      if (i + 1 < frases.length) proxima = obtener(frases[i + 1]);
      // Pregrabada: la velocidad del adulto se aplica al reproducir (sin cambiar el tono).
      // Piper: ya viene generada a esa velocidad.
      if ("clip" in audio) await reproducirPremium(audio.clip, vel * 0.96, a.volumenVoz);
      else await reproducir(audio.pcm, a.volumenVoz);
      if (mio !== turno) return true;
      if (i + 1 < frases.length) await esperar(pausaEntre(frases[i], vel));
      if (mio !== turno) return true;
    }
    return true;
  } catch {
    if (id) naturalRota = true; // desde ahora, la voz del navegador
    return false;
  }
}

/** Lee en voz alta. `forzar` ignora el silencio (para el botón «Probar voz» del adulto). */
export async function decir(textos: string | string[], forzar = false): Promise<void> {
  const s = sintesis();
  const a = leerAjustes();
  if (a.silencio && !forzar) return;
  const frases = frasesParaVoz(textos);
  if (!frases.length) return;
  const [natural, premium] = await Promise.all([vozNatural(), usarPremium()]);
  callarVoz();
  const mio = turno;
  if ((natural || premium) && (await decirNatural(frases, natural, premium, mio))) return;
  if (mio !== turno || !s) return;
  const voz = await elegirVoz();
  if (!voz) return;
  for (const [k, frase] of frases.entries()) {
    if (mio !== turno) return;
    if (k > 0) await esperar(pausaEntre(frases[k - 1], VELOCIDAD[a.velocidad]));
    await new Promise<void>((fin) => {
      const u = new SpeechSynthesisUtterance(frase);
      u.voice = voz;
      u.lang = voz.lang;
      u.rate = VELOCIDAD[a.velocidad];
      u.pitch = 1.05;
      u.volume = Math.max(0, Math.min(1, a.volumenVoz));
      u.onend = () => fin();
      u.onerror = () => fin();
      s.speak(u);
      // Seguro: si el navegador nunca avisa el final, se continúa igual
      window.setTimeout(fin, 1500 + frase.length * 120);
    });
  }
}

/** Recordatorio amable al niño (se distrajo, se ausentó…): voz si el adulto lo permite, si no un sonido. */
export async function avisar(texto: string): Promise<void> {
  const a = leerAjustes();
  if (a.silencio) return;
  sonido("aviso");
  if (a.avisosVoz && (await hayVoz())) {
    await new Promise((r) => window.setTimeout(r, 450));
    await decir(texto);
  }
}
