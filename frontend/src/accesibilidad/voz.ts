/** Lectura en voz alta con la voz del propio dispositivo (Web Speech API).
 *
 *  Privacidad: algunas voces de Chrome son "remotas" y envían el texto a un servidor. Aquí solo se usan
 *  voces locales en español; si no hay ninguna, la función de leer queda desactivada en vez de enviar texto fuera. */
export interface VozLike {
  lang: string;
  localService: boolean;
  default?: boolean;
  name?: string;
}

/** Elige la mejor voz local en español (primero es-PE/es-419/es-MX/es-US; luego cualquier es-*). Devuelve null si no hay. */
export function elegirVoz<T extends VozLike>(voces: T[]): T | null {
  const locales = voces.filter((v) => v.localService && v.lang.toLowerCase().replace("_", "-").startsWith("es"));
  if (locales.length === 0) return null;
  const preferidas = ["es-pe", "es-419", "es-mx", "es-us", "es-co", "es-ar", "es-cl"];
  const puntaje = (v: T) => {
    const i = preferidas.indexOf(v.lang.toLowerCase().replace("_", "-"));
    return (i === -1 ? preferidas.length : i) * 2 + (v.default ? 0 : 1);
  };
  return [...locales].sort((a, b) => puntaje(a) - puntaje(b))[0];
}

type Sintesis = SpeechSynthesis;
const sintesis = (): Sintesis | null => (typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null);

/** Espera a que el navegador cargue sus voces (en Chrome llegan de forma asíncrona). */
export function vocesListas(): Promise<SpeechSynthesisVoice[]> {
  const s = sintesis();
  if (!s) return Promise.resolve([]);
  const ahora = s.getVoices();
  if (ahora.length) return Promise.resolve(ahora);
  return new Promise((ok) => {
    const fin = () => ok(s.getVoices());
    s.addEventListener("voiceschanged", fin, { once: true });
    window.setTimeout(fin, 1500);
  });
}

export async function vozDisponible(): Promise<boolean> {
  return elegirVoz(await vocesListas()) !== null;
}

export function callar(): void {
  sintesis()?.cancel();
}

/** Lee `partes` una tras otra, con una pausa corta entre ellas. Cancela lo que se estuviera leyendo. */
export async function hablar(partes: string[], velocidad = 0.9): Promise<void> {
  const s = sintesis();
  if (!s) return;
  const voz = elegirVoz(await vocesListas());
  if (!voz) return;
  s.cancel();
  for (const texto of partes) {
    if (!texto.trim()) continue;
    const u = new SpeechSynthesisUtterance(texto);
    u.voice = voz;
    u.lang = voz.lang;
    u.rate = velocidad;
    s.speak(u);
  }
}