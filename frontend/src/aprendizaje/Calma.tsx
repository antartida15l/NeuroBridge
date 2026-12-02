import { useEffect, useRef, useState } from "react";
import "./aprendizaje.css";

const INHALAR_S = 4;
const EXHALAR_S = 5;
const MIN_CICLOS = 2;
const MAX_CICLOS = 6;
const LECTURAS_TRANQUILAS = 3;   // lecturas seguidas sin expresión de malestar
const MALESTAR = new Set(["enojo", "miedo", "triste", "asco", "desprecio"]);

/**
 * Regulación antes de seguir: respiración guiada con una burbuja (inhalar 4 s, exhalar 5 s).
 * Con cámara, vuelve a la pregunta cuando su cara se ve tranquila varias lecturas seguidas
 * (después de al menos 2 respiraciones). Sin cámara, tras 3 respiraciones. Siempre puede decir
 * «Ya estoy bien»: la decisión final es del niño. Nunca dice «estás enojado».
 */
export default function Calma({ emocion, rostro, decir, onListo }: {
  emocion: string | null | undefined;
  rostro: boolean | null | undefined;
  decir: (t: string) => void;
  onListo: () => void;
}) {
  const [fase, setFase] = useState<"inhala" | "exhala">("inhala");
  const [ciclos, setCiclos] = useState(0);
  const [tranquilas, setTranquilas] = useState(0);
  const conCamara = useRef(false);
  const listoRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    decir("Vamos a respirar juntos. Mira la burbuja.");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      if (fase === "inhala") setFase("exhala");
      else {
        setFase("inhala");
        setCiclos((c) => c + 1);
      }
    }, (fase === "inhala" ? INHALAR_S : EXHALAR_S) * 1000);
    return () => window.clearTimeout(id);
  }, [fase]);

  // Cada lectura nueva de la cámara: ¿se ve tranquilo?
  useEffect(() => {
    if (rostro === undefined || rostro === null) return;
    conCamara.current = true;
    setTranquilas((n) => (rostro && !MALESTAR.has(emocion ?? "") ? n + 1 : 0));
  }, [emocion, rostro]);

  const calmado = conCamara.current ? tranquilas >= LECTURAS_TRANQUILAS && ciclos >= MIN_CICLOS : ciclos >= 3;
  const terminado = calmado || ciclos >= MAX_CICLOS;

  useEffect(() => {
    if (!terminado) return;
    decir(calmado ? "¡Muy bien! Ya estás tranquilo. ¿Seguimos?" : "Muy bien. Cuando quieras, seguimos.");
    listoRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terminado]);

  return (
    <div className="calma" data-testid="calma">
      <h1>{terminado ? "¡Lo hiciste muy bien!" : fase === "inhala" ? "Toma aire…" : "Suelta el aire…"}</h1>
      <div className={`calma-burbuja ${fase}`} aria-hidden="true" />
      <p className="calma-cuenta" aria-live="polite">{terminado ? "Cuando quieras, seguimos" : `Respiración ${Math.min(ciclos + 1, MAX_CICLOS)}`}</p>
      <button ref={listoRef} className="boton" style={{ minHeight: 52, padding: "0 26px" }} onClick={onListo} disabled={!terminado && ciclos < 1} data-testid="calma-listo">
        {terminado ? "¡Seguimos!" : "Ya estoy bien"}
      </button>
    </div>
  );
}
