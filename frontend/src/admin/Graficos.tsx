import { useState } from "react";

/** Barras verticales de una sola serie (un color). Muestra el valor al pasar el mouse o tocar. */
export function Barras({ datos, alto = 180, etiqueta, formato = (v: number) => String(v) }: {
  datos: { x: string; y: number }[];
  alto?: number;
  etiqueta: string;
  formato?: (v: number) => string;
}) {
  const [activo, setActivo] = useState<number | null>(null);
  const max = Math.max(1, ...datos.map((d) => d.y));
  const ancho = 100 / Math.max(1, datos.length);
  return (
    <figure className="graf" aria-label={etiqueta}>
      <div className="graf-area" style={{ height: alto }}>
        {[0.5, 1].map((g) => <div key={g} className="graf-guia" style={{ bottom: `${g * 100}%` }}><span>{formato(Math.round(max * g))}</span></div>)}
        {datos.map((d, i) => (
          <button key={d.x} type="button" className="graf-col" style={{ left: `${i * ancho}%`, width: `${ancho}%` }}
            onMouseEnter={() => setActivo(i)} onMouseLeave={() => setActivo(null)} onFocus={() => setActivo(i)} onBlur={() => setActivo(null)}
            aria-label={`${d.x}: ${formato(d.y)}`}>
            <span className="graf-barra" style={{ height: `${(d.y / max) * 100}%` }} />
            {activo === i && <span className="graf-tip">{d.x}<b>{formato(d.y)}</b></span>}
          </button>
        ))}
      </div>
      <div className="graf-ejes">{datos.map((d) => <span key={d.x} style={{ width: `${ancho}%` }}>{d.x}</span>)}</div>
    </figure>
  );
}

/** Fila de porcentaje: etiqueta, barra y valor en texto (nunca solo color). */
export function Porcentaje({ etiqueta, valor, detalle }: { etiqueta: string; valor: number; detalle?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, valor)) * 100);
  return (
    <div className="pct" title={detalle}>
      <span className="pct-et">{etiqueta}</span>
      <span className="pct-pista"><span style={{ width: `${pct}%` }} /></span>
      <span className="pct-val">{pct} %</span>
    </div>
  );
}
