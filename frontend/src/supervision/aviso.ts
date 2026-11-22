import { hablar, vozDisponible } from "../accesibilidad/voz";

/** Dos tonos suaves generados en el propio navegador: sirve cuando no hay voz en español instalada. */
export function pitido(): void {
  try {
    const Ctx: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const tono = (frecuencia: number, inicio: number) => {
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();
      osc.frequency.value = frecuencia;
      vol.gain.value = 0.08;
      osc.connect(vol).connect(ctx.destination);
      osc.start(ctx.currentTime + inicio);
      osc.stop(ctx.currentTime + inicio + 0.16);
    };
    tono(660, 0);
    tono(880, 0.2);
    window.setTimeout(() => void ctx.close(), 700);
  } catch {
    /* sin audio disponible: queda el aviso en pantalla */
  }
}

/** Avisa al niño con la voz del dispositivo (si hay una en español y está permitido) o, si no, con un pitido. */
export async function avisarAlNino(texto: string, conVoz: boolean): Promise<"voz" | "pitido"> {
  if (conVoz && (await vozDisponible())) {
    await hablar([texto]);
    return "voz";
  }
  pitido();
  return "pitido";
}