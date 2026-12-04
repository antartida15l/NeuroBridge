import type { CSSProperties } from "react";
import { Icono } from "../../marca/Iconos";
import type { MundoId } from "../mundos";
import "./juegos.css";

/**
 * «Atrapa la respuesta»: las respuestas flotan despacio como burbujas (Océano), planetas (Espacio) o
 * globos (los demás mundos). Se toca la correcta. No hay tiempo, ni vidas, ni nada que se escape:
 * flotan en su sitio. Con animaciones calmadas o prefers-reduced-motion se quedan quietas.
 */
const FORMA: Partial<Record<MundoId | "casa", "burbuja" | "planeta">> = { oceano: "burbuja", espacio: "planeta" };
const COLORES = ["#4d7bff", "#ff7a5c", "#16b6a3", "#8b6cf6"];
const LETRAS = ["A", "B", "C", "D"];

export default function AtrapaRespuesta({ opciones, intentos, acertada, descartadas, bloqueado, onElegir, mundo }: {
  opciones: string[];
  intentos: number[];
  acertada: number | null;
  descartadas: number[];
  bloqueado: boolean;
  onElegir: (i: number) => void;
  mundo: MundoId | "casa" | null;
}) {
  const forma = (mundo && FORMA[mundo]) || "globo";
  return (
    <div className={`juego atrapa forma-${forma}`} data-testid="juego-atrapa">
      <p className="juego-orden">Toca {forma === "burbuja" ? "la burbuja" : forma === "planeta" ? "el planeta" : "el globo"} con la respuesta correcta.</p>
      <div className="atrapa-cielo" role="group" aria-label="Respuestas">
        {opciones.map((o, i) => {
          const estado = acertada === i ? "acierto" : intentos.includes(i) ? "fallo" : descartadas.includes(i) ? "descartada" : "";
          return (
            <button key={i} type="button" className={`atrapa-blanco ${estado}`} data-testid={`opcion-${i}`}
              style={{ "--c": COLORES[i % COLORES.length], animationDelay: `${i * -1.3}s`, "--deriva": `${i % 2 ? 10 : -10}px` } as CSSProperties}
              disabled={bloqueado || estado !== "" || acertada !== null} onClick={() => onElegir(i)}
              aria-label={`${LETRAS[i]}: ${o}${estado === "fallo" ? " (ya la probaste)" : estado === "acierto" ? " (correcta)" : ""}`}>
              <span className="atrapa-valor">{estado === "acierto" ? <Icono nombre="check" tam={34} grosor={3.4} /> : o}</span>
              {forma === "globo" && <span className="atrapa-hilo" aria-hidden="true" />}
              {estado === "acierto" && <span className="atrapa-chispas" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
