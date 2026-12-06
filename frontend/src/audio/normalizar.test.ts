import { describe, expect, it } from "vitest";
import { frasesParaVoz, hablable } from "./normalizar";

describe("texto para hablar", () => {
  it.each([
    ["3 + 2 = ?", "¿Cuánto es 3 más 2?"],
    ["7 − 4 = ?", "¿Cuánto es 7 menos 4?"],
    ["32 + 48 = ?", "¿Cuánto es 32 más 48?"],
    ["A: 5.", "A, 5."],
    ["¿Con qué sílaba empieza «pato»?", "¿Con qué sílaba empieza pato?"],
    ["¿Cuántas sílabas tiene «silla»? (aplaude al decirla)", "¿Cuántas sílabas tiene silla? Aplaude al decirla."],
    ["¡Muy bien!", "¡Muy bien!"],
  ])("%s → %s", (entrada, salida) => expect(hablable(entrada)).toBe(salida));

  it("trocea la pregunta y sus opciones", () => {
    expect(frasesParaVoz(["3 + 2 = ?", "A: 4.", "B: 5."])).toEqual(["¿Cuánto es 3 más 2?", "A, 4.", "B, 5."]);
  });
});

import { pausaEntre } from "./voz";

describe("pausas entre frases", () => {
  it("deja más aire después de una pregunta y más aún con la velocidad lenta", () => {
    expect(pausaEntre("¿Cuánto es 2 más 3?", 1)).toBeGreaterThan(pausaEntre("A, 4.", 1));
    expect(pausaEntre("A, 4.", 0.72)).toBeGreaterThan(pausaEntre("A, 4.", 0.88));
  });
});
