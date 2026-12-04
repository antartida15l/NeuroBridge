/**
 * Convierte el enunciado de un ejercicio en una escena que se puede ver y tocar.
 * No inventa la respuesta: solo dibuja lo que la pregunta ya dice (los patitos de cada grupo,
 * el objeto y su color, los pasos de una historia).
 */
import type { Ejercicio } from "../api/tipos";

export type Estilo = "visual" | "auditivo" | "lectoescritura" | "movimiento" | "mixto";
export type Adaptacion = "visual" | "voz" | "pausa" | "pista" | "escena_simple" | "baja_nivel" | "sube_nivel";

/** Los 5 estilos (modelo VARK: visual, auditivo, lectura/escritura y kinestésico, más el mixto). */
export const ESTILOS: { k: Estilo; t: string; d: string; incluye: string[] }[] = [
  { k: "visual", t: "Visual", d: "Aprende mirando: juegos con dibujos (patitos, peces, manzanas, globos), objetos con su color y los pasos de cada historia.",
    incluye: ["Cada pregunta llega con su escena dibujada desde el inicio.", "Sumas y restas con grupos de figuras; con números grandes, filas de 10.", "Historias con sus pasos numerados (Primero, Luego, Después).", "Al acertar, una celebración breve con su premio para la colección."] },
  { k: "auditivo", t: "Auditivo", d: "Aprende escuchando: le leemos cada pregunta y respuesta en voz alta. Los dibujos aparecen solo si le cuesta.",
    incluye: ["La voz lee la pregunta y las opciones al aparecer (voz del equipo, no sale del navegador).", "Puede repetir la lectura cuantas veces quiera con el botón grande de audio.", "Los dibujos quedan ocultos: aparecen si falla un intento o los pide.", "Felicitaciones habladas y sin animaciones que distraigan."] },
  { k: "lectoescritura", t: "Lectura y escritura", d: "Aprende leyendo y escribiendo: la pregunta en palabras, con lo importante resaltado, y puede escribir su respuesta.",
    incluye: ["La operación escrita en palabras («¿Cuánto es tres más dos?»).", "Números, colores y palabras clave resaltados.", "Un campo para escribir la respuesta (acepta mayúsculas y tildes).", "Si el sistema elige el estilo, no usa este con menores de 6 años ni si la familia indicó que aún no lee."] },
  { k: "movimiento", t: "Movimiento", d: "Aprende haciendo: toca para contar, revienta globos, da palmadas por sílaba y cada 3 preguntas se mueve un poco.",
    incluye: ["Invita a tocar cada figura para contarla en voz alta.", "En las restas con globos, revienta los que se van y cuenta los que quedan.", "Palmadas por cada sílaba en las preguntas de palabras.", "Cada 3 preguntas, una pausa de movimiento de 15 segundos (se puede saltar)."] },
  { k: "mixto", t: "Mixto", d: "Combina dibujos, voz y juegos para tocar. Buena opción para empezar.",
    incluye: ["Escenas visibles e invitación a tocar para contar.", "Lectura en voz alta si la familia la activó.", "El sistema observa qué le ayuda más y lo propone en el historial."] },
];

/**
 * Orientación general al registrar al niño, según la condición que declara la familia.
 * No es un diagnóstico: cada niño es distinto y el sistema lo confirma con sus sesiones.
 */
export const SUGERENCIA_POR_CONDICION: Record<string, { estilos: Estilo[]; porque: string }> = {
  tdah: { estilos: ["movimiento", "visual"], porque: "Retos cortos, tocar y moverse ayudan a mantener la atención sin aburrirse." },
  tea: { estilos: ["visual", "lectoescritura"], porque: "Los apoyos visuales y una estructura clara y predecible dan tranquilidad." },
  dislexia: { estilos: ["auditivo", "visual"], porque: "Escuchar la pregunta y verla con dibujos reduce la carga de leer." },
  discalculia: { estilos: ["movimiento", "visual"], porque: "Contar tocando objetos hace los números más concretos." },
  ninguna: { estilos: ["mixto"], porque: "Combinar formas de aprender le permite descubrir cuál le gusta más." },
  otra: { estilos: ["mixto"], porque: "Empieza con un poco de todo; el sistema verá qué le funciona mejor." },
  prefiero_no_decir: { estilos: ["mixto"], porque: "Empieza con un poco de todo; el sistema verá qué le funciona mejor." },
};

