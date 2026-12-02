/**
 * Mundos con fotos reales de dominio público (frontend/public/imagenes, ver scripts/imagenes_libres.py).
 * El niño elige su mundo al empezar (entre los que la familia permite) y todas las escenas para contar
 * se dibujan con fotos de ese mundo: «3 delfines + 2 delfines».
 * Son personajes y objetos genéricos (animales, frutas, planetas…): nada con marca ni derechos de autor.
 */
import { useEffect, useState } from "react";

const base = import.meta.env.BASE_URL;

export type MundoId = "oceano" | "granja" | "frutas" | "espacio" | "dinos" | "vehiculos" | "selva" | "heroes" | "deportes";
export const MUNDO_IDS: MundoId[] = ["oceano", "granja", "frutas", "espacio", "dinos", "vehiculos", "selva", "heroes", "deportes"];

export const MUNDO_INFO: Record<MundoId, { nombre: string; frase: string; color: string }> = {
  oceano: { nombre: "Océano", frase: "Delfines, tortugas y peces de colores", color: "#1d8fd1" },
  granja: { nombre: "Granja", frase: "Perritos, gatitos y pollitos", color: "#4f9d2d" },
  frutas: { nombre: "Frutas", frase: "Fresas, manzanas y naranjas", color: "#e0532b" },
  espacio: { nombre: "Espacio", frase: "Cohetes, planetas y astronautas", color: "#4b3fa8" },
  dinos: { nombre: "Dinosaurios", frase: "Tiranosaurios y cuellos largos", color: "#7a6a2b" },
  vehiculos: { nombre: "Vehículos", frase: "Trenes, autos y veleros", color: "#c2412d" },
  selva: { nombre: "Selva", frase: "Leones, jirafas y tigres", color: "#2e7d4f" },
  heroes: { nombre: "Héroes", frase: "Bomberos, rescates y robots", color: "#b3261e" },
  deportes: { nombre: "Deportes", frase: "Pelotas, bicis y cometas", color: "#0f7b8a" },
};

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

/** Compañeros: fotos de crías de animales. */
export const COMPANEROS: { clave: string; nombre: string }[] = [
  { clave: "perrito", nombre: "Perrito" }, { clave: "gatito", nombre: "Gatito" }, { clave: "conejo", nombre: "Conejo" },
  { clave: "panda", nombre: "Panda" }, { clave: "buho", nombre: "Búho" }, { clave: "pinguino", nombre: "Pingüino" },
  { clave: "zorro", nombre: "Zorro" }, { clave: "tortuga", nombre: "Tortuga" },
];
export const fotoCompanero = (clave: string) => urlFoto(`imagenes/companeros/${clave}.webp`);

export type EstadoCompanero = { animal: string | null; nombre: string | null; xp: number; etapa: number; etapa_nombre: string; siguiente_xp: number | null; progreso: number; permitido: boolean };
