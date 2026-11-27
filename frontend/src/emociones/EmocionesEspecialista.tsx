import { useEffect, useState } from "react";
import { api } from "../api/cliente";
import { Icono } from "../marca/Iconos";
import { fechaHora, nombreHabilidad } from "../reportes/etiquetas";
import DetalleSesion from "./DetalleSesion";
import EmocionesNino from "./EmocionesNino";
import { mmss, pct } from "./util";
import Cargando from "../marca/Cargando";

interface SesionLista { sesion_id: string; creado_en: string; habilidad: string; duracion_s: number; atencion_media: number | null; apoyo_max: number }
const BASE = "/especialista/emociones";
const APOYO = ["Normal", "Con pistas", "Con ejemplo"];

/** Pestaña «Emociones» del especialista: respeta el alcance que eligió la familia. */
export default function EmocionesEspecialista({ ninoId, alcance, dias }: { ninoId: string; alcance: "resumen" | "completo"; dias: number }) {
  const [sesiones, setSesiones] = useState<SesionLista[] | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);
  useEffect(() => {
    setAbierta(null);
    setSesiones(null);
    if (alcance !== "completo") return;
    api<SesionLista[]>(`${BASE}/ninos/${ninoId}/sesiones?dias=${dias}`).then(setSesiones, () => setSesiones([]));
  }, [ninoId, alcance, dias]);

  return (
    <div data-testid="emociones-especialista">
      <EmocionesNino ninoId={ninoId} dias={dias} base={BASE} zona={false} />
      {alcance !== "completo" ? (
        <p className="nota-privada"><Icono nombre="candado" tam={16} /><span>La familia compartió solo el resumen: las sesiones una por una no están incluidas en tu acceso.</span></p>
      ) : (
        <section className="rep-sec">
          <h3>Sesión por sesión</h3>
          {sesiones === null && <Cargando variante="filas" texto="Cargando las sesiones…" />}
          {sesiones?.length === 0 && <p className="suave">Todavía no hay sesiones con este registro en el período.</p>}
          <div className="ee-lista">
            {sesiones?.map((s) => (
              <div key={s.sesion_id} className={`ee-item ${abierta === s.sesion_id ? "abierta" : ""}`}>
                <button className="ee-fila" onClick={() => setAbierta(abierta === s.sesion_id ? null : s.sesion_id)} aria-expanded={abierta === s.sesion_id}>
                  <span className="ee-fecha">{fechaHora(s.creado_en)}</span>
                  <span>{nombreHabilidad(s.habilidad)}</span>
                  <span className="ds-chip"><Icono nombre="ojo" tam={13} /> {pct(s.atencion_media)}</span>
                  <span className="ds-chip">{APOYO[s.apoyo_max] ?? "Normal"}</span>
                  <span className="ee-dur">{mmss(s.duracion_s)}</span>
                  <Icono nombre={abierta === s.sesion_id ? "x" : "adelante"} tam={16} />
                </button>
                {abierta === s.sesion_id && <div className="ee-detalle"><DetalleSesion sesionId={s.sesion_id} base={BASE} zona={false} /></div>}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
