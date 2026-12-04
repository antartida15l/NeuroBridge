import { useEffect, useRef, useState, type CSSProperties } from "react";
import DecoMundo from "./DecoMundo";
import Mascota from "./Mascota";
import { MUNDO_INFO, urlFoto, type ItemFoto, type MundoId } from "./mundos";
import "./aprendizaje.css";

/**
 * Entrada al mundo elegido, como una película corta:
 *   1. Portal: se abre un círculo del color del mundo con su foto y suben sus decoraciones.
 *   2. Recorrido: las fotos del mundo llegan como tarjetas, con su nombre.
 *   3. Misión: la mascota cuenta el cuento de hoy (voz + subtítulo).
 * La película completa (unos 11 s) se ve la PRIMERA vez que el niño entra a cada mundo; después,
 * solo el portal (3,5 s). Siempre se puede saltar con «¡A jugar!».
 * Con animaciones calmadas o prefers-reduced-motion es un fundido corto, sin nada que flote.
 */
const AL: Record<MundoId | "casa", string> = {
  oceano: "al Océano", granja: "a la Granja", frutas: "al mundo de las Frutas", espacio: "al Espacio",
  dinos: "al mundo de los Dinosaurios", vehiculos: "al mundo de los Vehículos", selva: "a la Selva",
  heroes: "al mundo de los Héroes", deportes: "al mundo de los Deportes", casa: "a Mi casa",
};
export const COLOR_CASA = "#8a4fd1";
export const colorMundo = (m: MundoId | "casa") => (m === "casa" ? COLOR_CASA : MUNDO_INFO[m].color);

const sinMovimiento = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Qué películas ya vio cada niño (solo en este navegador; no es un dato que salga del equipo)
const CLAVE = "nb-peliculas-vistas";
const vistas = (): string[] => { try { return JSON.parse(localStorage.getItem(CLAVE) ?? "[]"); } catch { return []; } };
export const peliculaVista = (ninoId: string, mundo: string) => vistas().includes(`${ninoId}:${mundo}`);
export const marcarPelicula = (ninoId: string, mundo: string) => {
  try { localStorage.setItem(CLAVE, JSON.stringify([...new Set([...vistas(), `${ninoId}:${mundo}`])].slice(-60))); } catch { /* sin almacenamiento: se verá otra vez */ }
};

/** Duración de cada escena (ms). La misión dura según lo largo del cuento. */
export function tiempos(completa: boolean, corta: boolean, narracion = ""): number[] {
  if (corta) return [1600];
  if (!completa) return [3600];
  const palabras = narracion.split(/\s+/).filter(Boolean).length;
  return [2600, 4200, Math.min(9000, Math.max(4200, palabras * 330))];
}

export default function EntradaMundo({ mundo, foto, fotos = [], animal, etapa = 0, subtitulo, narracion, completa = false, calmado = false, decir, onFin }: {
  mundo: MundoId | "casa";
  foto?: string | null;
  /** Fotos del mundo para el recorrido */
  fotos?: ItemFoto[];
  animal?: string | null;
  etapa?: number;
  subtitulo?: string;
  /** Texto de la misión: se lee en voz alta y se muestra como subtítulo */
  narracion?: string;
  /** true = película completa (primera vez en este mundo) */
  completa?: boolean;
  calmado?: boolean;
  decir?: (t: string) => void;
  onFin: () => void;
}) {
  const boton = useRef<HTMLButtonElement>(null);
  const fin = useRef(onFin);
  fin.current = onFin;
  const hablar = useRef(decir);
  hablar.current = decir;
  const corta = calmado || sinMovimiento();
  const pelicula = completa && !corta && fotos.length > 0;
  const duraciones = tiempos(pelicula, corta, narracion);
  const [escena, setEscena] = useState(0);
  const hablado = useRef(false); // la misión se narra una sola vez

  useEffect(() => { boton.current?.focus(); }, []);

  useEffect(() => {
    // La misión se narra al llegar a su escena (o al poco de empezar, si no hay película)
    if (narracion && !hablado.current && ((pelicula && escena === 2) || (!pelicula && escena === 0))) {
      const id = window.setTimeout(() => { hablado.current = true; hablar.current?.(narracion); }, pelicula ? 300 : 700);
      return () => window.clearTimeout(id);
    }
  }, [escena, pelicula, narracion]);

  useEffect(() => {
    const id = window.setTimeout(() => (escena + 1 < duraciones.length ? setEscena(escena + 1) : fin.current()), duraciones[escena]);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [escena]);

  return (
    <div className={`entrada ${corta ? "corta" : ""} ${pelicula ? "pelicula" : ""}`} style={{ "--mundo": colorMundo(mundo) } as CSSProperties}
      role="dialog" aria-modal="true" aria-label={`Llegamos ${AL[mundo]}`} data-testid="entrada-mundo" data-escena={escena}>
      {!corta && <DecoMundo mundo={mundo} n={14} modo="flotar" className="entrada-deco" />}

      {escena === 0 && (
        <div className="entrada-escena" key="portal">
          <div className="entrada-portal">
            {foto ? <img src={foto} alt="" /> : <span className="entrada-portal-vacio" />}
          </div>
          <h1 id="entrada-t" className="entrada-titulo">¡Llegamos {AL[mundo]}!</h1>
          {subtitulo && <p className="entrada-sub">{subtitulo}</p>}
          {animal && !pelicula && <div className="entrada-mascota"><Mascota animal={animal} etapa={etapa} estado={corta ? "quieto" : "celebra"} tam={120} /></div>}
        </div>
      )}

      {escena === 1 && (
        <div className="entrada-escena" key="recorrido" data-testid="pelicula-recorrido">
          <h2 className="entrada-titulo chico">¿Quién vive aquí?</h2>
          <div className="entrada-tarjetas">
            {fotos.slice(0, 5).map((f, i) => (
              <figure key={f.clave} className="entrada-tarjeta" style={{ animationDelay: `${i * 0.55}s`, "--giro": `${(i % 2 ? 1 : -1) * (3 + i)}deg` } as CSSProperties}>
                <img src={urlFoto(f.src)} alt="" />
                <figcaption>{f.plural[0].toUpperCase() + f.plural.slice(1)}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      )}

      {escena === 2 && (
        <div className="entrada-escena" key="mision" data-testid="pelicula-mision">
          <span className="entrada-etiqueta">Tu misión</span>
          <h2 className="entrada-titulo chico">{subtitulo}</h2>
          <div className="entrada-cuento">
            {animal && <Mascota animal={animal} etapa={etapa} estado="feliz" tam={130} />}
            {narracion && <p className="entrada-globo">{narracion}</p>}
          </div>
        </div>
      )}

      <div className="entrada-pie">
        {pelicula && (
          <ol className="entrada-puntos" aria-label={`Escena ${escena + 1} de 3`}>
            {[0, 1, 2].map((k) => <li key={k} className={k === escena ? "aqui" : k < escena ? "visto" : ""} />)}
          </ol>
        )}
        <button ref={boton} type="button" className="boton claro entrada-boton" onClick={() => fin.current()} data-testid="entrada-jugar">
          ¡A jugar!
        </button>
      </div>
    </div>
  );
}
