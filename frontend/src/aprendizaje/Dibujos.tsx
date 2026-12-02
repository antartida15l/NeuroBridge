/** Ilustraciones propias en SVG (sin emojis ni imágenes de terceros). Todas en un cuadro de 64×64. */
import type { Objeto, Tema } from "./escenas";

type P = { color?: string | null; tam?: number; className?: string };
const T = "#2b2f3a"; // trazo
const svg = (tam: number, className: string | undefined, hijos: React.ReactNode) => (
  <svg viewBox="0 0 64 64" width={tam} height={tam} className={className} aria-hidden="true" focusable="false">{hijos}</svg>
);

export function Patito({ tam = 64, className, color, mirando = "derecha" }: P & { mirando?: "derecha" | "izquierda" }) {
  const cuerpo = color ?? "#ffd23f";
  return svg(tam, className, (
    <g transform={mirando === "izquierda" ? "translate(64 0) scale(-1 1)" : undefined}>
      <ellipse cx="32" cy="56" rx="24" ry="4" fill="#4cc3f0" opacity=".35" />
      <path d="M10 38c0-9 8-14 18-14h8c9 0 16 5 16 13 0 9-9 15-21 15S10 47 10 38z" fill={cuerpo} stroke={T} strokeWidth="2" />
      <path d="M22 38c4 5 12 6 17 1" fill="none" stroke={T} strokeWidth="2" strokeLinecap="round" opacity=".55" />
      <circle cx="42" cy="20" r="11" fill={cuerpo} stroke={T} strokeWidth="2" />
      <path d="M52 20c4-1 8 0 9 2-2 3-6 4-10 3" fill="#ff8a1f" stroke={T} strokeWidth="2" strokeLinejoin="round" />
      <circle cx="45" cy="17" r="2.6" fill={T} />
      <circle cx="46" cy="16" r=".9" fill="#fff" />
      <path d="M35 10c1-3 4-4 6-3" fill="none" stroke={T} strokeWidth="2" strokeLinecap="round" />
    </g>
  ));
}

