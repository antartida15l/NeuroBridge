import { Icono } from "../marca/Iconos";
import { fraseAvance, MUNDOS, type AvanceNivel, type Modo } from "./niveles";
import Mascota from "./Mascota";
import "./aprendizaje.css";

/** Camino de mundos al terminar: dónde está el niño y cuánto le falta para el siguiente. */
export function ViajeNiveles({ avance }: { avance: AvanceNivel }) {
  const actual = avance.nivel_despues;
  const subio = actual > avance.nivel_antes;
  const max = avance.nivel_max ?? MUNDOS.length;
  const pct = Math.round(Math.min(1, Math.max(0, avance.progreso ?? 0)) * 100);
  const frase = fraseAvance(avance);
  return (
    <section className={`viaje ${subio ? "subio" : ""}`} data-testid="viaje-niveles" aria-label="Tu camino de mundos">
      <p className="viaje-frase" role="status">{subio && <Icono nombre="cohete" tam={20} />} {frase}</p>
      <ol className="viaje-camino">
        {MUNDOS.slice(0, max).map((m) => {
          const estado = m.n < actual ? "pasado" : m.n === actual ? "aqui" : "futuro";
          return (
            <li key={m.n} className={`viaje-mundo ${m.clase} ${estado}`} aria-current={estado === "aqui" ? "step" : undefined}>
              <span className="viaje-ico" aria-hidden="true"><Icono nombre={estado === "futuro" ? "candado" : m.icono} tam={26} /></span>
              <span className="viaje-nombre">{m.nombre}</span>
              <span className="sr-only">{estado === "aqui" ? "Estás aquí" : estado === "pasado" ? "Superado" : "Por descubrir"}</span>
            </li>
          );
        })}
      </ol>
      <div className="viaje-barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
        aria-label={actual >= max ? "Cuánto dominas este mundo" : "Camino al siguiente mundo"}>
        <span style={{ width: `${Math.max(4, pct)}%` }} />
      </div>
    </section>
  );
}

/** Cartel del modo de juego de hoy (se ve en la primera pregunta): el niño sabe qué va a pasar. */
export function ModoDeHoy({ modo, onCerrar, mascota }: { modo: Modo; onCerrar: () => void; mascota?: { animal: string; etapa: number } | null }) {
  return (
    <div className={`modo-hoy ${modo.clase} ${mascota ? "con-mascota" : ""}`} data-testid="modo-hoy" role="note">
      {mascota
        ? <span className="modo-masc"><Mascota animal={mascota.animal} etapa={mascota.etapa} estado="feliz" tam={64} /></span>
        : <span className="modo-ico" aria-hidden="true"><Icono nombre={modo.icono} tam={26} /></span>}
      <span className="modo-txt"><strong>{mascota && <Icono nombre={modo.icono} tam={18} />} Modo {modo.titulo}</strong><span>{modo.frase}</span></span>
      <button type="button" className="modo-cerrar" onClick={onCerrar} aria-label="Cerrar el cartel"><Icono nombre="x" tam={18} /></button>
    </div>
  );
}
