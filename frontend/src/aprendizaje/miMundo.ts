/**
 * «Mi casa»: un mundo con fotos propias de la familia (su perro, sus juguetes, su pelota).
 *
 * Privacidad:
 * - Las fotos NUNCA salen del dispositivo: se reducen a 320×320 y se guardan en el navegador
 *   (localStorage). El servidor no las recibe ni las guarda.
 * - Antes de guardarlas se revisan con el detector de caras (MediaPipe, en el navegador): si hay una
 *   persona, la foto se rechaza. La regla del proyecto es que no se guardan imágenes de niños.
 */
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import { RUTAS_IA } from "../config";
import type { ItemFoto } from "./mundos";

const CLAVE = (ninoId: string) => `nb-mi-mundo:${ninoId}`;
export const MAX_FOTOS = 8;
const TAM = 320;

export type FotoPropia = { clave: string; singular: string; plural: string; datos: string };

export function leerMiMundo(ninoId: string): FotoPropia[] {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE(ninoId)) ?? "[]");
    return Array.isArray(v) ? (v as FotoPropia[]).slice(0, MAX_FOTOS) : [];
  } catch {
    return [];
  }
}

export function guardarMiMundo(ninoId: string, fotos: FotoPropia[]): void {
  localStorage.setItem(CLAVE(ninoId), JSON.stringify(fotos.slice(0, MAX_FOTOS)));
}

/** Para las escenas: mismo formato que las fotos del catálogo (src es la imagen en datos). */
export const comoItems = (fotos: FotoPropia[]): ItemFoto[] =>
  fotos.map((f) => ({ clave: f.clave, singular: f.singular, plural: f.plural, src: f.datos, autor: "familia", licencia: "propia", fuente: "dispositivo" }));

let detectorP: Promise<FaceLandmarker> | null = null;
function detector(): Promise<FaceLandmarker> {
  detectorP ??= FilesetResolver.forVisionTasks(RUTAS_IA.wasmMediapipe).then((fs) =>
    FaceLandmarker.createFromOptions(fs, {
      baseOptions: { modelAssetPath: RUTAS_IA.modeloRostro, delegate: "CPU" },
      runningMode: "IMAGE",
      numFaces: 1,
      minFaceDetectionConfidence: 0.35,
    }),
  );
  return detectorP;
}

export class FotoConPersona extends Error {}

/** Recorta al centro, reduce a 320×320, revisa que no haya caras y devuelve la imagen en WebP. */
export async function prepararFoto(archivo: File): Promise<string> {
  if (!archivo.type.startsWith("image/")) throw new Error("Elige una imagen (JPG, PNG o WebP).");
  if (archivo.size > 15_000_000) throw new Error("La imagen es muy grande (máximo 15 MB).");
  const bmp = await createImageBitmap(archivo);
  const lado = Math.min(bmp.width, bmp.height);
  const lienzo = document.createElement("canvas");
  lienzo.width = lienzo.height = TAM;
  const ctx = lienzo.getContext("2d");
  if (!ctx) throw new Error("Este navegador no puede preparar la imagen.");
  ctx.drawImage(bmp, (bmp.width - lado) / 2, (bmp.height - lado) / 2, lado, lado, 0, 0, TAM, TAM);
  bmp.close();
  try {
    const r = (await detector()).detect(lienzo);
    if (r.faceLandmarks.length > 0) throw new FotoConPersona("En la foto aparece una persona. Para cuidar la privacidad, usa fotos de objetos, juguetes o mascotas.");
  } catch (e) {
    if (e instanceof FotoConPersona) throw e;
    throw new Error("No se pudo revisar la foto. Inténtalo otra vez con otra imagen.");
  }
  return lienzo.toDataURL("image/webp", 0.8);
}
