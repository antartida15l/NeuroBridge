import type { Nino } from "../api/tipos";
import { Icono } from "../marca/Iconos";
import { avatarDe } from "../ninos/avatar";

/** Elegir de qué niño ver algo: botones con su ícono (en vez de una lista desplegable). */
export default function ElegirNino({ ninos, valor, cambiar, etiqueta = "Perfil" }: { ninos: Nino[]; valor: string; cambiar: (id: string) => void; etiqueta?: string }) {
  return (
    <div className="elegir-nino" role="radiogroup" aria-label={etiqueta}>
      {ninos.map((n) => {
        const a = avatarDe(n.id);
        return (
          <button key={n.id} type="button" role="radio" aria-checked={n.id === valor} onClick={() => cambiar(n.id)}>
            <span className="elegir-nino-av" style={{ background: a.fondo }} aria-hidden="true"><Icono nombre={a.ico} tam={16} /></span>
            {n.nombre}
          </button>
        );
      })}
    </div>
  );
}
