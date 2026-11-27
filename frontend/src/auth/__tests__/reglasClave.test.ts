import { describe, expect, it } from "vitest";
import { claveValida, nivelClave, reglasClave } from "../reglasClave";

const fallas = (c: string, email = "familia@test.pe") => reglasClave(c, email).filter((r) => !r.cumple).map((r) => r.id);

describe("reglasClave (igual que el servidor)", () => {
  it.each(["Clave-larga-123", "Mi perro Toby 2024!", "Ñandú.Feliz_88"])("acepta %s", (c) => {
    expect(claveValida(c, "familia@test.pe")).toBe(true);
  });

  it.each([
    ["Corta-1", "largo"],
    ["clave-larga-123", "mayuscula"],
    ["CLAVE-LARGA-123", "minuscula"],
    ["Clave-larga-abc", "numero"],
    ["ClaveLarga1234", "simbolo"],
    ["Claaaave-123x", "repeticion"],
    ["Password-123", "conocida"],
    ["Familia-2024!", "correo"],
  ])("detecta lo que falta en %s", (c, id) => {
    expect(fallas(c)).toContain(id);
  });

  it("la barra sube a medida que se cumplen las reglas", () => {
    expect(nivelClave("")).toBe(0);
    expect(nivelClave("abc")).toBe(1);
    expect(nivelClave("Clave-larga-123")).toBe(4);
    expect(nivelClave("Clave-12.x")).toBe(3);
  });
});
