import { describe, expect, it } from "vitest";
import { ajustesDeVarias, alternar, normalizar, porQueFiltroVarias, textoCondiciones } from "./condiciones";
import { sugerenciaPara } from "../aprendizaje/escenas";

describe("varias condiciones", () => {
  it("normaliza igual que el backend", () => {
    expect(normalizar(["dislexia", "tdah"])).toEqual(["tdah", "dislexia"]);
    expect(normalizar(["ninguna", "tea"])).toEqual(["tea"]);
    expect(normalizar([])).toEqual(["ninguna"]);
  });
  it("«ninguna» y «prefiero no decirlo» son excluyentes al marcar", () => {
    expect(alternar(["tdah"], "dislexia")).toEqual(["tdah", "dislexia"]);
    expect(alternar(["tdah", "dislexia"], "ninguna")).toEqual(["ninguna"]);
    expect(alternar(["ninguna"], "tea")).toEqual(["tea"]);
    expect(alternar(["tea"], "tea")).toEqual(["ninguna"]);
  });
  it("TEA manda en la cámara y se usa el ritmo más corto", () => {
    expect(ajustesDeVarias(["tdah", "tea"])).toEqual({ perfil: "tea", calmadas: true, sesionMin: 10, pausaCadaMin: 5 });
    expect(ajustesDeVarias(["tea", "dislexia"])).toEqual({ perfil: "tea", calmadas: true, sesionMin: 15, pausaCadaMin: 8 });
    expect(ajustesDeVarias(["dislexia"]).perfil).toBe("estandar");
    expect(porQueFiltroVarias(["tdah", "tea"])).toContain("TEA, el más prudente");
    expect(textoCondiciones(["dislexia", "tdah"])).toBe("TDAH y Dislexia");
  });
  it("sugiere primero el estilo que sirve para todas", () => {
    expect(sugerenciaPara(["tdah", "dislexia"]).estilos[0]).toBe("visual");
    expect(sugerenciaPara(["tea"]).estilos).toEqual(["visual", "lectoescritura"]);
  });
});
