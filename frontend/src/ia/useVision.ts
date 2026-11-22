import { useEffect, useRef, useState, type RefObject } from "react";
import { angulosCabeza, puntuacionAtencion } from "./atencion";
import { cargarClasificador, type ClasificadorEmociones } from "./clasificador";
import { emocionDominante, SuavizadorEmocion, type Emocion } from "./emociones";
import { mensajeCamara, tomarCamara } from "./camara";
import { cargarLandmarker, detectar, recortarATensor } from "./vision";

export type EstadoVision = "inactivo" | "cargando" | "listo" | "error";

export interface LecturaVision {
  rostro: boolean;
  atencion: number | null;
  emocion: Emocion | null;
  /** Luz de la imagen, de 0 (negro) a 1 (blanco). Sirve para no confundir «está oscuro» con «se fue». */
  luz?: number;
  /** Gestos de la cara (0 a 1): párpados cerrados, bostezo y mirada desviada. Nunca imágenes. */
  ojos?: number;
  bostezo?: number;
  mirada?: number;
  /** Solo para el laboratorio; nunca se envía al servidor. */
  extra?: { yaw: number; pitch: number; probs: number[]; msIA: number; msTotal: number };
}

interface Opciones {
  activo: boolean;
  pausado?: boolean;
  intervaloMs?: number;
  primeraLecturaMs?: number;
  videoRef: RefObject<HTMLVideoElement>;
  onLectura: (l: LecturaVision) => void;
}

// Lienzo diminuto (32×24) para medir la luz: se reutiliza y no guarda nada.
let lienzoLuz: HTMLCanvasElement | null = null;
function medirLuz(video: HTMLVideoElement): number | undefined {
  try {
    lienzoLuz ??= Object.assign(document.createElement("canvas"), { width: 32, height: 24 });
    const ctx = lienzoLuz.getContext("2d", { willReadFrequently: true });
    if (!ctx || !video.videoWidth) return undefined;
    ctx.drawImage(video, 0, 0, 32, 24);
    const d = ctx.getImageData(0, 0, 32, 24).data;
    let suma = 0;
    for (let i = 0; i < d.length; i += 4) suma += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    return Math.round((suma / (d.length / 4) / 255) * 1000) / 1000;
  } catch {
    return undefined;
  }
}

async function leer(
  lm: Awaited<ReturnType<typeof cargarLandmarker>>,
  clasificador: ClasificadorEmociones,
  video: HTMLVideoElement,
  suavizador: SuavizadorEmocion,
): Promise<LecturaVision> {
  const inicio = performance.now();
  const luz = medirLuz(video);
  const det = detectar(lm, video);
  if (!det.rostro) return { rostro: false, atencion: null, emocion: null, luz };

  const { yaw, pitch } = angulosCabeza(det.matriz);
  const atencion = puntuacionAtencion(yaw, pitch);
  const tensor = recortarATensor(video, det.caja);
  const { probs, ms } = await clasificador.clasificar(tensor);
  const suaves = suavizador.actualizar(probs);
  const { emocion } = emocionDominante(suaves);
  return {
    rostro: true,
    atencion,
    emocion,
    luz,
    ojos: det.senales?.ojosCerrados,
    bostezo: det.senales?.bostezo,
    mirada: det.senales?.miradaFuera,
    extra: { yaw, pitch, probs: suaves, msIA: ms, msTotal: Math.round(performance.now() - inicio) },
  };
}

/**
 * Abre la cámara, carga los modelos y emite una lectura cada `intervaloMs` (3 s por defecto).
 * Solo se conservan etiquetas y números; los fotogramas se procesan en memoria y se descartan.
 */
export function useVision({ activo, pausado = false, intervaloMs = 3000, primeraLecturaMs, videoRef, onLectura }: Opciones) {
  const [estado, setEstado] = useState<EstadoVision>("inactivo");
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const onLecturaRef = useRef(onLectura);
  const pausadoRef = useRef(pausado);
  onLecturaRef.current = onLectura;
  pausadoRef.current = pausado;

  useEffect(() => {
    if (!activo) {
      setEstado("inactivo");
      return;
    }
    let cancelado = false;
    let temporizador: number | undefined;
    let soltar: (() => void) | undefined;
    const suavizador = new SuavizadorEmocion(0.4);

    (async () => {
      setEstado("cargando");
      setError(null);
      try {
        const camara = await tomarCamara();
        soltar = camara.soltar;
        const [lm, clasificador] = await Promise.all([cargarLandmarker(), cargarClasificador()]);
        if (cancelado) return;
        const video = videoRef.current;
        if (!video) throw new Error("No hay elemento de vídeo");
        video.srcObject = camara.flujo;
        try {
          await video.play();
        } catch (e) {
          // «play() interrumpido» ocurre si la pantalla se redibuja justo ahora: un segundo intento basta
          if (cancelado) return;
          await new Promise((r) => window.setTimeout(r, 300));
          await video.play();
        }
        if (cancelado) return;
        setEstado("listo");

        const ciclo = async () => {
          if (cancelado) return;
          const inicio = performance.now();
          if (!pausadoRef.current) {
            try {
              const lectura = await leer(lm, clasificador, video, suavizador);
              if (!cancelado) onLecturaRef.current(lectura);
            } catch (e) {
              console.warn("Lectura omitida:", e);
            }
          }
          if (!cancelado) {
            temporizador = window.setTimeout(ciclo, Math.max(0, intervaloMs - (performance.now() - inicio)));
          }
        };
        temporizador = window.setTimeout(ciclo, primeraLecturaMs ?? intervaloMs);
      } catch (e) {
        if (cancelado) return;
        setError(mensajeCamara(e));
        setEstado("error");
      }
    })();

    return () => {
      cancelado = true;
      window.clearTimeout(temporizador);
      soltar?.();
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [activo, intervaloMs, primeraLecturaMs, videoRef, intento]);

  return { estado, error, reintentar: () => setIntento((n) => n + 1) };
}
