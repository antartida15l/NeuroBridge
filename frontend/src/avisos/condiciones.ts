/**
 * Qué cambia según la condición que declara la familia. Es UNA sola tabla para todo el frontend.
 *
 * La condición declarada no es un diagnóstico: solo elige ajustes iniciales que la familia ve y puede
 * cambiar. Tres cosas dependen de ella:
 *  1. El filtro de la cámara (estándar / TDAH / TEA, ver emociones/filtroSenales.ts). Solo TDAH y TEA
 *     cambian cómo mira o cómo expresa el niño; dislexia y discalculia afectan la lectura y los números,
 *     no la atención ni la cara, así que usan el filtro estándar.
 *  2. El ritmo de la sesión (perfil de apoyo del backend: tabla perfiles_apoyo, migración 0001).
 *  3. El estilo de aprendizaje sugerido (aprendizaje/escenas.ts, SUGERENCIA_POR_CONDICION).
 * Además, en TEA se recomiendan las animaciones calmadas.
 */
import type { PerfilDeteccion } from "./preferencias";

export type Condicion = "ninguna" | "tdah" | "tea" | "dislexia" | "discalculia" | "otra" | "prefiero_no_decir";

export const CONDICIONES: { valor: Condicion; texto: string }[] = [
  { valor: "ninguna", texto: "Ninguna / no aplica" },
  { valor: "tdah", texto: "TDAH" },
  { valor: "tea", texto: "TEA" },
  { valor: "dislexia", texto: "Dislexia" },
  { valor: "discalculia", texto: "Discalculia" },
  { valor: "otra", texto: "Otra" },
  { valor: "prefiero_no_decir", texto: "Prefiero no decirlo" },
];

export type AjustesCondicion = {
  /** Filtro de la cámara */
  perfil: PerfilDeteccion;
  /** Animaciones calmadas recomendadas */
  calmadas: boolean;
  /** Ritmo de la sesión (igual que perfiles_apoyo en el backend) */
  sesionMin: number;
  pausaCadaMin: number;
};

const BASE: AjustesCondicion = { perfil: "estandar", calmadas: false, sesionMin: 15, pausaCadaMin: 10 };

export const AJUSTES_POR_CONDICION: Record<Condicion, AjustesCondicion> = {
  ninguna: BASE,
  tdah: { perfil: "tdah", calmadas: false, sesionMin: 10, pausaCadaMin: 5 },
  tea: { perfil: "tea", calmadas: true, sesionMin: 15, pausaCadaMin: 10 },
  dislexia: { ...BASE, pausaCadaMin: 8 },
  discalculia: { ...BASE, pausaCadaMin: 8 },
  otra: BASE,
  prefiero_no_decir: BASE,
};

export const ajustesDe = (c: string): AjustesCondicion => AJUSTES_POR_CONDICION[c as Condicion] ?? BASE;

export const NOMBRE_PERFIL: Record<PerfilDeteccion, string> = { estandar: "Estándar", tdah: "TDAH", tea: "TEA" };

/** Por qué la cámara usa ese filtro, en palabras para la familia. */
export function porQueFiltro(c: string): string {
  switch (c) {
    case "tdah": return "Se mueve y mira alrededor sin dejar de trabajar: la mirada pesa menos y la cámara espera un poco más antes de avisar.";
    case "tea": return "El contacto visual y la expresión pueden ser distintos sin que signifique distracción ni malestar: no deciden los avisos.";
    case "dislexia":
    case "discalculia": return "No cambia cómo mira ni cómo se expresa, así que la cámara usa el filtro estándar. Lo que cambia es el ritmo y la forma de presentar las preguntas.";
    default: return "La cámara usa el filtro estándar. Puedes cambiarlo cuando quieras en «Avisos».";
  }
}

// ---------- Varias condiciones a la vez (igual que backend/app/modules/ninos/service.py) ----------
const ORDEN: Condicion[] = ["tdah", "tea", "dislexia", "discalculia", "otra", "ninguna", "prefiero_no_decir"];
const ESPECIFICAS = new Set<string>(["tdah", "tea", "dislexia", "discalculia", "otra"]);

/** Sin repetir y en orden fijo. «Ninguna» y «Prefiero no decirlo» no se combinan con otras. */
export function normalizar(lista: string[]): Condicion[] {
  let l = ORDEN.filter((c) => lista.includes(c));
  if (l.some((c) => ESPECIFICAS.has(c))) l = l.filter((c) => ESPECIFICAS.has(c));
  if (l.length && (l[0] === "ninguna" || l[0] === "prefiero_no_decir")) return [l[0]];
  return l.length ? l : ["ninguna"];
}

/** Marcar o desmarcar una condición en el formulario, respetando las reglas de combinación. */
export function alternar(lista: string[], c: Condicion): Condicion[] {
  if (lista.includes(c)) return normalizar(lista.filter((x) => x !== c));
  if (c === "ninguna" || c === "prefiero_no_decir") return [c];
  return normalizar([...lista.filter((x) => ESPECIFICAS.has(x)), c]);
}

/**
 * Ajustes para una o varias condiciones:
 * - Cámara: TEA manda sobre TDAH (es el filtro más prudente); si no hay ninguna de las dos, estándar.
 * - Ritmo: el más corto de todas (es el que más cuida al niño).
 * - Animaciones calmadas si está TEA.
 */
export function ajustesDeVarias(lista: string[]): AjustesCondicion {
  const ajustes = normalizar(lista).map((c) => AJUSTES_POR_CONDICION[c]);
  const ritmo = ajustes.reduce((a, b) => (b.sesionMin < a.sesionMin || (b.sesionMin === a.sesionMin && b.pausaCadaMin < a.pausaCadaMin) ? b : a));
  const perfil: PerfilDeteccion = ajustes.some((a) => a.perfil === "tea") ? "tea" : ajustes.some((a) => a.perfil === "tdah") ? "tdah" : "estandar";
  return { perfil, calmadas: ajustes.some((a) => a.calmadas), sesionMin: ritmo.sesionMin, pausaCadaMin: ritmo.pausaCadaMin };
}

/** Por qué la cámara usa ese filtro, para una o varias condiciones. */
export function porQueFiltroVarias(lista: string[]): string {
  const l = normalizar(lista);
  if (l.includes("tea") && l.includes("tdah")) return "Con TDAH y TEA se usa el filtro TEA, el más prudente: la mirada y la expresión no deciden los avisos.";
  return porQueFiltro(l.includes("tea") ? "tea" : l.includes("tdah") ? "tdah" : l[0]);
}

export const textoCondiciones = (lista: string[]) =>
  normalizar(lista).map((c) => CONDICIONES.find((x) => x.valor === c)?.texto ?? c).join(" y ");
