import { useRef, useState } from "react";
import { Icono } from "../../marca/Iconos";
import Arrastrable, { dentroDe } from "./Arrastrable";
import type { Hueco } from "./modoJuego";
import "./juegos.css";

/**
 * «Arma la palabra»: la palabra tiene un hueco al principio (empieza) o al final (termina) y el niño
 * arrastra (o toca) la sílaba que va ahí. La sílaba elegida se valida en el servidor como siempre.
 * Al acertar, la palabra se arma entera con la sílaba resaltada.
 */
export default function ArmaPalabra({ hueco, opciones, intentos, acertada, descartadas, bloqueado, onElegir, decir }: {
  hueco: Hueco;
  opciones: string[];
  intentos: number[];
  acertada: number | null;
  descartadas: number[];
  bloqueado: boolean;
  onElegir: (i: number) => void;
  decir: (t: string) => void;
}) {
  const ranura = useRef<HTMLSpanElement>(null);
  const [probando, setProbando] = useState<number | null>(null);
  const silaba = acertada !== null ? opciones[acertada] : probando !== null && !intentos.includes(probando) ? opciones[probando] : null;

  const elegir = (i: number) => {
    if (bloqueado || acertada !== null || intentos.includes(i)) return;
    setProbando(i);
    decir(opciones[i]);
    onElegir(i);
  };

  // Al acertar se muestra la palabra completa con la sílaba en su lugar (solo si de verdad encaja)
  const p = hueco.palabra;
  const s = acertada !== null ? opciones[acertada].toLowerCase() : "";
  const encaja = s && (hueco.donde === "empieza" ? p.startsWith(s) : p.endsWith(s));
  const resto = encaja ? (hueco.donde === "empieza" ? p.slice(s.length) : p.slice(0, p.length - s.length)) : "";

  return (
    <div className={`juego arma ${acertada !== null ? "ganado" : ""}`} data-testid="juego-palabra">
      <p className="juego-orden">Lleva la sílaba al hueco {hueco.donde === "empieza" ? "del principio" : "del final"}.</p>
      <button type="button" className="arma-escuchar" onClick={() => decir(p)} aria-label={`Escuchar la palabra ${p}`}>
        <Icono nombre="audio" tam={20} /> {p}
      </button>
      <div className="arma-palabra" aria-label={`La palabra ${p} con un hueco ${hueco.donde === "empieza" ? "al principio" : "al final"}`}>
        {encaja ? (
          hueco.donde === "empieza"
            ? <><span className="arma-silaba puesta">{s}</span><span className="arma-resto">{resto}</span></>
            : <><span className="arma-resto">{resto}</span><span className="arma-silaba puesta">{s}</span></>
        ) : (
          <>
            {hueco.donde === "termina" && <span className="arma-resto tenue">…</span>}
            <span className={`arma-ranura ${silaba ? "llena" : ""}`} ref={ranura} data-testid="ranura">{silaba ?? "?"}</span>
            {hueco.donde === "empieza" && <span className="arma-resto tenue">…</span>}
          </>
        )}
      </div>
      <div className="arma-fichas" role="group" aria-label="Sílabas">
        {opciones.map((o, i) => {
          const estado = acertada === i ? "acierto" : intentos.includes(i) ? "fallo" : descartadas.includes(i) ? "descartada" : "";
          if (estado === "acierto") return <span key={i} className="arma-ficha hueca" aria-hidden="true" />;
          return (
            <Arrastrable key={`${i}-${intentos.length}`} className={`arma-ficha ${estado}`} testid={`opcion-${i}`}
              deshabilitado={bloqueado || estado !== "" || acertada !== null}
              etiqueta={`Sílaba ${o}${estado === "fallo" ? " (ya la probaste)" : ""}`}
              onToque={() => elegir(i)}
              onSoltar={(x, y) => { if (dentroDe(ranura.current, x, y)) { elegir(i); return true; } return false; }}>
              {o}
            </Arrastrable>
          );
        })}
      </div>
    </div>
  );
}
