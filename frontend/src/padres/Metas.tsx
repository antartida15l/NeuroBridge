import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "../api/cliente";
import { Icono } from "../marca/Iconos";
import { confirmar } from "../marca/Confirmar";
import { fechaCorta } from "../reportes/etiquetas";

export type Meta = { id: string; tipo: "sesiones" | "aciertos" | "minutos"; texto: string; objetivo: number; avance: number; recompensa: string; desde: string; hasta: string; cumplida: boolean; estado: "activa" | "cumplida" | "vencida" | "cancelada" };
export type Plan = { id: string; habilidad: string; estilo: string | null; nivel_max: number | null; preguntas: number | null; sesiones_semana: number | null; indicacion: string; desde: string; hasta: string; especialista: string | null; resumen: string; sesiones_esta_semana: number };

const TIPOS = [
  { k: "sesiones", t: "Sesiones terminadas", sugerido: 5 },
  { k: "aciertos", t: "Respuestas acertadas", sugerido: 30 },
  { k: "minutos", t: "Minutos de práctica", sugerido: 40 },
] as const;
const ESTADO: Record<Meta["estado"], string> = { activa: "En curso", cumplida: "¡Cumplida!", vencida: "Terminó el plazo", cancelada: "Cancelada" };

/** Metas con recompensa real: pocas, claras y con un premio que sea un plan juntos. */
export default function Metas({ ninoId, nombre }: { ninoId: string; nombre: string }) {
  const [metas, setMetas] = useState<Meta[] | null>(null);
  const [tipo, setTipo] = useState<Meta["tipo"]>("sesiones");
  const [objetivo, setObjetivo] = useState(5);
  const [recompensa, setRecompensa] = useState("");
  const [dias, setDias] = useState(7);
  const [estado, setEstado] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(() => {
    api<Meta[]>(`/metas?nino_id=${ninoId}`, { zona: true }).then(setMetas, (e) => setEstado(e.message));
  }, [ninoId]);
  useEffect(cargar, [cargar]);

  async function crear(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setEstado(null);
    try {
      await api("/metas", { zona: true, cuerpo: { nino_id: ninoId, tipo, objetivo, recompensa, dias } });
      setRecompensa("");
      setEstado(`Listo: ${nombre} verá su meta al empezar y al terminar cada sesión.`);
      cargar();
    } catch (err) {
      setEstado(err instanceof Error ? err.message : "No se pudo crear la meta");
    } finally {
      setOcupado(false);
    }
  }
  async function cancelar(m: Meta) {
    if (!(await confirmar({ titulo: "¿Cancelar la meta?", texto: `«${m.texto} → ${m.recompensa}» dejará de mostrarse.`, aceptar: "Cancelar meta", peligro: true }))) return;
    await api(`/metas/${m.id}`, { metodo: "DELETE", zona: true }).catch(() => undefined);
    cargar();
  }

  return (
    <div className="metas" data-testid="metas">
      <h3 className="av-titulo">Metas y recompensas</h3>
      <p className="suave" style={{ marginTop: -6 }}>Una meta corta con un premio que sea una experiencia juntos (ir al parque, cocinar algo, elegir la película). Mejor premiar el esfuerzo que la perfección.</p>
      {metas && metas.length > 0 && (
        <ul className="metas-lista">
          {metas.map((m) => (
            <li key={m.id} className={`meta ${m.estado}`}>
              <div className="meta-cab">
                <strong>{m.texto}</strong>
                <span className={`etiqueta ${m.estado === "cumplida" ? "si" : m.estado === "activa" ? "info" : ""}`}>{ESTADO[m.estado]}</span>
              </div>
              <div className="viaje-barra" role="progressbar" aria-valuemin={0} aria-valuemax={m.objetivo} aria-valuenow={m.avance} aria-label={`Avance: ${m.avance} de ${m.objetivo}`}>
                <span style={{ width: `${Math.max(4, (m.avance / m.objetivo) * 100)}%` }} />
              </div>
              <small>{m.avance} de {m.objetivo} · Premio: <strong>{m.recompensa}</strong> · hasta el {fechaCorta(m.hasta)}</small>
              {m.estado === "activa" && <button className="boton fantasma pequeno" onClick={() => void cancelar(m)}>Cancelar</button>}
            </li>
          ))}
        </ul>
      )}
      <form className="metas-form" onSubmit={crear}>
        <label>Qué tiene que lograr
          <select value={tipo} onChange={(e) => { const t = e.target.value as Meta["tipo"]; setTipo(t); setObjetivo(TIPOS.find((x) => x.k === t)!.sugerido); }}>
            {TIPOS.map((t) => <option key={t.k} value={t.k}>{t.t}</option>)}
          </select>
        </label>
        <label>Cuántas
          <input type="number" min={1} max={tipo === "sesiones" ? 30 : tipo === "aciertos" ? 500 : 600} value={objetivo} onChange={(e) => setObjetivo(Number(e.target.value))} required />
        </label>
        <label>En cuántos días
          <select value={dias} onChange={(e) => setDias(Number(e.target.value))}>
            {[3, 7, 14, 30].map((d) => <option key={d} value={d}>{d} días</option>)}
          </select>
        </label>
        <label className="metas-premio">Premio
          <input value={recompensa} maxLength={80} minLength={2} required placeholder="Ej.: ir juntos al parque" onChange={(e) => setRecompensa(e.target.value)} />
        </label>
        <button className="boton" type="submit" disabled={ocupado || recompensa.trim().length < 2}><Icono nombre="estrella" tam={16} /> Crear meta</button>
      </form>
      {estado && <p className="suave" role="status">{estado}</p>}
    </div>
  );
}

/** Plan de trabajo que dejó el especialista: la familia lo ve y lo puede quitar. */
export function PlanesFamilia({ ninoId }: { ninoId: string }) {
  const [planes, setPlanes] = useState<Plan[]>([]);
  const cargar = useCallback(() => {
    api<Plan[]>(`/planes/ninos/${ninoId}`).then(setPlanes, () => setPlanes([]));
  }, [ninoId]);
  useEffect(cargar, [cargar]);
  if (planes.length === 0) return null;
  async function quitar(p: Plan) {
    if (!(await confirmar({ titulo: "¿Quitar el plan?", texto: "Las próximas sesiones volverán a usar tus ajustes y lo que el sistema aprendió.", aceptar: "Quitar plan", peligro: true }))) return;
    await api(`/planes/ninos/${ninoId}/${p.id}`, { metodo: "DELETE", zona: true }).catch(() => undefined);
    cargar();
  }
  return (
    <div className="apr-proxima" data-testid="planes-familia">
      {planes.map((p) => (
        <div key={p.id} className="plan-fila">
          <strong><Icono nombre="especialista" tam={16} /> Plan del especialista: {p.resumen}</strong>
          {p.indicacion && <span>«{p.indicacion}»</span>}
          <small className="suave">{p.especialista} · hasta el {fechaCorta(p.hasta)}{p.sesiones_semana ? ` · esta semana: ${p.sesiones_esta_semana} de ${p.sesiones_semana} sesiones` : ""}</small>
          <button className="boton fantasma pequeno" onClick={() => void quitar(p)}>Quitar plan</button>
        </div>
      ))}
    </div>
  );
}
