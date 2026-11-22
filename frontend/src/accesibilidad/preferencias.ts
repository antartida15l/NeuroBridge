/** Preferencias de accesibilidad de este dispositivo. Las elige el adulto o el propio niño; NO se deducen
 *  de la condición declarada, y viven solo en este navegador (no se envían al servidor). */
export type Tamano = "normal" | "grande" | "muy_grande";

export interface Preferencias {
  tamano: Tamano;
  altoContraste: boolean;
  letraEspaciada: boolean;
  /** Leer en voz alta cada pregunta al aparecer. */
  leerAutomatico: boolean;
  avisosDeVoz: boolean;
}

export const POR_DEFECTO: Preferencias = {
  tamano: "normal",
  altoContraste: false,
  letraEspaciada: false,
  leerAutomatico: false,
  avisosDeVoz: true,
};

const CLAVE = "nb_accesibilidad";
const TAMANOS: Tamano[] = ["normal", "grande", "muy_grande"];

/** Lee las preferencias guardadas; ante cualquier dato raro o falta de acceso a `localStorage`, usa las de fábrica. */
export function cargar(): Preferencias {
  try {
    const crudo = window.localStorage.getItem(CLAVE);
    if (!crudo) return { ...POR_DEFECTO };
    const p = JSON.parse(crudo) as Partial<Preferencias> | null;
    if (!p || typeof p !== "object") return { ...POR_DEFECTO };
    return {
      tamano: TAMANOS.includes(p.tamano as Tamano) ? (p.tamano as Tamano) : POR_DEFECTO.tamano,
      altoContraste: p.altoContraste === true,
      letraEspaciada: p.letraEspaciada === true,
      leerAutomatico: p.leerAutomatico === true,
      avisosDeVoz: p.avisosDeVoz !== false,
    };
  } catch {
    return { ...POR_DEFECTO };
  }
}

export function guardar(p: Preferencias): void {
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify(p));
  } catch {
    /* sin almacenamiento: la preferencia vale solo para esta visita */
  }
}

/** Refleja las preferencias en <html>; el CSS hace el resto. */
export function aplicar(p: Preferencias, raiz: HTMLElement = document.documentElement): void {
  raiz.dataset.tamano = p.tamano;
  raiz.dataset.contraste = p.altoContraste ? "alto" : "normal";
  raiz.dataset.letra = p.letraEspaciada ? "espaciada" : "normal";
}