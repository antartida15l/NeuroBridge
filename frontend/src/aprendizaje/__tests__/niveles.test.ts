import { describe, expect, it } from "vitest";
import { ESTILOS } from "../escenas";
import { fraseAvance, leerAvance, MODOS, mundoDe } from "../niveles";

describe("niveles para niños", () => {
  it("lee el avance del cierre y tolera datos ausentes", () => {
    expect(leerAvance(undefined)).toBeNull();
    expect(leerAvance({ dominio: { nivel_antes: 1 } })).toBeNull();
    expect(leerAvance({ dominio: { nivel_antes: 1, nivel_despues: 2, progreso: 0 } })).toMatchObject({ nivel_despues: 2, nivel_max: 3 });
  });

  it("celebra al subir y nunca dice que bajó", () => {
    expect(fraseAvance({ nivel_antes: 1, nivel_despues: 2 })).toBe("¡Subiste a la Montaña!");
    const bajada = fraseAvance({ nivel_antes: 2, nivel_despues: 1 });
    expect(bajada).toMatch(/Jardín/);
    expect(bajada).not.toMatch(/baj/i);
  });

  it("anima según el progreso hacia el siguiente mundo", () => {
    expect(fraseAvance({ nivel_antes: 1, nivel_despues: 1, progreso: 0.8 })).toBe("¡Ya casi llegas a la Montaña!");
    expect(fraseAvance({ nivel_antes: 3, nivel_despues: 3, progreso: 0.9, nivel_max: 3 })).toBe("¡Dominas el Espacio!");
  });

  it("acota el mundo y cada estilo tiene su modo y su detalle", () => {
    expect(mundoDe(0).n).toBe(1);
    expect(mundoDe(9).n).toBe(3);
    for (const e of ESTILOS) {
      expect(MODOS[e.k].titulo.length).toBeGreaterThan(3);
      expect(e.incluye.length).toBeGreaterThanOrEqual(3);
    }
  });
});
