import { describe, expect, it } from "vitest";
import { CUENTOS, pasoDe } from "../cuentos";
import { MUNDO_IDS } from "../mundos";

describe("cuentos", () => {
  it("hay un cuento por mundo, con el niño y su compañero como protagonistas", () => {
    for (const m of [...MUNDO_IDS, "casa" as const]) {
      const c = CUENTOS[m];
      expect(c.pasos.length).toBeGreaterThanOrEqual(5);
      expect(c.intro("Ana", "Bambú")).toContain("Ana");
      expect(c.intro("Ana", "Bambú")).toContain("Bambú");
      expect(c.final("Ana", "Bambú")).toContain("Ana");
    }
  });
  it("solo avanza con aciertos y no se sale de los pasos", () => {
    const c = CUENTOS.oceano;
    expect(pasoDe(c, 0)).toBeNull();
    expect(pasoDe(c, 1)).toBe(c.pasos[0]);
    expect(pasoDe(c, 99)).toBe(c.pasos[c.pasos.length - 1]);
  });
});
