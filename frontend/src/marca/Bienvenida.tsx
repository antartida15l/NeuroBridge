import { useEffect, useRef, useState } from "react";
import { Icono, type NombreIcono } from "./Iconos";
import Particulas from "./Particulas";

const TITULO = "Aprender a tu ritmo, con apoyo.";

const PUNTOS: { ico: NombreIcono; t: string; c: string }[] = [
  { ico: "capas", t: "Ejercicios que se adaptan", c: "turquesa" },
  { ico: "ojo", t: "Atención cuidada con calma", c: "sol" },
  { ico: "candado", t: "Nada sale de este equipo", c: "violeta" },
];

/**
 * Bienvenida que aparece justo después del video de la intro.
 * - Fondo de partículas con profundidad; el emblema se dibuja trazo a trazo y el título entra palabra por palabra.
 * - Se cierra con «Empezar», con Escape o tocando fuera del contenido.
 * - Es un diálogo accesible: el foco va al botón y vuelve a la página al cerrar.
 */
export default function Bienvenida({ onCerrar }: { onCerrar: () => void }) {
  const [saliendo, setSaliendo] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const cerrado = useRef(false);

  const cerrar = () => {
    if (cerrado.current) return;
    cerrado.current = true;
    setSaliendo(true);
    window.setTimeout(onCerrar, 650);
  };

  useEffect(() => {
    // Esperamos a que termine la entrada del botón para darle el foco sin saltos
    const t = window.setTimeout(() => boton.current?.focus({ preventScroll: true }), 900);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && cerrar();
    window.addEventListener("keydown", esc);
    return () => { window.clearTimeout(t); window.removeEventListener("keydown", esc); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className={`bv ${saliendo ? "bv-sale" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="bv-titulo"
      aria-describedby="bv-sub"
      data-testid="bienvenida"
    >
      <div className="bv-aurora" aria-hidden="true"><span /><span /><span /></div>
      <Particulas densidad={1.05} distancia={140} />
      <div className="bv-cont">
        <svg className="bv-emblema" width="96" height="96" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="bv-g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#2F5BEA" />
              <stop offset="1" stopColor="#12B5A6" />
            </linearGradient>
          </defs>
          <rect className="intro-fondo" width="64" height="64" rx="16" fill="url(#bv-g)" />
          <path className="intro-arco" pathLength={1} d="M11 47 Q32 6 53 47" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
          <path className="intro-tirantes" d="M21 34.5 V47 M32 26 V47 M43 34.5 V47" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
          <path className="intro-tablero" pathLength={1} d="M8 49.5 H56" stroke="#fff" strokeWidth="4.4" strokeLinecap="round" />
          <path className="intro-chispa" d="M32 7.5 L34.2 13.3 L40 15.5 L34.2 17.7 L32 23.5 L29.8 17.7 L24 15.5 L29.8 13.3 Z" fill="#FFB020" />
        </svg>

        <p className="bv-marca"><b>Neuro</b>Bridge</p>

        <h1 id="bv-titulo" className="bv-titulo" aria-label={TITULO}>
          {TITULO.split(" ").map((p, i) => (
            <span key={i} className="bv-palabra" aria-hidden="true" style={{ ["--i" as string]: i }}>
              <span>{p}</span>
            </span>
          ))}
        </h1>
        <p id="bv-sub" className="bv-sub">
          Ejercicios para niños que necesitan apoyo y una zona para que su familia acompañe cada paso.
        </p>

        <ul className="bv-puntos">
          {PUNTOS.map((p, i) => (
            <li key={p.t} style={{ ["--i" as string]: i }}>
              <span className={`bv-ico bv-${p.c}`}><Icono nombre={p.ico} tam={16} /></span>
              {p.t}
            </li>
          ))}
        </ul>

        <button ref={boton} type="button" className="bv-empezar" onClick={cerrar} data-testid="empezar">
          Empezar <Icono nombre="adelante" tam={18} />
        </button>
        <p className="bv-nota">NeuroBridge no diagnostica ni reemplaza a un profesional.</p>
      </div>
    </div>
  );
}
