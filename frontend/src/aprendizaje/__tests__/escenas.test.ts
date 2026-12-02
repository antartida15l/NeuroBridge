import { describe, expect, it } from "vitest";
import { escenaDe } from "../escenas";

const ej = (enunciado: string, extra = {}) => ({ id: "x", nivel: 1, tipo: "opcion_multiple", enunciado, opciones: ["1", "2"], ...extra });

describe("escenaDe", () => {
  it("sumas y restas se dibujan con patitos", () => {
    expect(escenaDe(ej("2 + 3 = ?"))).toMatchObject({ tipo: "suma", a: 2, b: 3 });
    expect(escenaDe(ej("10 − 9 = ?"))).toMatchObject({ tipo: "resta", a: 10, b: 9 });
    expect(escenaDe(ej("128 + 47 = ?"))).toBeNull(); // demasiado grande para dibujar
  });
  it("las sílabas muestran la palabra y, si se pregunta cuántas, palmadas", () => {
    expect(escenaDe(ej("¿Cuántas sílabas tiene «árbol»? (aplaude al decirla)"))).toEqual({ tipo: "palabra", palabra: "árbol", objeto: "arbol", palmadas: true });
    expect(escenaDe(ej("¿Con qué sílaba empieza «camino»?"))).toMatchObject({ tipo: "palabra", objeto: null, palmadas: false });
  });
  it("las historias se separan en pasos y los objetos llevan su color", () => {
    expect(escenaDe(ej("Primero Ana se levantó. Luego Ana fue a la escuela. Después Ana cenó. ¿Qué hizo primero?"))).toMatchObject({ tipo: "pasos", pasos: ["Ana se levantó", "Ana fue a la escuela", "Ana cenó"] });
    expect(escenaDe(ej("Lucía tiene una bolsa verde. Luis tiene una bolsa azul. ¿De qué color es la bolsa de Lucía?"))).toMatchObject({
      tipo: "objetos", items: [{ quien: "Lucía", objeto: "bolsa", color: "verde" }, { quien: "Luis", objeto: "bolsa", color: "azul" }],
    });
  });
  it("si el ejercicio trae imagen o video, se usa eso", () => {
    const medio = { tipo: "video" as const, src: "/medios/patos.mp4", alt: "Patos nadando" };
    expect(escenaDe(ej("2 + 3 = ?", { medio }))).toEqual({ tipo: "medio", medio });
  });
});

describe("juegos y lectura", () => {
  it("cada pregunta tiene su juego y siempre el mismo", async () => {
    const { temaDe, enPalabras, numeroEnPalabra } = await import("../escenas");
    expect(temaDe("abc", "suma", 3)).toBe(temaDe("abc", "suma", 3));
    const temas = new Set(Array.from({ length: 40 }, (_, i) => temaDe(`id-${i}`, "resta", i)));
    expect(temas.has("globos")).toBe(true);
    expect(temas.size).toBeGreaterThan(2);
    expect(enPalabras("8 − 3 = ?")).toBe("¿Cuánto es ocho menos tres?");
    expect(numeroEnPalabra(42)).toBe("cuarenta y dos");
    expect(numeroEnPalabra(23)).toBe("veintitrés");
  });
});
