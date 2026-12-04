import { useRef, useState, type ReactNode, type PointerEvent } from "react";

/**
 * Una ficha que se arrastra con el dedo o el ratón (pointer events: funciona igual en celular y PC).
 * Accesible: un toque (o Enter / Espacio con teclado) hace lo mismo que soltarla en su destino, así
 * que nadie necesita arrastrar para jugar.
 */
export default function Arrastrable({ onSoltar, onToque, deshabilitado = false, etiqueta, className = "", children, testid }: {
  /** Se soltó en (x, y) de la pantalla. Devuelve true si cayó en un destino válido. */
  onSoltar: (x: number, y: number) => boolean;
  onToque: () => void;
  deshabilitado?: boolean;
  etiqueta: string;
  className?: string;
  children: ReactNode;
  testid?: string;
}) {
  const [desp, setDesp] = useState<{ x: number; y: number } | null>(null);
  const inicio = useRef<{ x: number; y: number; id: number } | null>(null);
  const movio = useRef(false);

  const abajo = (e: PointerEvent<HTMLButtonElement>) => {
    if (deshabilitado || e.button > 0) return;
    inicio.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    movio.current = false;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const mover = (e: PointerEvent<HTMLButtonElement>) => {
    const i = inicio.current;
    if (!i || i.id !== e.pointerId) return;
    const dx = e.clientX - i.x;
    const dy = e.clientY - i.y;
    if (!movio.current && Math.hypot(dx, dy) < 8) return; // un toque con temblor no es arrastrar
    movio.current = true;
    setDesp({ x: dx, y: dy });
  };
  const arriba = (e: PointerEvent<HTMLButtonElement>) => {
    const i = inicio.current;
    inicio.current = null;
    setDesp(null);
    if (!i || i.id !== e.pointerId || deshabilitado) return;
    if (movio.current) onSoltar(e.clientX, e.clientY);
  };

  return (
    <button type="button" className={`arrastrable ${desp ? "arrastrando" : ""} ${className}`} aria-label={etiqueta} disabled={deshabilitado}
      data-testid={testid}
      style={desp ? { transform: `translate(${desp.x}px, ${desp.y}px) scale(1.12)`, zIndex: 20 } : undefined}
      onPointerDown={abajo} onPointerMove={mover} onPointerUp={arriba}
      onPointerCancel={() => { inicio.current = null; setDesp(null); }}
      onClick={() => { if (!movio.current) onToque(); movio.current = false; }}>
      {children}
    </button>
  );
}

/** ¿El punto (x, y) cae dentro del elemento? */
export const dentroDe = (el: Element | null, x: number, y: number) => {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
};