/**
 * Sugerencia para una o varias condiciones: primero los estilos que sirven para TODAS (por ejemplo,
 * TDAH y dislexia → visual), después el resto, sin repetir. Como mucho 3.
 */
export function sugerenciaPara(condiciones: string[]): { estilos: Estilo[]; porque: string } {
  const lista = condiciones.map((c) => SUGERENCIA_POR_CONDICION[c]).filter(Boolean);
  if (lista.length === 0) return SUGERENCIA_POR_CONDICION.ninguna;
  if (lista.length === 1) return lista[0];
  const todos = lista.flatMap((x) => x.estilos);
  const comunes = todos.filter((e) => lista.every((x) => x.estilos.includes(e)));
  const estilos = [...new Set([...comunes, ...todos])].slice(0, 3);
  return { estilos, porque: [...new Set(lista.map((x) => x.porque))].join(" ") };
}

/** Juegos para contar: se alternan para que no se aburra. */
export type Tema = "patos" | "peces" | "manzanas" | "globos";
export const TEMAS: Record<Tema, { singular: string; plural: string; lugar: string; seVan: string; tocar: string }> = {
  patos: { singular: "patito", plural: "patitos", lugar: "estanque", seVan: "Se van", tocar: "Toca cada patito para contarlo" },
  peces: { singular: "pez", plural: "peces", lugar: "pecera", seVan: "Se van nadando", tocar: "Toca cada pez para contarlo" },
  manzanas: { singular: "manzana", plural: "manzanas", lugar: "canasta", seVan: "Nos comemos", tocar: "Toca cada manzana para contarla" },
  globos: { singular: "globo", plural: "globos", lugar: "cielo", seVan: "Revienta", tocar: "Revienta los globos y cuenta los que quedan" },
};
/** Elige el juego de cada pregunta (siempre el mismo para la misma pregunta). En las restas, los globos se pueden reventar. */
export function temaDe(id: string, tipo: "suma" | "resta", n: number): Tema {
  const lista: Tema[] = tipo === "resta" ? ["globos", "patos", "manzanas", "peces"] : ["patos", "peces", "manzanas"];
  let h = n;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return lista[h % lista.length];
}

export const COLORES: Record<string, string> = {
  rojo: "#e5484d", roja: "#e5484d", azul: "#2f5bea", verde: "#18a058", amarillo: "#f5c400", amarilla: "#f5c400",
  naranja: "#ff8a1f", gris: "#8b95a7", celeste: "#4cc3f0", morado: "#7c5cfa", morada: "#7c5cfa",
  rosado: "#f27aa8", rosada: "#f27aa8", rosa: "#f27aa8", blanco: "#f4f4f4", blanca: "#f4f4f4",
  negro: "#2b2f3a", negra: "#2b2f3a", marron: "#8a5a35", marrón: "#8a5a35", lila: "#b79cf5",
};

/** Objetos que se saben dibujar (ver Dibujos.tsx). */
export const OBJETOS = [
  "pato", "pelota", "taza", "bolsa", "mochila", "gorra", "libro", "gato", "flor", "pez", "casa", "sol", "luna", "nube", "arbol",
  "manzana", "globo",
] as const;
export type Objeto = (typeof OBJETOS)[number];

const sinTilde = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const objetoDe = (palabra: string): Objeto | null => {
  const p = sinTilde(palabra);
  return (OBJETOS as readonly string[]).includes(p) ? (p as Objeto) : null;
};

