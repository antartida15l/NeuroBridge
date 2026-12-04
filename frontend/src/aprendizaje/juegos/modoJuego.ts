/**
 * Qué juego toca en cada pregunta. Son formas distintas de RESPONDER la misma pregunta: la respuesta
 * siempre se valida en el servidor igual que con los botones (elegir la opción i).
 *
 * - arrastrar: sumas y restas chicas (hasta 10). Pone o saca objetos del mundo en la canasta y cuenta.
 * - palabra:   «¿Con qué sílaba empieza/termina «pato»?». Arrastra la sílaba al hueco de la palabra.
 * - atrapa:    las respuestas flotan como burbujas o globos; se toca la correcta. Sin tiempo ni vidas.
 * - botones:   las respuestas de siempre.
 *
 * Es predecible (importante en TEA): depende del estilo y de la pregunta, nunca del azar.
 * Con «animaciones calmadas», o si el niño eligió responder con botones, siempre botones.
 */
import type { Estilo } from "../escenas";

export type ModoJuego = "botones" | "arrastrar" | "palabra" | "atrapa";

export type Cuenta = { op: "suma" | "resta"; a: number; b: number };
export type Hueco = { palabra: string; donde: "empieza" | "termina" };

const MAX_ARRASTRE = 10;

/** «3 + 2 = ?» o «7 − 4 = ?» con números chicos. */
export function leerCuenta(enunciado: string, opciones: string[]): Cuenta | null {
  const m = enunciado.trim().match(/^(\d{1,2})\s*([+\-−])\s*(\d{1,2})\s*=/);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[3]);
  const op = m[2] === "+" ? "suma" : "resta";
  const valores = opciones.map((o) => Number(o.trim()));
  if (valores.some((v) => !Number.isInteger(v) || v < 0 || v > MAX_ARRASTRE)) return null;
  if (op === "suma" && a + b > MAX_ARRASTRE) return null;
  if (op === "resta" && (a > MAX_ARRASTRE || b > a)) return null;
  return { op, a, b };
}

/** «¿Con qué sílaba empieza «pato»?» → { palabra: "pato", donde: "empieza" }. */
export function leerHueco(enunciado: string, opciones: string[]): Hueco | null {
  const m = enunciado.match(/(empieza|termina)\s*[«"“]([a-záéíóúüñ]+)[»"”]/i);
  if (!m) return null;
  if (!opciones.every((o) => /^[a-záéíóúüñ]{1,4}$/i.test(o.trim()))) return null;
  return { palabra: m[2].toLowerCase(), donde: m[1].toLowerCase() as Hueco["donde"] };
}

export function modoJuego(p: {
  enunciado: string;
  opciones: string[];
  estilo: Estilo;
  indice: number;
  calmado: boolean;
  soloBotones: boolean;
}): ModoJuego {
  if (p.calmado || p.soloBotones || p.opciones.length < 2 || p.opciones.length > 4) return "botones";
  const manos: ModoJuego | null = leerCuenta(p.enunciado, p.opciones) ? "arrastrar" : leerHueco(p.enunciado, p.opciones) ? "palabra" : null;
  switch (p.estilo) {
    case "movimiento":
      return manos ?? "atrapa";
    case "visual":
      return p.indice % 2 === 1 && manos ? manos : "botones";
    case "mixto": {
      const turno = p.indice % 3;
      if (turno === 1) return manos ?? "atrapa";
      return turno === 2 ? "atrapa" : "botones";
    }
    default:
      // Auditivo y lectura y escritura: la voz y el texto son el centro; respuestas de siempre
      return "botones";
  }
}

export const NOMBRE_JUEGO: Record<Exclude<ModoJuego, "botones">, string> = {
  arrastrar: "Arrastra y cuenta",
  palabra: "Arma la palabra",
  atrapa: "Atrapa la respuesta",
};
