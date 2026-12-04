import { useEffect, useMemo, useRef, useState } from "react";
import { Icono } from "../../marca/Iconos";
import { urlFoto, type ItemFoto } from "../mundos";
import "./juegos.css";

/**
 * «Memoria del mundo»: juego tranquilo para las pausas. Cartas boca abajo con fotos del mundo;
 * se voltean de a dos para encontrar las parejas. Sin tiempo, sin errores que cuenten y se puede
 * dejar en cualquier momento. El orden se mezcla una vez por partida.
 */
export default function MemoriaMundo({ fotos, parejas = 3, onTerminar, decir, color = "#4d7bff" }: {
  fotos: ItemFoto[];
  parejas?: number;
  onTerminar: () => void;
  decir: (t: string) => void;
  color?: string;
}) {
  const cartas = useMemo(() => {
    const elegidas = fotos.slice(0, Math.min(parejas, fotos.length));
    const mazo = elegidas.flatMap((f, i) => [{ id: `${i}a`, par: i, foto: f }, { id: `${i}b`, par: i, foto: f }]);
    for (let i = mazo.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [mazo[i], mazo[j]] = [mazo[j], mazo[i]];
    }
    return mazo;
  }, [fotos, parejas]);
  const [abiertas, setAbiertas] = useState<number[]>([]);
  const [hechas, setHechas] = useState<number[]>([]);
  const espera = useRef<number | undefined>(undefined);
  const total = cartas.length / 2;
  const gano = hechas.length === total && total > 0;

  useEffect(() => () => window.clearTimeout(espera.current), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (gano) decir("¡Encontraste todas las parejas!"); }, [gano]);

  const tocar = (k: number) => {
    if (abiertas.length === 2 || abiertas.includes(k) || hechas.includes(cartas[k].par)) return;
    const ahora = [...abiertas, k];
    setAbiertas(ahora);
    decir(cartas[k].foto.singular);
    if (ahora.length < 2) return;
    const [a, b] = ahora;
    if (cartas[a].par === cartas[b].par) {
      setHechas((h) => [...h, cartas[a].par]);
      setAbiertas([]);
    } else {
      espera.current = window.setTimeout(() => setAbiertas([]), 1100);
    }
  };

  return (
    <div className="memoria" data-testid="juego-memoria" style={{ ["--c" as string]: color }}>
      <h1>Memoria del mundo</h1>
      <p className="suave">{gano ? "¡Encontraste todas las parejas!" : "Voltea dos cartas y busca las que son iguales."}</p>
      <div className="memoria-mesa" role="group" aria-label={`Cartas: ${hechas.length} de ${total} parejas encontradas`}>
        {cartas.map((c, k) => {
          const vista = abiertas.includes(k) || hechas.includes(c.par);
          return (
            <button key={c.id} type="button" className={`memoria-carta ${vista ? "vista" : ""} ${hechas.includes(c.par) ? "hecha" : ""}`}
              onClick={() => tocar(k)} disabled={hechas.includes(c.par)} data-testid={`carta-${k}`}
              aria-label={vista ? c.foto.singular : `Carta ${k + 1}, boca abajo`}>
              <span className="memoria-cara memoria-dorso" aria-hidden="true"><Icono nombre="estrella" tam={30} relleno /></span>
              <span className="memoria-cara memoria-frente" aria-hidden="true"><img src={urlFoto(c.foto.src)} alt="" draggable={false} /></span>
            </button>
          );
        })}
      </div>
      <button type="button" className="boton memoria-seguir" onClick={onTerminar} data-testid="continuar">
        {gano ? "¡Seguir jugando!" : "Volver a las preguntas"}
      </button>
    </div>
  );
}
