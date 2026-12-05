/**
 * Texto para hablar: lo que se ve en pantalla no siempre se lee bien en voz alta.
 *   «3 + 2 = ?»        → «¿Cuánto es 3 más 2?»
 *   «7 − 4 = ?»        → «¿Cuánto es 7 menos 4?»
 *   «A: 5.»            → «A, 5.»
 *   «¿Con qué sílaba empieza «pato»?» → sin comillas angulares
 * Sin dependencias: lo usan voz.ts y el script que pregraba la voz premium (scripts/exportar-frases.ts),
 * así la frase que suena y la frase pregrabada son exactamente la misma.
 */

/** Parte en oraciones cortas (algunas voces cortan las frases largas). */
export function trocear(textos: string | string[]): string[] {
  const lista = Array.isArray(textos) ? textos : [textos];
  // No se corta en «:» para que «A: 5.» suene de corrido
  return lista.flatMap((t) => t.split(/(?<=[.!?;])\s+/)).map((t) => t.trim()).filter(Boolean);
}

export function hablable(texto: string): string {
  let t = texto.normalize("NFC");
  // Operaciones: «a + b = ?» como pregunta natural
  t = t.replace(/^\s*(\d+)\s*([+\-−×x÷])\s*(\d+)\s*=\s*\?\s*$/u, (_m, a: string, op: string, b: string) =>
    `¿Cuánto es ${a} ${OPERACION[op] ?? op} ${b}?`);
  t = t.replace(/(\d)\s*\+\s*(\d)/g, "$1 más $2")
    .replace(/(\d)\s*[−-]\s*(\d)/g, "$1 menos $2")
    .replace(/(\d)\s*[×x]\s*(\d)/g, "$1 por $2")
    .replace(/(\d)\s*÷\s*(\d)/g, "$1 entre $2")
    .replace(/\s*=\s*\?/g, "?")
    .replace(/\s*=\s*/g, " es igual a ");
  // Opción con letra: «A: 5.» se dice «A, 5.»
  t = t.replace(/^([A-F]):\s*/, "$1, ");
  // Comillas y paréntesis no se pronuncian
  // Un paréntesis es una indicación aparte: «… «silla»? (aplaude)» → «… silla? Aplaude.»
  t = t.replace(/\s*\(([^)]+)\)/g, (_m, c: string) => `. ${c.trim().charAt(0).toUpperCase()}${c.trim().slice(1)}.`);
  t = t.replace(/[«»“”"]/g, "").replace(/…/g, ".").replace(/([?!])\./g, "$1").replace(/\.{2,}/g, ".");
  t = t.replace(/\s+,/g, ",").replace(/,\s*,/g, ",").replace(/,\s*([.!?])/g, "$1").replace(/\s+/g, " ").trim();
  t = t.replace(/^[\s.,;:]+/, ""); // un fragmento no empieza con puntuación suelta
  return t;
}

const OPERACION: Record<string, string> = { "+": "más", "-": "menos", "−": "menos", "×": "por", x: "por", "÷": "entre" };

/** Frases listas para la voz: troceadas y en forma hablable. */
export const frasesParaVoz = (textos: string | string[]) => trocear(textos).map(hablable).filter(Boolean);
