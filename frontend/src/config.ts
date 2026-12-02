const base = import.meta.env.BASE_URL;
export const GOOGLE_CLIENT_ID = String(import.meta.env.VITE_GOOGLE_CLIENT_ID ?? "");

// Por defecto "/api": el servidor de desarrollo lo reenvía al backend (sirve también a través de un túnel).
export const API_URL = String(import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");

/** Habilidades que el niño puede elegir. El id debe coincidir con el de los ejercicios del servidor. */
export const HABILIDADES = [
  { id: "matematica_suma", nombre: "Sumas" },
  { id: "matematica_resta", nombre: "Restas" },
  { id: "lectura_silabas", nombre: "Sílabas" },
  { id: "lectura_comprension", nombre: "Lectura" },
] as const;

/** Archivos de IA que sirve el propio sitio (nada se descarga de terceros). */
export const RUTAS_IA = {
  modeloEmociones: `${base}models/enet_b0_8_best_vgaf.onnx`,
  wasmOnnx: `${base}ort/`,
  wasmMediapipe: `${base}mediapipe/wasm`,
  modeloRostro: `${base}mediapipe/face_landmarker.task`,
} as const;
