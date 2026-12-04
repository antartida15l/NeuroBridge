import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import EntradaMundo, { marcarPelicula, peliculaVista, tiempos } from "../EntradaMundo";
import CineMundos from "../CineMundos";

let raiz: Root; let div: HTMLDivElement;
beforeEach(() => { vi.useFakeTimers(); div = document.createElement("div"); document.body.appendChild(div); raiz = createRoot(div); localStorage.clear(); });
afterEach(() => { act(() => raiz.unmount()); div.remove(); vi.useRealTimers(); });

const fotos = ["delfin", "pez", "tortuga"].map((c) => ({ clave: c, singular: c, plural: `${c}s`, src: `imagenes/oceano/${c}.webp`, autor: "", licencia: "", fuente: "" }));

describe("Película del mundo", () => {
  it("la primera vez muestra portal, recorrido y misión narrada, y termina sola", () => {
    const decir = vi.fn(); const onFin = vi.fn();
    const narracion = "Tú y Polo bajan al fondo del mar.";
    act(() => raiz.render(<EntradaMundo mundo="oceano" fotos={fotos} animal="pinguino" subtitulo="El faro del arrecife" narracion={narracion} completa decir={decir} onFin={onFin} />));
    const [t0, t1, t2] = tiempos(true, false, narracion);
    expect(div.querySelector("[data-escena]")!.getAttribute("data-escena")).toBe("0");
    act(() => vi.advanceTimersByTime(t0));
    expect(div.querySelector("[data-testid=pelicula-recorrido]")!.textContent).toContain("Delfins");
    act(() => vi.advanceTimersByTime(t1));
    expect(div.querySelector("[data-testid=pelicula-mision]")!.textContent).toContain(narracion);
    act(() => vi.advanceTimersByTime(400));
    expect(decir).toHaveBeenCalledWith(narracion);
    act(() => vi.advanceTimersByTime(t2));
    expect(onFin).toHaveBeenCalledTimes(1);
    expect(decir).toHaveBeenCalledTimes(1);
  });

  it("las siguientes veces es solo la entrada corta, con la misión narrada", () => {
    const decir = vi.fn();
    act(() => raiz.render(<EntradaMundo mundo="oceano" fotos={fotos} narracion="Hola" decir={decir} onFin={() => {}} />));
    expect(div.querySelector(".entrada-puntos")).toBeNull();
    act(() => vi.advanceTimersByTime(800));
    expect(decir).toHaveBeenCalledWith("Hola");
  });

  it("recuerda qué películas vio cada niño", () => {
    expect(peliculaVista("n1", "oceano")).toBe(false);
    marcarPelicula("n1", "oceano");
    expect(peliculaVista("n1", "oceano")).toBe(true);
    expect(peliculaVista("n2", "oceano")).toBe(false);
  });
});

describe("Cine de mundos", () => {
  it("muestra los carteles de los mundos permitidos y abre la sala con el video", () => {
    act(() => raiz.render(<CineMundos mundos={["oceano", "espacio"]} decir={() => {}} />));
    expect(div.querySelectorAll(".cine-cartel")).toHaveLength(2);
    act(() => (div.querySelector("[data-testid=cine-espacio]") as HTMLButtonElement).click());
    const video = div.querySelector("[data-testid=video-mundo]") as HTMLVideoElement;
    expect(video.getAttribute("src")).toContain("videos/mundos/espacio.mp4");
    act(() => (div.querySelector("[aria-label='Cerrar el video']") as HTMLButtonElement).click());
    expect(div.querySelector("[data-testid=sala-cine]")).toBeNull();
  });
});
