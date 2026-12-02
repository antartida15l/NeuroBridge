import { fotoCompanero, type EstadoCompanero } from "./mundos";
import "./aprendizaje.css";

/**
 * El compañero del niño. Crece por etapas (Bebé → Explorador → Aventurero → Héroe → Leyenda):
 * el marco y la insignia cambian con la etapa. Nunca baja: premia el esfuerzo, no solo los aciertos.
 */
export function BurbujaCompanero({ c, feliz }: { c: EstadoCompanero; feliz: number }) {
  if (!c.animal) return null;
  return (
    <div className={`comp-burbuja etapa-${c.etapa}`} key={feliz} aria-hidden="true" data-testid="companero">
      <img src={fotoCompanero(c.animal)} alt="" />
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
      <img src={fotoCompanero(despues.animal)} alt="" />
      <div className="comp-info">
        <strong role="status">{crecio ? `¡${despues.nombre} creció! Ahora es ${despues.etapa_nombre}` : `${despues.nombre} · ${despues.etapa_nombre}`}</strong>
        {ganado > 0 && <span className="comp-ganado">+{ganado} de energía hoy</span>}
        <div className="viaje-barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
          aria-label={despues.siguiente_xp ? "Energía para crecer" : "Etapa máxima"}>
          <span style={{ width: `${Math.max(4, pct)}%` }} />
        </div>
      </div>
    </section>
  );
}
