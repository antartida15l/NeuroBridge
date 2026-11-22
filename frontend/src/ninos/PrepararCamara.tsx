import { useState } from "react";
import { mensajeCamara, omitirCamara, prepararCamara } from "../ia/camara";

/**
 * Paso para el adulto antes de dar el equipo al niño: acepta el permiso del navegador y deja la cámara lista.
 * No muestra imagen; el niño nunca ve la cámara.
 */
export default function PrepararCamara({ onLista, onSinCamara }: { onLista: () => void; onSinCamara: () => void }) {
  const [estado, setEstado] = useState<"espera" | "trabajando" | "error">("espera");
  const [error, setError] = useState<string | null>(null);

  async function preparar() {
    setEstado("trabajando");
    setError(null);
    try {
      await prepararCamara();
      omitirCamara(false);
      onLista();
    } catch (e) {
      setError(mensajeCamara(e));
      setEstado("error");
    }
  }

  return (
    <section className="tarjeta" data-testid="preparar-camara">
      <h2 style={{ marginTop: 0 }}>Antes de empezar: preparar la cámara</h2>
      <p>
        Un adulto debe aceptar el permiso del navegador una vez. Después, la cámara queda lista y las sesiones
        arrancan sin pedir nada. La imagen no se ve, no se guarda y no sale de este equipo.
      </p>
      <div className="fila">
        <button className="boton" onClick={preparar} disabled={estado === "trabajando"} data-testid="boton-preparar">
          {estado === "trabajando" ? "Preparando…" : estado === "error" ? "Reintentar" : "Preparar cámara"}
        </button>
        <button className="boton secundario" onClick={() => { omitirCamara(true); onSinCamara(); }} disabled={estado === "trabajando"}>
          Jugar sin cámara esta vez
        </button>
      </div>
      {estado === "trabajando" && <p className="suave">Si el navegador pregunta, elige «Permitir». La primera vez tarda unos segundos en cargar.</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}