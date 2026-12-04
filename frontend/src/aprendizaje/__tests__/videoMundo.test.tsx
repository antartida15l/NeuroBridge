import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import VideoMundo from "../VideoMundo";
import { misionDelVideo } from "../cuentos";
import { esNatural, VOCES_NATURALES } from "../../audio/piper";

let raiz: Root; let div: HTMLDivElement;
beforeEach(() => { vi.useFakeTimers(); div = document.createElement("div"); document.body.appendChild(div); raiz = createRoot(div); });
afterEach(() => { act(() => raiz.unmount()); div.remove(); vi.useRealTimers(); });

describe("Video del mundo antes de la práctica", () => {
  it("saluda al niño, narra la misión del video al llegar a esa escena y se salta con «¡A jugar!»", () => {
    const decir = vi.fn(); const onFin = vi.fn();
    act(() => raiz.render(<VideoMundo mundo="oceano" animal="zorro" nombreNino="Luis" decir={decir} onFin={onFin} onFallo={() => {}} />));
    act(() => vi.advanceTimersByTime(500));
    expect(decir).toHaveBeenCalledWith("¡Mira, Luis! ¡Vamos al mundo Océano!");
    const v = div.querySelector("video")!;
    Object.defineProperty(v, "duration", { value: 14, configurable: true });
    Object.defineProperty(v, "currentTime", { value: 9, configurable: true });
    act(() => { v.dispatchEvent(new Event("timeupdate")); });
    expect(decir).toHaveBeenLastCalledWith(misionDelVideo("oceano"));
    expect(div.textContent).toContain("¡Ayudemos a Polo, Luis!");
    act(() => (div.querySelector("[data-testid=video-jugar]") as HTMLButtonElement).click());
    expect(onFin).toHaveBeenCalled();
  });

  it("si el video no carga, avisa para usar la entrada animada", () => {
    const onFallo = vi.fn();
    act(() => raiz.render(<VideoMundo mundo="espacio" nombreNino="Ana" decir={() => {}} onFin={() => {}} onFallo={onFallo} />));
    act(() => { div.querySelector("video")!.dispatchEvent(new Event("error")); });
    expect(onFallo).toHaveBeenCalled();
  });

  it("la misión del video es la misma que se ve en pantalla", () => {
    expect(misionDelVideo("oceano")).toBe("Tú y Polo bajan al fondo del mar. ¡El faro del arrecife se apagó!");
  });
});

describe("Voces naturales", () => {
  it("solo acepta las voces gratuitas incluidas", () => {
    expect(VOCES_NATURALES.map((v) => v.id)).toEqual(["es_MX-claude-high", "es_MX-ald-medium"]);
    expect(esNatural("piper:es_MX-claude-high")).toBe(true);
    expect(esNatural("piper:en_US-amy-low")).toBe(false);
    expect(esNatural("Microsoft Sabina")).toBe(false);
  });
});
