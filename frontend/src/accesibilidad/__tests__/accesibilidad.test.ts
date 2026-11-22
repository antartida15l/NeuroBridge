import { beforeEach, describe, expect, it } from "vitest";
import { aplicar, cargar, guardar, POR_DEFECTO } from "../preferencias";
import { elegirVoz } from "../voz";

describe("preferencias", () => {
  beforeEach(() => window.localStorage.clear());

  it("sin nada guardado usa los valores de fábrica", () => {
    expect(cargar()).toEqual(POR_DEFECTO);
  });

  it("guarda y recupera", () => {
    const p = {
      tamano: "grande",
      altoContraste: true,
      letraEspaciada: true,
      leerAutomatico: true,
      avisosDeVoz: false,
    } as const;

    guardar({ ...p });
    expect(cargar()).toEqual(p);
  });

  it("ignora datos corruptos o con valores raros", () => {
    window.localStorage.setItem("nb_accesibilidad", "{no es json");
    expect(cargar()).toEqual(POR_DEFECTO);

    window.localStorage.setItem(
      "nb_accesibilidad",
      JSON.stringify({ tamano: "gigante", altoContraste: "si", x: 1 })
    );
    expect(cargar()).toEqual(POR_DEFECTO);

    window.localStorage.setItem("nb_accesibilidad", "null");
    expect(cargar()).toEqual(POR_DEFECTO);
  });

  it("aplica los atributos en la raíz", () => {
    const raiz = document.createElement("html");

    aplicar(
      {
        tamano: "muy_grande",
        altoContraste: true,
        letraEspaciada: false,
        leerAutomatico: false,
        avisosDeVoz: true,
      },
      raiz
    );

    expect(raiz.dataset.tamano).toBe("muy_grande");
    expect(raiz.dataset.contraste).toBe("alto");
    expect(raiz.dataset.letra).toBe("normal");
  });
});

describe("elegirVoz", () => {
  const v = (lang: string, localService: boolean, extra = {}) => ({
    lang,
    localService,
    ...extra,
  });

  it("nunca elige una voz remota", () => {
    expect(
      elegirVoz([v("es-ES", false), v("es-MX", false)])
    ).toBeNull();
  });

  it("ignora los idiomas que no son español", () => {
    expect(
      elegirVoz([v("en-US", true), v("fr-FR", true)])
    ).toBeNull();
  });

  it("prefiere el español latinoamericano local", () => {
    const elegida = elegirVoz([
      v("es-ES", true),
      v("es-MX", true),
      v("es-ES", false),
    ]);

    expect(elegida?.lang).toBe("es-MX");
  });

  it("acepta es_419 con guion bajo", () => {
    expect(elegirVoz([v("es_419", true)])?.lang).toBe("es_419");
  });

  it("si no hay voces devuelve null", () => {
    expect(elegirVoz([])).toBeNull();
  });
});