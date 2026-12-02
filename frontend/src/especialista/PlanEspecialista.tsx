import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "../api/cliente";
import { ESTILOS } from "../aprendizaje/escenas";
import { Icono } from "../marca/Iconos";
import type { Plan } from "../padres/Metas";
import { fechaCorta } from "../reportes/etiquetas";

const HABILIDADES = [
  ["matematica_suma", "Sumas"], ["matematica_resta", "Restas"], ["lectura_silabas", "Sílabas"], ["lectura_comprension", "Lectura"],
] as const;

/**
 * Plan de trabajo: el especialista fija objetivos por actividad y el sistema los aplica solo al
 * abrir cada sesión (estilo, preguntas, nivel máximo). La familia lo ve y puede quitarlo.
 */
export default function PlanEspecialista({ ninoId, nombre }: { ninoId: string; nombre: string }) {
  const [planes, setPlanes] = useState<Plan[] | null>(null);
  const [habilidad, setHabilidad] = useState<string>("matematica_suma");
  const [estilo, setEstilo] = useState("");
  const [nivelMax, setNivelMax] = useState("");
  const [preguntas, setPreguntas] = useState("");
  const [semana, setSemana] = useState("");
  const [indicacion, setIndicacion] = useState("");
  const [dias, setDias] = useState(14);
  const [estado, setEstado] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(() => {
    api<Plan[]>(`/especialista/planes/ninos/${ninoId}`).then(setPlanes, (e) => setEstado(e.message));
  }, [ninoId]);
  useEffect(cargar, [cargar]);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setEstado(null);
    try {
      await api(`/especialista/planes/ninos/${ninoId}`, { cuerpo: {
        habilidad, estilo: estilo || null, nivel_max: nivelMax ? Number(nivelMax) : null,
        preguntas: preguntas ? Number(preguntas) : null, sesiones_semana: semana ? Number(semana) : null,
        indicacion, dias,
      } });
      setEstado(`Listo: las próximas sesiones de ${HABILIDADES.find((h) => h[0] === habilidad)?.[1]} seguirán este plan. La familia lo verá.`);
      setIndicacion("");
      cargar();
    } catch (err) {
      setEstado(err instanceof Error ? err.message : "No se pudo guardar el plan");
    } finally {
      setOcupado(false);
    }
  }
  async function terminar(p: Plan) {
    await api(`/especialista/planes/ninos/${ninoId}/${p.id}`, { metodo: "DELETE" }).catch(() => undefined);
    cargar();
  }

  return (
    <div className="mon" data-testid="plan-especialista">
      <div className="tarjeta">
        <h3><Icono nombre="calendario" tam={18} /> Plan vigente de {nombre}</h3>
        {planes === null ? <p className="suave">Cargando…</p> : planes.length === 0 ? <p className="suave">Aún no hay un plan. El sistema usa lo que eligió la familia y lo que aprendió de sus sesiones.</p> : (
          <ul className="metas-lista">
            {planes.map((p) => (
              <li key={p.id} className="meta">
                <strong>{p.resumen}</strong>
                {p.indicacion && <span>«{p.indicacion}»</span>}
                <small className="suave">Hasta el {fechaCorta(p.hasta)}{p.sesiones_semana ? ` · esta semana: ${p.sesiones_esta_semana} de ${p.sesiones_semana} sesiones` : ""}</small>
                <button className="boton fantasma pequeno" onClick={() => void terminar(p)}>Terminar plan</button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <form className="tarjeta metas-form" onSubmit={guardar}>
        <h3 style={{ gridColumn: "1 / -1", margin: 0 }}>Nuevo plan (reemplaza el de esa actividad)</h3>
        <label>Actividad
          <select value={habilidad} onChange={(e) => setHabilidad(e.target.value)}>{HABILIDADES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
        </label>
        <label>Estilo
          <select value={estilo} onChange={(e) => setEstilo(e.target.value)}>
            <option value="">Sin cambiar</option>
            {ESTILOS.map((s) => <option key={s.k} value={s.k}>{s.t}</option>)}
          </select>
        </label>
        <label>Nivel máximo
          <select value={nivelMax} onChange={(e) => setNivelMax(e.target.value)}>
            <option value="">Sin tope</option><option value="1">1 · Jardín</option><option value="2">2 · Montaña</option><option value="3">3 · Espacio</option>
          </select>
        </label>
        <label>Preguntas por sesión
          <input type="number" min={4} max={20} value={preguntas} placeholder="Según su edad" onChange={(e) => setPreguntas(e.target.value)} />
        </label>
        <label>Sesiones por semana
          <input type="number" min={1} max={14} value={semana} placeholder="Opcional" onChange={(e) => setSemana(e.target.value)} />
        </label>
        <label>Duración
          <select value={dias} onChange={(e) => setDias(Number(e.target.value))}>{[7, 14, 30, 60, 90].map((d) => <option key={d} value={d}>{d} días</option>)}</select>
        </label>
        <label className="metas-premio" style={{ gridColumn: "1 / -1" }}>Indicación para la familia
          <textarea rows={3} maxLength={600} value={indicacion} onChange={(e) => setIndicacion(e.target.value)} placeholder="Ej.: practicar restas con dibujos; si se frustra, pausa de respiración." />
        </label>
        <button className="boton" type="submit" disabled={ocupado}><Icono nombre="check" tam={16} /> Guardar plan</button>
        {estado && <p className="suave" role="status" style={{ gridColumn: "1 / -1" }}>{estado}</p>}
      </form>
    </div>
  );
}