const D: Record<Objeto, (c: string) => React.ReactNode> = {
  pato: () => null,
  pelota: (c) => (<>
    <circle cx="32" cy="32" r="22" fill={c} stroke={T} strokeWidth="2.5" />
    <path d="M12 26c12 6 28 6 40 0M14 42c12-5 24-5 36 0" fill="none" stroke="#fff" strokeWidth="4" opacity=".8" />
  </>),
  taza: (c) => (<>
    <path d="M12 22h32v18a12 12 0 0 1-12 12h-8a12 12 0 0 1-12-12z" fill={c} stroke={T} strokeWidth="2.5" />
    <path d="M44 27h4a6 6 0 0 1 0 12h-4" fill="none" stroke={T} strokeWidth="2.5" />
    <path d="M22 10c-2 3 2 5 0 8M30 10c-2 3 2 5 0 8" fill="none" stroke="#8b95a7" strokeWidth="2" strokeLinecap="round" />
  </>),
  bolsa: (c) => (<>
    <path d="M24 22v-4a8 8 0 0 1 16 0v4" fill="none" stroke={T} strokeWidth="2.5" />
    <path d="M12 22h40l-3 30H15z" fill={c} stroke={T} strokeWidth="2.5" strokeLinejoin="round" />
  </>),
  mochila: (c) => (<>
    <path d="M24 14a8 8 0 0 1 16 0" fill="none" stroke={T} strokeWidth="2.5" />
    <rect x="14" y="14" width="36" height="40" rx="10" fill={c} stroke={T} strokeWidth="2.5" />
    <rect x="21" y="34" width="22" height="13" rx="4" fill="#fff" opacity=".55" stroke={T} strokeWidth="2" />
  </>),
  gorra: (c) => (<>
    <path d="M12 38a20 18 0 0 1 40 0z" fill={c} stroke={T} strokeWidth="2.5" />
    <path d="M44 38h14a3 3 0 0 1 0 6H40" fill={c} stroke={T} strokeWidth="2.5" />
    <circle cx="32" cy="20" r="2.5" fill={T} />
  </>),
  libro: (c) => (<>
    <path d="M8 16c8-3 16-3 24 2v34c-8-5-16-5-24-2z" fill={c} stroke={T} strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M56 16c-8-3-16-3-24 2v34c8-5 16-5 24-2z" fill={c} stroke={T} strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M14 26c4-1 8-1 12 1M14 33c4-1 8-1 12 1M38 27c4-2 8-2 12-1M38 34c4-2 8-2 12-1" stroke="#fff" strokeWidth="2" opacity=".8" />
  </>),
  gato: (c) => (<>
    <path d="M14 22 16 8l10 9h12l10-9 2 14v14c0 12-8 18-18 18S14 48 14 36z" fill={c} stroke={T} strokeWidth="2.5" strokeLinejoin="round" />
    <circle cx="25" cy="32" r="2.6" fill={T} /><circle cx="39" cy="32" r="2.6" fill={T} />
    <path d="M30 38h4l-2 2.5zM32 40.5v3M24 44c3 2 5 2 8-.5 3 2.5 5 2.5 8 .5" fill="none" stroke={T} strokeWidth="2" strokeLinecap="round" />
    <path d="M6 36h12M6 41l12-2M58 36H46M58 41l-12-2" stroke={T} strokeWidth="1.6" strokeLinecap="round" />
  </>),
  flor: (c) => (<>
    <path d="M32 36v22" stroke="#18a058" strokeWidth="3" />
    <path d="M32 50c-6-1-10-5-11-10 6 0 10 4 11 10z" fill="#18a058" />
    {[0, 72, 144, 216, 288].map((g) => <ellipse key={g} cx="32" cy="16" rx="7" ry="10" fill={c} stroke={T} strokeWidth="2" transform={`rotate(${g} 32 26)`} />)}
    <circle cx="32" cy="26" r="6" fill="#ffd23f" stroke={T} strokeWidth="2" />
  </>),
  pez: (c) => (<>
    <path d="M8 32c8-12 26-14 38 0-12 14-30 12-38 0z" fill={c} stroke={T} strokeWidth="2.5" />
    <path d="M46 32l12-10v20z" fill={c} stroke={T} strokeWidth="2.5" strokeLinejoin="round" />
    <circle cx="18" cy="30" r="2.6" fill={T} />
    <path d="M28 24c3 5 3 11 0 16" fill="none" stroke={T} strokeWidth="2" opacity=".5" />
  </>),
  casa: (c) => (<>
    <path d="M8 30 32 10l24 20" fill="#e5484d" stroke={T} strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M14 26v28h36V26" fill={c} stroke={T} strokeWidth="2.5" />
    <rect x="27" y="38" width="10" height="16" rx="2" fill="#8a5a35" stroke={T} strokeWidth="2" />
    <rect x="18" y="32" width="7" height="7" fill="#4cc3f0" stroke={T} strokeWidth="2" />
    <rect x="39" y="32" width="7" height="7" fill="#4cc3f0" stroke={T} strokeWidth="2" />
  </>),
  sol: (c) => (<>
    {Array.from({ length: 8 }, (_, i) => <path key={i} d="M32 4v8" stroke="#ff8a1f" strokeWidth="3" strokeLinecap="round" transform={`rotate(${i * 45} 32 32)`} />)}
    <circle cx="32" cy="32" r="14" fill={c} stroke={T} strokeWidth="2.5" />
  </>),
  luna: (c) => <path d="M40 8a24 24 0 1 0 16 36A20 20 0 0 1 40 8z" fill={c} stroke={T} strokeWidth="2.5" />,
  nube: (c) => <path d="M18 46a10 10 0 0 1-1-20 14 14 0 0 1 27-4 10 10 0 0 1 4 24z" fill={c} stroke={T} strokeWidth="2.5" strokeLinejoin="round" />,
  manzana: (c) => (<>
    <path d="M32 18c-6-6-20-5-22 8-2 12 6 28 14 30 4 1 6-1 8-1s4 2 8 1c8-2 16-18 14-30-2-13-16-14-22-8z" fill={c} stroke={T} strokeWidth="2.5" />
    <path d="M32 18c0-5 2-9 5-11" fill="none" stroke="#8a5a35" strokeWidth="3" strokeLinecap="round" />
    <path d="M34 14c4-6 12-6 14-3-4 5-10 5-14 3z" fill="#18a058" stroke={T} strokeWidth="2" />
    <ellipse cx="21" cy="28" rx="3" ry="5" fill="#fff" opacity=".45" />
  </>),
  globo: (c) => (<>
    <path d="M32 6c11 0 18 9 18 19 0 12-10 21-18 21S14 37 14 25C14 15 21 6 32 6z" fill={c} stroke={T} strokeWidth="2.5" />
    <path d="M29 46h6l-3 4z" fill={c} stroke={T} strokeWidth="2" strokeLinejoin="round" />
    <path d="M32 50c-3 4 3 6 0 12" fill="none" stroke={T} strokeWidth="1.6" />
    <ellipse cx="24" cy="18" rx="3" ry="5" fill="#fff" opacity=".5" />
  </>),
  arbol: (c) => (<>
    <rect x="28" y="38" width="8" height="18" rx="2" fill="#8a5a35" stroke={T} strokeWidth="2" />
    <circle cx="32" cy="26" r="18" fill={c} stroke={T} strokeWidth="2.5" />
    <circle cx="25" cy="22" r="3" fill="#fff" opacity=".35" />
  </>),
};

