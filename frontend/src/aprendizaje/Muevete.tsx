import { useEffect, useRef, useState } from "react";
import { Icono } from "../marca/Iconos";
import { Patito } from "./Dibujos";
import "./aprendizaje.css";

// Retos cortos y tranquilos: se pueden hacer sentados, sin saltos ni carreras (seguros en casa).
export const RETOS = [
  ["Estira los brazos hacia el cielo como una jirafa", "Ahora tócate los pies", "Respira hondo y suelta el aire despacio"],
  ["Aplaude tres veces", "Mueve los hombros en círculos", "Sacude las manos como un patito que sale del agua"],
  ["Ponte de pie y marcha en tu sitio", "Gira la cabeza despacio a un lado y al otro", "Siéntate y respira tranquilo"],
  ["Abre y cierra las manos como una estrella", "Mueve los brazos como alas de pájaro", "Quédate quieto como una estatua"],
  ["Haz un círculo grande con los brazos", "Toca tu nariz y luego tus orejas", "Infla las mejillas como un pez globo y suelta el aire"],
  ["Estírate hacia un lado como un gato", "Ahora hacia el otro lado", "Dale un abrazo fuerte a tus hombros"],
];
const SEG_PASO = 5;

/** Pausa corta para moverse (estilo «movimiento»): 3 pasos de 5 segundos, se puede saltar. */
export default function Muevete({ ronda, decir, onListo }: { ronda: number; decir: (t: string) => void; onListo: () => void }) {
  const pasos = RETOS[ronda % RETOS.length];
  const [paso, setPaso] = useState(0);
  const [resta, setResta] = useState(SEG_PASO);
  const listoRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    decir(pasos[paso]);
    setResta(SEG_PASO);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso]);

  useEffect(() => {
    const id = window.setInterval(() => setResta((r) => r - 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (resta > 0) return;
    if (paso < pasos.length - 1) setPaso((p) => p + 1);
    else listoRef.current?.focus();
  }, [resta, paso, pasos.length]);

  const fin = paso === pasos.length - 1 && resta <= 0;
  return (
    <div className="muevete" data-testid="muevete">
      <h1>¡A moverse!</h1>
      <div className="muevete-fig" aria-hidden="true"><Patito tam={110} /></div>
      <p className="muevete-paso" aria-live="polite">{pasos[paso]}</p>
      <p className="suave">Paso {paso + 1} de {pasos.length}{!fin && ` · ${Math.max(0, resta)} s`}</p>
      <div className="fila" style={{ justifyContent: "center", gap: 10, marginTop: 12 }}>
        <button ref={listoRef} className="boton" style={{ minHeight: 52, padding: "0 26px" }} onClick={onListo} data-testid="muevete-listo">
          <Icono nombre="check" tam={18} /> {fin ? "¡Listo, a seguir!" : "Ya terminé"}
        </button>
      </div>
    </div>
  );
}
