import type { CSSProperties } from "react";
import type { MundoId } from "./mundosDatos";

/**
 * Decoraciones de cada mundo (burbujas en el Océano, estrellas en el Espacio, hojas en la Selva…).
 * Son formas sencillas en SVG, siempre decorativas (aria-hidden).
 * - modo "flotar": suben y se mecen (entrada al mundo, tarjetas al pasar el dedo).
 * - modo "quieto": fondo de la sesión. NADA se mueve mientras el niño piensa.
 */
export type Forma = "burbuja" | "estrella" | "hoja" | "nube" | "flor" | "corazon" | "chispa" | "pelota" | "planeta" | "gota";

export const DECO: Record<MundoId | "casa", { formas: Forma[]; colores: string[] }> = {
  oceano: { formas: ["burbuja", "gota", "burbuja"], colores: ["#7fd3ff", "#ffffff", "#5ec2f0"] },
  granja: { formas: ["flor", "nube", "hoja"], colores: ["#ffd84d", "#ffffff", "#8fd16a"] },
  frutas: { formas: ["hoja", "corazon", "chispa"], colores: ["#ff8a65", "#7cc46a", "#ffc93c"] },
  espacio: { formas: ["estrella", "planeta", "chispa"], colores: ["#ffe17a", "#b9a8ff", "#ffffff"] },
  dinos: { formas: ["hoja", "chispa", "hoja"], colores: ["#9ccc65", "#ffcf6b", "#6fa84a"] },
  vehiculos: { formas: ["nube", "chispa", "estrella"], colores: ["#ffffff", "#ffc93c", "#ff8a7a"] },
  selva: { formas: ["hoja", "flor", "hoja"], colores: ["#6fcf7a", "#ffb84d", "#3fae5c"] },
  heroes: { formas: ["estrella", "chispa", "corazon"], colores: ["#ffd84d", "#ffffff", "#ff7a7a"] },
  deportes: { formas: ["pelota", "estrella", "chispa"], colores: ["#ffffff", "#ffd84d", "#7fe0d4"] },
  casa: { formas: ["corazon", "estrella", "chispa"], colores: ["#ff9ac2", "#ffd84d", "#ffffff"] },
};

export function Figura({ forma, color }: { forma: Forma; color: string }) {
  switch (forma) {
    case "burbuja": return <><circle cx="12" cy="12" r="9" fill="none" stroke={color} strokeWidth="2.2" /><circle cx="9" cy="8.5" r="2.2" fill={color} /></>;
    case "gota": return <path d="M12 3 C16 9 19 12 19 15.5 A7 7 0 0 1 5 15.5 C5 12 8 9 12 3Z" fill={color} />;
    case "estrella": return <path d="M12 2l2.9 6.2 6.8.8-5 4.6 1.3 6.7L12 17l-6 3.3 1.3-6.7-5-4.6 6.8-.8z" fill={color} />;
    case "chispa": return <path d="M12 2 L14 10 L22 12 L14 14 L12 22 L10 14 L2 12 L10 10 Z" fill={color} />;
    case "hoja": return <><path d="M4 20 C4 9 11 3 21 3 C21 13 15 20 4 20Z" fill={color} /><path d="M5 19 L16 8" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.4" /></>;
    case "nube": return <path d="M6 18 A4.5 4.5 0 0 1 6.5 9 A6 6 0 0 1 18 8.5 A4.8 4.8 0 0 1 18 18 Z" fill={color} />;
    case "flor": return <g fill={color}>{[0, 72, 144, 216, 288].map((g) => <ellipse key={g} cx="12" cy="6.5" rx="3.6" ry="5" transform={`rotate(${g} 12 12)`} />)}<circle cx="12" cy="12" r="3.4" fill="#ffb020" /></g>;
    case "corazon": return <path d="M12 20 C5 15 2 11.5 2 8 A5 5 0 0 1 12 6 A5 5 0 0 1 22 8 C22 11.5 19 15 12 20Z" fill={color} />;
    case "pelota": return <><circle cx="12" cy="12" r="9" fill={color} /><path d="M3.5 10 Q12 14 20.5 10 M12 3 Q8 12 12 21" stroke="#2f6f8a" strokeWidth="1.3" fill="none" opacity="0.6" /></>;
    case "planeta": return <><circle cx="12" cy="12" r="6.5" fill={color} /><ellipse cx="12" cy="12" rx="11" ry="3.2" fill="none" stroke={color} strokeWidth="1.6" transform="rotate(-20 12 12)" /></>;
  }
}

/** Posiciones fijas (no al azar), para que el fondo sea siempre el mismo y predecible. */
export const SITIOS = [
  [6, 14, 30], [88, 10, 22], [18, 72, 26], [78, 64, 34], [46, 6, 18], [94, 40, 20], [3, 44, 18], [62, 86, 24],
  [32, 30, 16], [70, 26, 14], [52, 58, 14], [12, 92, 20], [84, 88, 18], [40, 90, 16],
] as const;

export default function DecoMundo({ mundo, n = 10, modo = "quieto", className = "" }: {
  mundo: MundoId | "casa";
  n?: number;
  modo?: "flotar" | "quieto";
  className?: string;
}) {
  const d = DECO[mundo];
  return (
    <div className={`deco deco-${modo} ${className}`} aria-hidden="true">
      {SITIOS.slice(0, n).map(([x, y, tam], i) => (
        <svg key={i} viewBox="0 0 24 24" width={tam} height={tam} className="deco-pieza"
          style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${(i % 7) * 0.35}s`, ["--giro" as string]: `${(i % 2 ? 1 : -1) * (8 + i)}deg` } as CSSProperties}>
          <Figura forma={d.formas[i % d.formas.length]} color={d.colores[i % d.colores.length]} />
        </svg>
      ))}
    </div>
  );
}
