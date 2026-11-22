import { useEffect, useState } from "react";

/** Ajustes de audio del equipo donde juega el niño. Los controla el adulto desde la Zona de padres. */
export interface AjustesAudio {
  /** Leer la pregunta y las respuestas en voz alta apenas aparecen. */
  leerAutomatico: boolean;
  velocidad: "lenta" | "normal" | "rapida";
  volumenVoz: number;      // 0 a 1
  volumenSonidos: number;  // 0 a 1
  sonidos: boolean;        // sonidos de acierto, intento, estrella…
  felicitarVoz: boolean;   // «¡Muy bien!» dicho en voz alta
  avisosVoz: boolean;      // recordatorios con voz si se distrae
  voz: string;             // voiceURI elegida ("" = automática)
  silencio: boolean;       // silencia todo de inmediato
}

export const POR_DEFECTO: AjustesAudio = {
  leerAutomatico: true,
  velocidad: "normal",
  volumenVoz: 1,
  volumenSonidos: 0.7,
  sonidos: true,
  felicitarVoz: true,
  avisosVoz: true,
  voz: "",
  silencio: false,
};

export const VELOCIDAD: Record<AjustesAudio["velocidad"], number> = { lenta: 0.8, normal: 0.95, rapida: 1.1 };

const CLAVE = "nb-audio-v1";
const EVENTO = "nb-audio";

export function leerAjustes(): AjustesAudio {
  try {
    const crudo = localStorage.getItem(CLAVE);
    return crudo ? { ...POR_DEFECTO, ...JSON.parse(crudo) } : { ...POR_DEFECTO };
  } catch {
    return { ...POR_DEFECTO };
  }
}

export function guardarAjustes(cambio: Partial<AjustesAudio>): AjustesAudio {
  const nuevo = { ...leerAjustes(), ...cambio };
  try {
    localStorage.setItem(CLAVE, JSON.stringify(nuevo));
  } catch {
    /* sin almacenamiento: se usan los valores por defecto */
  }
  window.dispatchEvent(new CustomEvent(EVENTO));
  return nuevo;
}

/** Ajustes siempre al día: si el adulto los cambia en otra pantalla, se aplican al instante. */
export function useAjustesAudio(): [AjustesAudio, (c: Partial<AjustesAudio>) => void] {
  const [a, setA] = useState(leerAjustes);
  useEffect(() => {
    const actualizar = () => setA(leerAjustes());
    window.addEventListener(EVENTO, actualizar);
    window.addEventListener("storage", actualizar);
    return () => {
      window.removeEventListener(EVENTO, actualizar);
      window.removeEventListener("storage", actualizar);
    };
  }, []);
  return [a, (c) => setA(guardarAjustes(c))];
}


/**
 * Reproduce sonidos cortos para los ejercicios de NeuroBridge.
 */
export function sonido(
  tipo: "acierto" | "intento" | "estrella" | "aviso",
  forzar = false
): void {
  const ajustes = leerAjustes();

  if (ajustes.silencio) return;
  if (!ajustes.sonidos && !forzar) return;

  const frecuencias: Record<typeof tipo, number> = {
    acierto: 880,
    intento: 440,
    estrella: 1175,
    aviso: 660,
  };

  try {
    const contexto = new AudioContext();
    const oscilador = contexto.createOscillator();
    const volumen = contexto.createGain();

    oscilador.type = "sine";
    oscilador.frequency.value = frecuencias[tipo];

    volumen.gain.value = ajustes.volumenSonidos * 0.2;

    oscilador.connect(volumen);
    volumen.connect(contexto.destination);

    oscilador.start();
    oscilador.stop(contexto.currentTime + 0.15);

    oscilador.onended = () => {
      void contexto.close();
    };
  } catch (error) {
    console.warn("No se pudo reproducir el sonido:", error);
  }
}
