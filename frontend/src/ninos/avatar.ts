import type { NombreIcono } from "../marca/Iconos";

/** Cada niño tiene siempre el mismo ícono y color (según su perfil), sin emojis. */
export const AVATARES: { ico: NombreIcono; fondo: string; tinta: string }[] = [
  { ico: "cohete", fondo: "linear-gradient(150deg,#4d7bff,#2f5bea)", tinta: "#2f5bea" },
  { ico: "planeta", fondo: "linear-gradient(150deg,#3ad6c4,#0fa596)", tinta: "#0b8a7e" },
  { ico: "sol", fondo: "linear-gradient(150deg,#ffc95c,#ff9a2e)", tinta: "#b36200" },
  { ico: "estrella", fondo: "linear-gradient(150deg,#a993ff,#7c5cfa)", tinta: "#6a46f0" },
  { ico: "hoja", fondo: "linear-gradient(150deg,#5fd68a,#22a85a)", tinta: "#1b8a49" },
  { ico: "musica", fondo: "linear-gradient(150deg,#ff97ab,#f0607a)", tinta: "#c93a57" },
  { ico: "pincel", fondo: "linear-gradient(150deg,#ffb27a,#f07c3e)", tinta: "#b8541c" },
  { ico: "nube", fondo: "linear-gradient(150deg,#7fc4ff,#3d95f2)", tinta: "#1f6fc7" },
];

const CLAVE = "nb-avatares";

function hash(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

function leer(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(CLAVE) ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
}

let asignados: Record<string, number> = leer();

/**
 * Hermanos con avatares distintos: cada niño toma «su» avatar (según su id) y, si un hermano ya lo tiene,
 * el siguiente libre. El orden es fijo (por id), así que el resultado es siempre el mismo.
 * Lo llama el cliente de la API cada vez que llega la lista de niños de la familia.
 */
export function registrarFamilia(ids: string[]) {
  const usados = new Set<number>();
  const nuevo: Record<string, number> = {};
  for (const id of [...ids].sort()) {
    let i = hash(id) % AVATARES.length;
    for (let k = 0; usados.has(i) && k < AVATARES.length; k++) i = (i + 1) % AVATARES.length;
    usados.add(i);
    nuevo[id] = i;
  }
  asignados = { ...asignados, ...nuevo };
  try {
    localStorage.setItem(CLAVE, JSON.stringify(asignados));
  } catch {
    /* sin almacenamiento: se recalcula en cada visita */
  }
}

export function avatarDe(id: string) {
  return AVATARES[asignados[id] ?? hash(id) % AVATARES.length];
}
