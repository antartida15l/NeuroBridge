import { describe, expect, it } from "vitest";
import catalogo from "../../../public/imagenes/catalogo.json";
import { itemDe, MUNDO_IDS, type Catalogo } from "../mundos";

const cat = catalogo as unknown as Catalogo;

describe("mundos con fotos", () => {
  it("cada mundo tiene 5 fotos con nombres en singular y plural", () => {
    for (const m of MUNDO_IDS) {
      const items = cat.temas[m]?.items ?? [];
      expect(items.length, m).toBe(5);
      for (const i of items) {
        expect(i.singular && i.plural && i.src.endsWith(".webp")).toBeTruthy();
        expect(["cc0", "pdm"]).toContain(i.licencia);
      }
    }
    expect(cat.companeros.length).toBe(8);
  });

  it("la misma pregunta siempre trae la misma foto, y sin mundo no hay foto", () => {
    expect(itemDe(cat, "oceano", "abc")).toEqual(itemDe(cat, "oceano", "abc"));
    expect(itemDe(cat, null, "abc")).toBeNull();
    const distintas = new Set(["a", "b", "c", "d", "e", "f", "g", "h"].map((k) => itemDe(cat, "selva", k)?.clave));
    expect(distintas.size).toBeGreaterThan(1);
  });
});
