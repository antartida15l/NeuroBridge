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
  it("el video suena solo (trae su narración): la app no habla encima y la mascota del niño anima", () => {
    const onFin = vi.fn();
    act(() => raiz.render(<VideoMundo mundo="oceano" animal="zorro" nombreNino="Luis" onFin={onFin} onFallo={() => {}} />));
    expect(div.textContent).toContain("¡Mira, Luis! ¡Vamos al mundo Océano!");
    const v = div.querySelector("video")!;
    expect(v.muted).toBe(false);
    Object.defineProperty(v, "duration", { value: 32, configurable: true });
    Object.defineProperty(v, "currentTime", { value: 22, configurable: true });
    act(() => { v.dispatchEvent(new Event("timeupdate")); });
    expect(div.textContent).toContain("¡Ayudemos a Polo, Luis!");
    act(() => (div.querySelector("[data-testid=video-jugar]") as HTMLButtonElement).click());
    expect(onFin).toHaveBeenCalled();
  });

  it("si el video no carga, avisa para usar la entrada animada", () => {
    const onFallo = vi.fn();
    act(() => raiz.render(<VideoMundo mundo="espacio" nombreNino="Ana" onFin={() => {}} onFallo={onFallo} />));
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
