import { afterEach, describe, expect, it, vi } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { leerCuenta, leerHueco, modoJuego } from "../juegos/modoJuego";
import ArrastrarContar from "../juegos/ArrastrarContar";
import ArmaPalabra from "../juegos/ArmaPalabra";
import AtrapaRespuesta from "../juegos/AtrapaRespuesta";
import MemoriaMundo from "../juegos/MemoriaMundo";

let raiz: Root | null = null;
let div: HTMLDivElement;
function montar(el: JSX.Element) {
  div = document.createElement("div");
  document.body.appendChild(div);
  raiz = createRoot(div);
  act(() => raiz!.render(el));
  return div;
}
const tocar = (sel: string) => act(() => (div.querySelector(sel) as HTMLButtonElement).click());
afterEach(() => { act(() => raiz?.unmount()); raiz = null; div?.remove(); });

describe("modoJuego", () => {
  const base = { estilo: "movimiento" as const, indice: 0, calmado: false, soloBotones: false };
  it("lee sumas y restas chicas, no las grandes", () => {
    expect(leerCuenta("3 + 2 = ?", ["4", "5", "6"])).toEqual({ op: "suma", a: 3, b: 2 });
    expect(leerCuenta("7 − 4 = ?", ["3", "2", "4"])).toEqual({ op: "resta", a: 7, b: 4 });
    expect(leerCuenta("32 + 48 = ?", ["80", "16", "79"])).toBeNull();
    expect(leerCuenta("6 + 5 = ?", ["11", "10", "12"])).toBeNull();
  });
  it("lee el hueco de las preguntas de sílabas", () => {
    expect(leerHueco("¿Con qué sílaba empieza «pato»?", ["pe", "be", "pa"])).toEqual({ palabra: "pato", donde: "empieza" });
    expect(leerHueco("¿Con qué sílaba termina «bota»?", ["co", "ta", "sa"])).toEqual({ palabra: "bota", donde: "termina" });
    expect(leerHueco("¿Cuántas sílabas tiene «silla»?", ["4", "1", "2"])).toBeNull();
  });
  it("elige el juego por estilo, de forma predecible", () => {
    expect(modoJuego({ ...base, enunciado: "3 + 2 = ?", opciones: ["4", "5", "6"] })).toBe("arrastrar");
    expect(modoJuego({ ...base, enunciado: "¿Con qué sílaba empieza «pato»?", opciones: ["pe", "be", "pa"] })).toBe("palabra");
    expect(modoJuego({ ...base, enunciado: "32 + 48 = ?", opciones: ["80", "16", "79"] })).toBe("atrapa");
    expect(modoJuego({ ...base, estilo: "auditivo", enunciado: "3 + 2 = ?", opciones: ["4", "5"] })).toBe("botones");
    expect(modoJuego({ ...base, estilo: "mixto", indice: 0, enunciado: "3 + 2 = ?", opciones: ["4", "5"] })).toBe("botones");
    expect(modoJuego({ ...base, estilo: "mixto", indice: 2, enunciado: "3 + 2 = ?", opciones: ["4", "5"] })).toBe("atrapa");
  });
  it("con animaciones calmadas o si el niño lo pide, siempre botones", () => {
    expect(modoJuego({ ...base, calmado: true, enunciado: "3 + 2 = ?", opciones: ["4", "5"] })).toBe("botones");
    expect(modoJuego({ ...base, soloBotones: true, enunciado: "3 + 2 = ?", opciones: ["4", "5"] })).toBe("botones");
  });
});

describe("Arrastra y cuenta", () => {
  it("suma: pone fichas con un toque y responde la opción que vale lo contado", () => {
    const onElegir = vi.fn();
    montar(<ArrastrarContar cuenta={{ op: "suma", a: 3, b: 2 }} opciones={["4", "5", "6"]} intentos={[]} acertada={null} bloqueado={false} onElegir={onElegir} foto={null} decir={() => {}} />);
    for (let k = 0; k < 5; k++) tocar(`[data-testid=ficha-${k}]`);
    expect(div.querySelector("[data-testid=cuenta-canasta]")!.textContent).toBe("5");
    tocar("[data-testid=responder-cuenta]");
    expect(onElegir).toHaveBeenCalledWith(1);
  });
  it("resta: la canasta empieza llena y avisa si el número no está entre las respuestas", () => {
    const onElegir = vi.fn();
    montar(<ArrastrarContar cuenta={{ op: "resta", a: 4, b: 1 }} opciones={["3", "2"]} intentos={[]} acertada={null} bloqueado={false} onElegir={onElegir} foto={null} decir={() => {}} />);
    expect(div.querySelector("[data-testid=cuenta-canasta]")!.textContent).toBe("4");
    tocar("[data-testid=responder-cuenta]");
    expect(onElegir).not.toHaveBeenCalled();
    expect(div.textContent).toContain("4 no está entre las respuestas");
  });
});

describe("Arma la palabra y Atrapa la respuesta", () => {
  it("tocar una sílaba la prueba en el hueco", () => {
    const onElegir = vi.fn();
    montar(<ArmaPalabra hueco={{ palabra: "pato", donde: "empieza" }} opciones={["pe", "be", "pa"]} intentos={[]} acertada={null} descartadas={[]} bloqueado={false} onElegir={onElegir} decir={() => {}} />);
    tocar("[data-testid=opcion-2]");
    expect(onElegir).toHaveBeenCalledWith(2);
    expect(div.querySelector("[data-testid=ranura]")!.textContent).toBe("pa");
  });
  it("al acertar arma la palabra entera", () => {
    montar(<ArmaPalabra hueco={{ palabra: "bota", donde: "termina" }} opciones={["co", "ta"]} intentos={[0]} acertada={1} descartadas={[]} bloqueado={false} onElegir={() => {}} decir={() => {}} />);
    expect(div.querySelector(".arma-palabra")!.textContent).toBe("bota");
  });
  it("las respuestas flotan como globos y se tocan", () => {
    const onElegir = vi.fn();
    montar(<AtrapaRespuesta opciones={["4", "5"]} intentos={[0]} acertada={null} descartadas={[]} bloqueado={false} onElegir={onElegir} mundo="granja" />);
    expect(div.querySelector(".forma-globo")).not.toBeNull();
    expect((div.querySelector("[data-testid=opcion-0]") as HTMLButtonElement).disabled).toBe(true);
    tocar("[data-testid=opcion-1]");
    expect(onElegir).toHaveBeenCalledWith(1);
  });
});

describe("Memoria del mundo", () => {
  it("encuentra las parejas y se puede seguir en cualquier momento", () => {
    const fotos = ["a", "b", "c"].map((c) => ({ clave: c, singular: c, plural: c, src: `imagenes/x/${c}.webp`, autor: "", licencia: "", fuente: "" }));
    const onTerminar = vi.fn();
    montar(<MemoriaMundo fotos={fotos} onTerminar={onTerminar} decir={() => {}} />);
    const cartas = [...div.querySelectorAll<HTMLButtonElement>("[data-testid^=carta-]")];
    expect(cartas).toHaveLength(6);
    // Buscar las parejas por la foto de cada carta
    const porFoto: Record<string, number[]> = {};
    cartas.forEach((c, k) => { (porFoto[c.querySelector("img")!.getAttribute("src")!] ??= []).push(k); });
    for (const [a, b] of Object.values(porFoto)) { tocar(`[data-testid=carta-${a}]`); tocar(`[data-testid=carta-${b}]`); }
    expect(div.textContent).toContain("¡Encontraste todas las parejas!");
    tocar("[data-testid=continuar]");
    expect(onTerminar).toHaveBeenCalled();
  });
});
