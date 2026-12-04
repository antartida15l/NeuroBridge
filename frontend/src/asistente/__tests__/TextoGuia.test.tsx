import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import TextoGuia, { bloques } from "../TextoGuia";

const html = (t: string) => renderToStaticMarkup(<TextoGuia texto={t} />);

describe("TextoGuia", () => {
  it("convierte negritas y cursivas sin mostrar asteriscos", () => {
    const h = html("Tu hijo va **muy bien** en *sumas*.");
    expect(h).toContain("<strong>muy bien</strong>");
    expect(h).toContain("<em>sumas</em>");
    expect(h).not.toContain("*");
  });

  it("agrupa las viñetas seguidas en una sola lista (con -, * o •)", () => {
    expect(bloques("Ideas:\n- una\n* dos\n• tres\nFin")).toEqual([
      { tipo: "p", texto: "Ideas:" },
      { tipo: "ul", items: ["una", "dos", "tres"] },
      { tipo: "p", texto: "Fin" },
    ]);
  });

  it("listas numeradas y títulos", () => {
    const h = html("## Pasos\n1. Respirar\n2. Volver");
    expect(h).toContain("<strong>Pasos</strong>");
    expect(h).toContain("<ol><li>Respirar</li><li>Volver</li></ol>");
  });

  it("nunca inyecta HTML que venga en el texto", () => {
    const h = html('<img src=x onerror="alert(1)"> **hola**');
    expect(h).not.toContain("<img");
    expect(h).toContain("&lt;img");
  });

  it("un asterisco suelto se deja tal cual", () => {
    expect(html("5 * 3 = 15")).toContain("5 * 3 = 15");
  });
});
