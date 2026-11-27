import { useState } from "react";
import { Icono } from "../marca/Iconos";
import { BURBUJAS, elegirAdivinanzas, type Adivinanza } from "./minijuegos";

interface Props {
  onTerminar: () => void;
}

/** Un descanso divertido y corto: explotar burbujas o resolver tres adivinanzas. Siempre se puede volver. */
export default function MiniJuego({ onTerminar }: Props) {
  const [juego] = useState<"burbujas" | "adivinanzas">(() => (Math.random() < 0.5 ? "burbujas" : "adivinanzas"));
  return (
    <div data-testid="minijuego" data-juego={juego}>
      {juego === "burbujas" ? <Burbujas onTerminar={onTerminar} /> : <Adivinanzas onTerminar={onTerminar} />}
      <p>
        <button className="boton secundario pequeno" onClick={onTerminar} data-testid="volver-ejercicios">
          Volver a los ejercicios
        </button>
      </p>
    </div>
  );
}

function Burbujas({ onTerminar }: Props) {
  const [reventadas, setReventadas] = useState<number[]>([]);
  const listas = reventadas.length === BURBUJAS;
  return (
    <>
      <h2>¡Revienta las burbujas!</h2>
      <div className="burbujas" role="group" aria-label="Burbujas">
        {Array.from({ length: BURBUJAS }, (_, i) => {
          const rota = reventadas.includes(i);
          return (
            <button
              key={i}
              className={`burbuja ${rota ? "rota" : ""}`}
              aria-label={rota ? "Burbuja reventada" : "Burbuja"}
              aria-disabled={rota}
              onClick={() => !rota && setReventadas((r) => [...r, i])}
              data-testid="burbuja"
            >
              {rota && <Icono nombre="chispa" tam={22} />}
            </button>
          );
        })}
      </div>
      {listas && (
        <p className="mensaje ok" role="status">
          ¡Muy bien! Ya descansaste un ratito.{" "}
          <button className="boton" onClick={onTerminar} data-testid="seguir">
            Seguir
          </button>
        </p>
      )}
    </>
  );
}

function Adivinanzas({ onTerminar }: Props) {
  const [ronda] = useState<Adivinanza[]>(() => elegirAdivinanzas(3));
  const [i, setI] = useState(0);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const actual = ronda[i];
  if (!actual) {
    return (
      <p className="mensaje ok" role="status">
        ¡Qué bien lo hiciste!{" "}
        <button className="boton" onClick={onTerminar} data-testid="seguir">
          Seguir
        </button>
      </p>
    );
  }
  return (
    <>
      <h2>Adivina qué es</h2>
      <p className="enunciado" style={{ fontSize: "1.4rem" }}>{actual.pista}</p>
      <div className="opciones" role="group" aria-label="Respuestas">
        {actual.opciones.map((o, k) => (
          <button
            key={k}
            className="opcion"
            data-testid="adivinanza-opcion"
            onClick={() => {
              if (k === actual.correcta) {
                setMensaje(null);
                setI((x) => x + 1);
              } else setMensaje("Casi. ¡Prueba otra!");
            }}
          >
            {o}
          </button>
        ))}
      </div>
      <p className="mensaje reintento" aria-live="polite">{mensaje ?? ""}</p>
    </>
  );
}