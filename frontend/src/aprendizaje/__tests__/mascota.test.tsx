import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createRoot } from "react-dom/client";
import { act } from "react";
import Mascota, { ANIMALES, esAnimal } from "../Mascota";
import EntradaMundo from "../EntradaMundo";

const html = (el: JSX.Element) => renderToStaticMarkup(el);

describe("Mascota", () => {
  it("dibuja los 8 compañeros sin fotos", () => {
    expect(ANIMALES).toEqual(["perrito", "gatito", "conejo", "panda", "buho", "pinguino", "zorro", "tortuga"]);
    for (const a of ANIMALES) {
      const h = html(<Mascota animal={a} />);
      expect(h).toContain(`masc-${a}`);
      expect(h).not.toContain("<img");
    }
  });

  it("gana accesorios con la etapa y nunca los pierde", () => {
    expect(html(<Mascota animal="zorro" etapa={0} />)).not.toContain("m-capa");
    const heroe = html(<Mascota animal="zorro" etapa={3} />);
    expect(heroe).toContain("m-capa");
    expect(heroe).not.toContain("m-corona");
    const leyenda = html(<Mascota animal="zorro" etapa={4} />);
    expect(leyenda).toContain("m-capa");
    expect(leyenda).toContain("m-corona");
    expect(leyenda).toContain("m-aura");
  });

  it("cambia la cara según el estado y solo celebra con chispas", () => {
    expect(html(<Mascota animal="gatito" estado="celebra" />)).toContain("m-chispas");
    expect(html(<Mascota animal="gatito" estado="feliz" />)).not.toContain("m-chispas");
    expect(html(<Mascota animal="gatito" estado="feliz" />)).toContain("est-feliz");
  });

  it("es decorativa salvo que se le dé una etiqueta", () => {
    expect(html(<Mascota animal="panda" />)).toContain('aria-hidden="true"');
    expect(html(<Mascota animal="panda" etiqueta="Tu compañero Bambú" />)).toContain('role="img"');
  });

  it("un animal desconocido no rompe la pantalla", () => {
    expect(esAnimal("dragon")).toBe(false);
    expect(html(<Mascota animal="dragon" />)).toContain("<svg");
  });
});

describe("EntradaMundo", () => {
  it("se puede saltar con «¡A jugar!» y termina sola", () => {
    vi.useFakeTimers();
    const div = document.createElement("div");
    document.body.appendChild(div);
    const onFin = vi.fn();
    const raiz = createRoot(div);
    act(() => raiz.render(<EntradaMundo mundo="espacio" animal="buho" subtitulo="Rumbo a Saturno" onFin={onFin} />));
    expect(div.textContent).toContain("¡Llegamos al Espacio!");
    expect(document.activeElement?.textContent).toContain("¡A jugar!");
    act(() => (div.querySelector("[data-testid=entrada-jugar]") as HTMLButtonElement).click());
    expect(onFin).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(4000));
    expect(onFin).toHaveBeenCalledTimes(2);
    act(() => raiz.unmount());
    vi.useRealTimers();
  });

  it("con animaciones calmadas no lleva decoraciones que flotan", () => {
    const h = html(<EntradaMundo mundo="oceano" calmado onFin={() => {}} />);
    expect(h).toContain("entrada corta");
    expect(h).not.toContain("deco-flotar");
  });
});
