import { useState, type PointerEvent } from "react";
import { Icono, type NombreIcono } from "../marca/Iconos";
import { expresion } from "../supervision/etiquetas";
import type { EventoSesion, ResumenEmociones } from "./resumen";
import { mmss, pct, useAncho } from "./util";

const EVENTO: Record<EventoSesion["tipo"], { ico: NombreIcono; t: string }> = {
  aviso: { ico: "ojo", t: "Se distrajo" },
  ausente: { ico: "usuario", t: "Se alejó" },
  malestar: { ico: "corazon", t: "Parecía decaído" },
  pausa: { ico: "pausa", t: "Pausa" },
  pista: { ico: "chispa", t: "Pidió o recibió una pista" },
  apoyo: { ico: "capas", t: "Cambió el nivel de apoyo" },
  concentracion: { ico: "estrella", t: "Estrella de concentración" },
  frustracion: { ico: "info", t: "Posible frustración (expresión + errores)" },
  senal_baja: { ico: "camara", t: "Casi no se veía su cara" },
  cansancio: { ico: "respirar", t: "Parecía cansado/a: se le ofreció descansar" },
};

const ALTO = 170, M = { i: 40, d: 12, a: 22, b: 26 }, RIEL = 30;

/** Atención durante la sesión (una línea), los ejercicios como franjas y los momentos importantes abajo. */
export default function LineaSesion({ r }: { r: ResumenEmociones }) {
  const [ref, ancho] = useAncho<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const W = Math.max(280, ancho);
  const dur = Math.max(60, r.duracion_s, ...r.linea.map((p) => p.t), ...r.ejercicios.map((e) => e.fin_s));
  const x = (t: number) => M.i + (t / dur) * (W - M.i - M.d);
  const y = (a: number) => M.a + (1 - a) * (ALTO - M.a - M.b);
  // Tramos continuos (si no se veía su cara, la línea se corta)
  const tramos: string[] = [];
  let cur: string[] = [];
  for (const p of r.linea) {
    if (p.a === null) { if (cur.length) tramos.push(cur.join(" ")); cur = []; continue; }
    cur.push(`${x(p.t).toFixed(1)},${y(p.a).toFixed(1)}`);
  }
  if (cur.length) tramos.push(cur.join(" "));

  const mover = (e: PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    const t = ((e.clientX - b.left - M.i) / (W - M.i - M.d)) * dur;
    let mejor = -1, md = Infinity;
    r.linea.forEach((p, i) => { const d = Math.abs(p.t - t); if (d < md) { md = d; mejor = i; } });
    setHover(mejor >= 0 ? mejor : null);
  };
  const p = hover !== null ? r.linea[hover] : null;
  const ejDe = (t: number) => r.ejercicios.find((e) => t >= e.inicio_s && t <= e.fin_s);
  const marcas = Array.from({ length: Math.floor(dur / 60) + 1 }, (_, i) => i * 60).filter((t, i, l) => l.length <= 8 || i % Math.ceil(l.length / 8) === 0);

  return (
    <div className="ls" ref={ref}>
      {r.linea.length === 0 ? (
        <p className="suave ls-vacio">Esta sesión fue sin cámara: no hay línea de atención. Abajo ves cómo le fue en cada ejercicio.</p>
      ) : (
        <svg width={W} height={ALTO + RIEL} role="img" aria-label={`Atención durante la sesión: media ${pct(r.atencion_media)}`}
          onPointerMove={mover} onPointerLeave={() => setHover(null)} style={{ touchAction: "pan-y" }}>
          {r.ejercicios.map((e, i) => (
            <g key={e.n}>
              <rect x={x(e.inicio_s)} y={M.a} width={Math.max(1, x(e.fin_s) - x(e.inicio_s))} height={ALTO - M.a - M.b} className={i % 2 ? "ls-franja b" : "ls-franja"} />
              <text x={x(e.inicio_s) + 4} y={M.a - 7} className="ls-ej">{e.n + 1}</text>
            </g>
          ))}
          {[0, 0.5, 1].map((v) => (
            <g key={v}>
              <line x1={M.i} x2={W - M.d} y1={y(v)} y2={y(v)} className="ls-guia" />
              <text x={M.i - 8} y={y(v) + 4} className="ls-eje" textAnchor="end">{v * 100}%</text>
            </g>
          ))}
          {marcas.map((t) => <text key={t} x={x(t)} y={ALTO - 8} className="ls-eje" textAnchor="middle">{t / 60} min</text>)}
          {tramos.map((t, i) => <polyline key={i} points={t} className="ls-linea" />)}
          {r.eventos.map((e, i) => {
            const ev = EVENTO[e.tipo];
            return (
              <g key={i} transform={`translate(${x(e.t) - 9} ${ALTO + 4})`} className={`ls-ev ev-${e.tipo}`}>
                <title>{`${mmss(e.t)} · ${ev.t}`}</title>
                <circle cx="9" cy="9" r="11" className="ls-ev-hit" />
                <circle cx="9" cy="9" r="9" className="ls-ev-fondo" />
                <g transform="translate(3 3) scale(0.5)"><Icono nombre={ev.ico} tam={24} grosor={2.4} /></g>
              </g>
            );
          })}
          {p && (
            <g pointerEvents="none">
              <line x1={x(p.t)} x2={x(p.t)} y1={M.a} y2={ALTO - M.b} className="ls-cruz" />
              {p.a !== null && <circle cx={x(p.t)} cy={y(p.a)} r="5" className="ls-punto" />}
            </g>
          )}
        </svg>
      )}
      {p && (
        <div className="ls-tip" style={{ left: Math.min(W - 180, Math.max(0, x(p.t) - 90)) }} role="status">
          <strong>{p.a === null ? "No se veía su cara" : `Atención ${pct(p.a)}`}</strong>
          <span>{mmss(p.t)}{ejDe(p.t) ? ` · ejercicio ${ejDe(p.t)!.n + 1}` : ""}{p.e ? ` · ${expresion(p.e)}` : ""}</span>
        </div>
      )}
      {r.eventos.length > 0 && (
        <ul className="ls-leyenda" aria-label="Qué significan los íconos">
          {Array.from(new Set(r.eventos.map((e) => e.tipo))).map((t) => (
            <li key={t}><span className={`ls-ev-mini ev-${t}`}><Icono nombre={EVENTO[t].ico} tam={12} grosor={2.4} /></span>{EVENTO[t].t}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
