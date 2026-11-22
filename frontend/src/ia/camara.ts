import { cargarClasificador } from "./clasificador";
import { cargarLandmarker } from "./vision";

/**
 * Una sola cámara compartida por toda la app. Abrirla dos veces a la vez (React lo hace en desarrollo)
 * hace que el navegador diga «cámara en uso», y algunos navegadores vuelven a pedir permiso cada vez.
 * Por eso se abre una vez, se reutiliza y solo se apaga cuando nadie la usa (con un pequeño margen).
 */
let flujoP: Promise<MediaStream> | null = null;
let usuarios = 0;
let retenida = false;
let apagado: number | undefined;

const MARGEN_MS = 4000;
const PAUSA_REINTENTO_MS = 700;

const pausa = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

async function abrir(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Este navegador no permite usar la cámara. Usa «localhost» o una dirección https.");
  }
  const pedidos: MediaStreamConstraints[] = [
    { video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" }, audio: false },
    { video: true, audio: false },
  ];
  let ultimo: unknown;
  for (let intento = 0; intento < 3; intento++) {
    for (const pedido of pedidos) {
      try {
        return await navigator.mediaDevices.getUserMedia(pedido);
      } catch (e) {
        ultimo = e;
        const nombre = e instanceof DOMException ? e.name : "";
        if (nombre === "NotAllowedError" || nombre === "NotFoundError") throw e; // reintentar no sirve
      }
    }
    await pausa(PAUSA_REINTENTO_MS * (intento + 1)); // «en uso»: suele liberarse en un instante
  }
  throw ultimo;
}

function viva(f: MediaStream): boolean {
  return f.getVideoTracks().some((t) => t.readyState === "live");
}

async function flujo(): Promise<MediaStream> {
  if (flujoP) {
    try {
      const f = await flujoP;
      if (viva(f)) return f;
    } catch {
      /* se vuelve a intentar abajo */
    }
    flujoP = null;
  }
  flujoP = abrir();
  flujoP.catch(() => {
    flujoP = null;
  });
  return flujoP;
}

function programarApagado() {
  window.clearTimeout(apagado);
  if (usuarios > 0 || retenida) return;
  apagado = window.setTimeout(() => {
    if (usuarios > 0 || retenida) return;
    void flujoP?.then((f) => f.getTracks().forEach((t) => t.stop()), () => {});
    flujoP = null;
  }, MARGEN_MS);
}

/** Pide la cámara y devuelve una función para soltarla. */
export async function tomarCamara(): Promise<{ flujo: MediaStream; soltar: () => void }> {
  usuarios++;
  window.clearTimeout(apagado);
  let suelto = false;
  const soltar = () => {
    if (suelto) return;
    suelto = true;
    usuarios = Math.max(0, usuarios - 1);
    programarApagado();
  };
  try {
    return { flujo: await flujo(), soltar };
  } catch (e) {
    soltar();
    throw e;
  }
}

export function camaraPreparada(): boolean {
  return retenida;
}

/** Apaga la cámara aunque estuviera preparada (al entrar a la zona de padres o al cerrar sesión). */
export function liberarCamara(): void {
  retenida = false;
  programarApagado();
}

export function mensajeCamara(e: unknown): string {
  const nombre = e instanceof DOMException ? e.name : "";
  if (nombre === "NotAllowedError") return "El navegador no tiene permiso para usar la cámara. Pulsa el candado de la barra de direcciones y permite la cámara.";
  if (nombre === "NotFoundError") return "No se encontró ninguna cámara.";
  if (nombre === "NotReadableError" || nombre === "AbortError") return "Otra aplicación o pestaña está usando la cámara. Ciérrala y reintenta.";
  return e instanceof Error ? e.message : String(e);
}

/**
 * Paso previo que hace un adulto antes de entregar el equipo al niño: acepta el permiso del navegador,
 * enciende la cámara y descarga los modelos. Así la sesión arranca sin pedir nada otra vez.
 */
export async function prepararCamara(): Promise<void> {
  const { soltar } = await tomarCamara();
  try {
    await Promise.all([cargarLandmarker(), cargarClasificador()]);
    retenida = true; // se queda encendida (sin mostrarse) hasta que se libere
  } finally {
    soltar();
  }
}

let omitida = false;
/** El adulto eligió jugar sin cámara en este equipo, por ahora. */
export function omitirCamara(valor: boolean): void {
  omitida = valor;
}
export const camaraOmitida = () => omitida;