const BASE: Record<Objeto, string> = {
  pato: "#ffd23f", pelota: "#e5484d", taza: "#4cc3f0", bolsa: "#ff8a1f", mochila: "#2f5bea", gorra: "#7c5cfa",
  libro: "#18a058", gato: "#ffb35c", flor: "#f27aa8", pez: "#ff8a1f", casa: "#fff3d6", sol: "#ffd23f",
  luna: "#fff0a8", nube: "#ffffff", arbol: "#18a058", manzana: "#e5484d", globo: "#2f5bea",
};

export function Dibujo({ objeto, color, tam = 96, className }: P & { objeto: Objeto }) {
  if (objeto === "pato") return <Patito tam={tam} className={className} color={color} />;
  return svg(tam, className, D[objeto](color ?? BASE[objeto]));
}

/** Mano para «tocar» y palmas para las sílabas. */
export function Palma({ tam = 56, className }: P) {
  return svg(tam, className, (
    <g fill="#ffcf9e" stroke={T} strokeWidth="2.2">
      {[[16, 12], [24, 7], [32, 6], [40, 10]].map(([x, y]) => <rect key={x} x={x} y={y} width="8" height="28" rx="4" />)}
      <rect x="6" y="30" width="8" height="20" rx="4" transform="rotate(-35 10 40)" />
      <rect x="14" y="26" width="36" height="30" rx="13" />
    </g>
  ));
}

const PALETA = ["#e5484d", "#2f5bea", "#18a058", "#f5c400", "#7c5cfa", "#ff8a1f"];

/** La figura de cada juego para contar. `i` varía el color (peces y globos de colores). */
export function Figura({ tema, i = 0, tam = 54, mirando }: { tema: Tema; i?: number; tam?: number; mirando?: "derecha" | "izquierda" }) {
  if (tema === "patos") return <Patito tam={tam} mirando={mirando} />;
  if (tema === "peces") {
    const pez = <Dibujo objeto="pez" tam={tam} color={PALETA[(i + 1) % PALETA.length]} />;
    return mirando === "derecha" ? <span style={{ display: "inline-flex", transform: "scaleX(-1)" }}>{pez}</span> : pez;
  }
  if (tema === "manzanas") return <Dibujo objeto="manzana" tam={tam} color={i % 4 === 3 ? "#7cc242" : "#e5484d"} />;
  return <Dibujo objeto="globo" tam={tam} color={PALETA[i % PALETA.length]} />;
}

/** Globo reventado: unas chispas del mismo color. */
export function Estallido({ tam = 54, i = 0 }: { tam?: number; i?: number }) {
  const c = PALETA[i % PALETA.length];
  return svg(tam, "esc-estallido", (
    <g stroke={c} strokeWidth="3" strokeLinecap="round">
      {[0, 45, 90, 135, 180, 225, 270, 315].map((g) => <path key={g} d="M32 14v8" transform={`rotate(${g} 32 32)`} />)}
    </g>
  ));
}
