import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { marcarIntro, useIntroActiva } from "../introEstado";

// Habilita act() fuera de un entorno de testing-library
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Sonda() {
  return <span>{useIntroActiva() ? "intro" : "libre"}</span>;
}

describe("estado de la intro (para que el aviso no salga encima)", () => {
  afterEach(() => { document.body.innerHTML = ""; marcarIntro(false, false); });

  it("mientras la intro está activa avisa que hay que esperar, y libera al terminar", () => {
    marcarIntro(true, false); // como hace Intro antes del primer render
    const div = document.createElement("div");
    document.body.appendChild(div);
    const raiz = createRoot(div);
    act(() => raiz.render(<Sonda />));
    expect(div.textContent).toBe("intro");

    act(() => marcarIntro(false));
    expect(div.textContent).toBe("libre");
    act(() => raiz.unmount());
  });

  it("sin intro (?sinintro o reducir movimiento) no bloquea nada", () => {
    const div = document.createElement("div");
    document.body.appendChild(div);
    const raiz = createRoot(div);
    act(() => raiz.render(<Sonda />));
    expect(div.textContent).toBe("libre");
    act(() => raiz.unmount());
  });
});