export type Escena =
  | { tipo: "suma"; a: number; b: number; tema?: Tema }
  | { tipo: "resta"; a: number; b: number; tema?: Tema }
  | { tipo: "objetos"; items: { quien: string; objeto: Objeto | null; nombre: string; color: string | null }[] }
  | { tipo: "pasos"; pasos: string[] }
  | { tipo: "palabra"; palabra: string; objeto: Objeto | null; palmadas: boolean }
  | { tipo: "medio"; medio: NonNullable<Ejercicio["medio"]> };

/** Con números grandes se dibujan decenas (bandadas de 10) y unidades sueltas. */
export const LIMITE_PATITOS = 20;

export function escenaDe(e: Ejercicio | undefined): Escena | null {
  if (!e) return null;
  if (e.medio) return { tipo: "medio", medio: e.medio };
  const t = e.enunciado.trim();

  const suma = t.match(/^(\d{1,3})\s*\+\s*(\d{1,3})\s*=/);
  if (suma && Number(suma[1]) + Number(suma[2]) <= 99) return { tipo: "suma", a: Number(suma[1]), b: Number(suma[2]), tema: temaDe(e.id, "suma", Number(suma[1])) };
  const resta = t.match(/^(\d{1,3})\s*[−\-–]\s*(\d{1,3})\s*=/);
  if (resta && Number(resta[1]) <= 99 && Number(resta[1]) >= Number(resta[2])) return { tipo: "resta", a: Number(resta[1]), b: Number(resta[2]), tema: temaDe(e.id, "resta", Number(resta[1])) };

  const palabra = t.match(/«([^»]{1,30})»/);
  if (palabra) return { tipo: "palabra", palabra: palabra[1], objeto: objetoDe(palabra[1]), palmadas: /cu[aá]ntas s[ií]labas/i.test(t) };

  const pasos = t.match(/Primero (.+?)\.\s*Luego (.+?)\.\s*Despu[eé]s (.+?)\./i);
  if (pasos) return { tipo: "pasos", pasos: [pasos[1], pasos[2], pasos[3]] };

  // «Ana tiene una bolsa verde. Luis tiene una bolsa azul.»
  const items: { quien: string; objeto: Objeto | null; nombre: string; color: string | null }[] = [];
  for (const m of t.matchAll(/([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+) tiene (?:un|una) ([a-záéíóúñ]+)(?: ([a-záéíóúñ]+))?/g)) {
    const color = m[3] && COLORES[m[3]] ? m[3] : null;
    items.push({ quien: m[1], objeto: objetoDe(m[2]), nombre: m[2], color });
  }
  if (items.length > 0 && items.some((i) => i.objeto)) return { tipo: "objetos", items: items.slice(0, 3) };
  return null;
}

export const NUMEROS = ["cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez",
  "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve", "veinte"];
const DECENAS = ["", "", "veinti", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"];
export function numeroEnPalabra(n: number): string {
  if (NUMEROS[n]) return NUMEROS[n];
  if (n > 20 && n < 30) return `veinti${NUMEROS[n - 20]}`.replace("veintidos", "veintidós").replace("veintitres", "veintitrés").replace("veintiseis", "veintiséis");
  if (n >= 30 && n < 100) return n % 10 === 0 ? DECENAS[n / 10] : `${DECENAS[Math.floor(n / 10)]} y ${NUMEROS[n % 10]}`;
  return String(n);
}

/** ¿Se muestra la escena desde el principio con este estilo? */
export const escenaVisibleAlInicio = (estilo: Estilo) => estilo !== "auditivo" && estilo !== "lectoescritura";

/** La pregunta escrita en palabras (para el estilo de lectura y escritura). */
export function enPalabras(enunciado: string): string | null {
  const m = enunciado.match(/^(\d{1,2})\s*([+−\-–])\s*(\d{1,2})\s*=/);
  if (!m) return null;
  const op = m[2] === "+" ? "más" : "menos";
  return `¿Cuánto es ${numeroEnPalabra(Number(m[1]))} ${op} ${numeroEnPalabra(Number(m[3]))}?`;
}
/** ¿Se puede tocar para contar? (siempre se puede; en «movimiento» se invita a hacerlo) */
export const invitaATocar = (estilo: Estilo) => estilo === "movimiento" || estilo === "mixto";
