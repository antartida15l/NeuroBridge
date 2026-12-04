/**
 * Piezas compartidas por los videos de presentación de los mundos.
 * Reutiliza el frontend (mascotas, decoraciones, cuentos y datos de los mundos) para que el video y
 * la app se vean igual. Todo se anima con el número de cuadro: nada de animaciones CSS.
 */
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { DECO, Figura, SITIOS } from "../../frontend/src/aprendizaje/DecoMundo";
import Mascota from "../../frontend/src/aprendizaje/Mascota";
import type { EstadoMascota } from "../../frontend/src/aprendizaje/Mascota";
import { GUIA_VIDEO, MUNDO_INFO, type MundoId } from "../../frontend/src/aprendizaje/mundosDatos";
import catalogo from "../../frontend/public/imagenes/catalogo.json";

export { MUNDO_INFO, type MundoId };
export const FUENTE = '"Segoe UI", "Nunito", system-ui, sans-serif';

export type Item = { clave: string; singular: string; plural: string; src: string };
export const itemsDe = (m: MundoId): Item[] => (catalogo as { temas: Record<string, { items: Item[] }> }).temas[m].items;

/** La mascota que presenta cada mundo: misma tabla que la app (mundosDatos.ts). */
export const GUIA = GUIA_VIDEO;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Entra y sale con un fundido corto en los bordes de la escena. */
export function Escena({ children, duracion, fondo }: { children: ReactNode; duracion: number; fondo: string }) {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: fondo, fontFamily: FUENTE, opacity: interpolate(f, [0, 8, duracion - 8, duracion], [0, 1, 1, 0], clamp) }}>
      {children}
    </AbsoluteFill>
  );
}

/** Fondo con el color del mundo. `claro` = versión suave para escenas con mucho contenido. */
export const fondoMundo = (m: MundoId, claro = false) => {
  const c = MUNDO_INFO[m].color;
  return claro
    ? `radial-gradient(circle at 50% 30%, color-mix(in srgb, ${c} 25%, #fff) 0%, color-mix(in srgb, ${c} 55%, #fff) 100%)`
    : `radial-gradient(circle at 50% 40%, color-mix(in srgb, ${c} 55%, #fff) 0%, ${c} 50%, color-mix(in srgb, ${c} 70%, #000) 100%)`;
};

/** Decoraciones del mundo que suben y se mecen, cuadro a cuadro. */
export function Particulas({ mundo, opacidad = 0.9 }: { mundo: MundoId; opacidad?: number }) {
  const f = useCurrentFrame();
  const d = DECO[mundo];
  return (
    <AbsoluteFill style={{ opacity: opacidad }}>
      {SITIOS.map(([x, y, tam], i) => (
        <svg key={i} viewBox="0 0 24 24" width={tam * 2.2} height={tam * 2.2}
          style={{
            position: "absolute", left: `${x}%`, top: `${y}%`,
            opacity: interpolate(f, [i * 2, i * 2 + 14], [0, 1], clamp),
            translate: `0px ${Math.sin((f + i * 17) / 22) * 14 + interpolate(f, [i * 2, i * 2 + 24], [80, 0], clamp)}px`,
            rotate: `${Math.sin((f + i * 9) / 30) * 14 + (i % 2 ? 10 : -10)}deg`,
          }}>
          <Figura forma={d.formas[i % d.formas.length]} color={d.colores[i % d.colores.length]} />
        </svg>
      ))}
    </AbsoluteFill>
  );
}

/** Mascota que salta suave (cuadro a cuadro). Las animaciones CSS de la mascota se apagan con «quieta». */
export function MascotaVideo({ mundo, tam, estado = "feliz", saltos = true, style }: { mundo: MundoId; tam: number; estado?: EstadoMascota; saltos?: boolean; style?: CSSProperties }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const g = GUIA[mundo];
  const entra = spring({ frame: f - 4, fps, config: { damping: 12 } });
  const salto = saltos ? -Math.abs(Math.sin(f / 7)) * tam * 0.07 : 0;
  return (
    <div style={{ ...style, scale: String(entra), translate: `0px ${salto}px` }}>
      <Mascota animal={g.animal} etapa={g.etapa} estado={estado} tam={tam} className="quieta" />
    </div>
  );
}
