import { useEffect, useRef, useState } from "react";
import Mascota, { type EstadoMascota } from "./Mascota";
import type { EstadoCompanero } from "./mundos";
import "./aprendizaje.css";

/**
 * El compañero del niño: una mascota animada que crece por etapas (Bebé → Explorador → Aventurero →
 * Héroe → Leyenda) y gana accesorios. Nunca baja: premia el esfuerzo, no solo los aciertos.
 */

const BIEN = ["¡Bien!", "¡Genial!", "¡Lo lograste!", "¡Eso es!"];
const ANIMO = ["¡Tú puedes!", "¡Casi!", "Otra vez, juntos", "¡Sigue así!"];
const RACHA = ["¡Qué racha!", "¡Imparable!", "¡Vamos!"];

/**
 * En la sesión. Cada vez que sube `feliz` (acierto) salta; con `racha` celebra; con `animo` (falló)
 * inclina la cabeza y saluda. El globo es visual: el mensaje ya se anuncia en la retroalimentación.
 */
export function BurbujaCompanero({ c, feliz, animo = 0, racha = 0 }: { c: EstadoCompanero; feliz: number; animo?: number; racha?: number }) {
  const [estado, setEstado] = useState<EstadoMascota>("quieto");
  const [globo, setGlobo] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  // Solo reacciona cuando el contador CAMBIA (no al aparecer, ni al repetir efectos en modo estricto)
  const previo = useRef({ feliz, animo });

  const reaccionar = (e: EstadoMascota, frases: string[], n: number) => {
    setEstado(e);
    setGlobo(frases[n % frases.length]);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { setEstado("quieto"); setGlobo(null); }, e === "celebra" ? 2400 : 1700);
  };

  useEffect(() => {
    if (feliz !== previo.current.feliz) reaccionar(racha >= 3 ? "celebra" : "feliz", racha >= 3 ? RACHA : BIEN, feliz);
    else if (animo !== previo.current.animo) reaccionar("animo", ANIMO, animo);
    previo.current = { feliz, animo };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feliz, animo]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  if (!c.animal) return null;
  return (
    <div className={`comp-burbuja etapa-${c.etapa}`} aria-hidden="true" data-testid="companero">
      {globo && <span className={`comp-globo ${estado}`} key={`${feliz}-${animo}`}>{globo}</span>}
      <Mascota animal={c.animal} etapa={c.etapa} estado={estado} tam={92} />
      <span className="comp-nombre">{c.nombre}</span>
    </div>
  );
}

/** Tarjeta del final: cuánto creció hoy. */
export function TarjetaCompanero({ antes, despues }: { antes: EstadoCompanero | null; despues: EstadoCompanero }) {
  if (!despues.animal) return null;
  const crecio = !!antes && despues.etapa > antes.etapa;
  const ganado = antes ? despues.xp - antes.xp : 0;
  const pct = Math.round(despues.progreso * 100);
  return (
    <section className={`comp-tarjeta etapa-${despues.etapa} ${crecio ? "crecio" : ""}`} data-testid="tarjeta-companero" aria-label={`Tu compañero ${despues.nombre}`}>
      <div className="comp-tarjeta-masc">
        <Mascota animal={despues.animal} etapa={despues.etapa} estado={crecio ? "celebra" : ganado > 0 ? "feliz" : "quieto"} tam={104} />
      </div>
      <div className="comp-info">
        <strong role="status">{crecio ? `¡${despues.nombre} creció! Ahora es ${despues.etapa_nombre}` : `${despues.nombre} · ${despues.etapa_nombre}`}</strong>
        {ganado > 0 && <span className="comp-ganado">+{ganado} de energía hoy</span>}
        <div className="viaje-barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
          aria-label={despues.siguiente_xp ? "Energía para crecer" : "Etapa máxima"}>
          <span style={{ width: `${Math.max(4, pct)}%` }} />
        </div>
        {despues.siguiente_xp && <small className="comp-falta">Le faltan {Math.max(0, despues.siguiente_xp - despues.xp)} de energía para crecer</small>}
      </div>
    </section>
  );
}
