/**
 * Mundos con fotos reales de dominio público (frontend/public/imagenes, ver scripts/imagenes_libres.py).
 * El niño elige su mundo al empezar (entre los que la familia permite) y todas las escenas para contar
 * se dibujan con fotos de ese mundo: «3 delfines + 2 delfines».
 * Son personajes y objetos genéricos (animales, frutas, planetas…): nada con marca ni derechos de autor.
 */
import { useEffect, useState } from "react";

const base = import.meta.env.BASE_URL;

export { MUNDO_IDS, MUNDO_INFO, type MundoId } from "./mundosDatos";
import type { MundoId } from "./mundosDatos";

export type ItemFoto = { clave: string; singular: string; plural: string; src: string; autor: string; licencia: string; fuente: string };
export type Catalogo = { temas: Record<string, { items: ItemFoto[] }>; companeros: { clave: string; src: string; autor: string }[] };

let cargando: Promise<Catalogo | null> | null = null;
let cache: Catalogo | null = null;

/** El catálogo se carga una vez y queda en la caché del navegador (también sin internet, por el service worker). */
export function cargarCatalogo(): Promise<Catalogo | null> {
  cargando ??= fetch(`${base}imagenes/catalogo.json`)
    .then((r) => (r.ok ? (r.json() as Promise<Catalogo>) : null))
    .then((c) => (cache = c))
    .catch(() => null);
  return cargando;
}

export function useCatalogo(): Catalogo | null {
  const [c, setC] = useState<Catalogo | null>(cache);
  useEffect(() => {
    if (!cache) void cargarCatalogo().then(setC);
  }, []);
  return c;
}

/** Las fotos propias ya vienen como datos (data:image/webp…); las del catálogo, como ruta. */
export const urlFoto = (src: string) => (src.startsWith("data:") ? src : `${base}${src}`);

/** La foto de cada pregunta: siempre la misma para la misma pregunta, y variada entre preguntas. */
export function itemDe(c: Catalogo | null, mundo: MundoId | "casa" | null | undefined, semilla: string, propias: ItemFoto[] = []): ItemFoto | null {
  const items = mundo === "casa" ? propias : mundo ? c?.temas[mundo]?.items : undefined;
  if (!items?.length) return null;
  let h = 7;
  for (const ch of semilla) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return items[h % items.length];
}

export const portada = (c: Catalogo | null, mundo: MundoId): ItemFoto | null => c?.temas[mundo]?.items[0] ?? null;

/** Los compañeros son mascotas animadas dibujadas en SVG (Mascota.tsx): ya no usan fotos. */

export type EstadoCompanero = { animal: string | null; nombre: string | null; xp: number; etapa: number; etapa_nombre: string; siguiente_xp: number | null; progreso: number; permitido: boolean };
