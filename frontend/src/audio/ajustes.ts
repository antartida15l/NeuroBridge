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
  /** Frases que dice la voz cuando la cámara nota que se distrae o que no está frente a la pantalla. */
  fraseDistraccion: string;
  fraseAusente: string;
  /** Si no responde en un rato, ofrecerle ayuda (no necesita cámara). */
  ayudaInactividad: boolean;
  segundosInactividad: number;
}

export const POR_DEFECTO: AjustesAudio = {
  leerAutomatico: false, // al entrar no lee solo: el niño toca el altavoz (el adulto puede cambiarlo)
  velocidad: "normal",
  volumenVoz: 1,
  volumenSonidos: 0.7,
  sonidos: true,
  felicitarVoz: true,
  avisosVoz: true,
  voz: "",
  silencio: false,
  fraseDistraccion: "Por favor, mira la pantalla.",
  fraseAusente: "¿Sigues ahí? Vuelve a mirar la pantalla, por favor.",
  ayudaInactividad: true,
  segundosInactividad: 30,
};

// Más tranquila para niños: la «normal» ya es un poco pausada y la «lenta» se nota bien
export const VELOCIDAD: Record<AjustesAudio["velocidad"], number> = { lenta: 0.72, normal: 0.88, rapida: 1.05 };

const CLAVE = "nb-audio-v2";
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
