/**
 * Datos de los mundos sin dependencias (ni Vite ni React): los usan la app y los videos de
 * presentación (video/, Remotion). Las fotos y el catálogo están en mundos.ts.
 */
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

/** Mascota que presenta cada mundo en su video (video/, Remotion). La app la nombra al narrar el video. */
export const GUIA_VIDEO: Record<MundoId, { animal: string; nombre: string; etapa: number }> = {
  oceano: { animal: "pinguino", nombre: "Polo", etapa: 1 },
  granja: { animal: "perrito", nombre: "Pipo", etapa: 1 },
  frutas: { animal: "conejo", nombre: "Copo", etapa: 2 },
  espacio: { animal: "buho", nombre: "Lumi", etapa: 2 },
  dinos: { animal: "tortuga", nombre: "Tula", etapa: 2 },
  vehiculos: { animal: "gatito", nombre: "Miso", etapa: 1 },
  selva: { animal: "panda", nombre: "Bambú", etapa: 2 },
  heroes: { animal: "zorro", nombre: "Rayo", etapa: 3 },
  deportes: { animal: "perrito", nombre: "Toby", etapa: 2 },
};
