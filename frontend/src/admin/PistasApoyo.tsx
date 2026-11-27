import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { api } from "../api/cliente";
import { Icono } from "../marca/Iconos";
import { nombreHabilidad } from "../reportes/etiquetas";
import { Barras, Porcentaje } from "./Graficos";
import { useDialogo } from "../accesibilidad/useDialogo";
import { confirmar } from "../marca/Confirmar";

interface Stats {
  pistas_30d: number;
  sesiones_con_pistas_30d: number;
  sesiones_con_emociones_30d: number;
  atencion_media_30d: number | null;
  por_nivel_pista: { clave: string; total: number }[];
  nivel_apoyo: { clave: string; total: number }[];
  por_habilidad: { clave: string; total: number }[];
  ejercicios_mas_pistas: { codigo: string; habilidad: string; nivel: number; pistas: number; escrita: boolean }[];
  pistas_escritas: number;
  ejercicios_total: number;
}
interface PistaEj { id: string; codigo: string; habilidad: string; nivel: number; activo: boolean; enunciado: string; pista1: string | null; pista2: string | null; general: string; usos: number }

const APOYO: Record<string, string> = { "0": "Normal", "1": "Con pistas", "2": "Con ejemplo" };

/** Administración del apoyo: estadísticas agregadas y pistas escritas a mano por ejercicio. */
export default function PistasApoyo() {
  const [st, setSt] = useState<Stats | null>(null);
  const [lista, setLista] = useState<PistaEj[]>([]);
  const [estado, setEstado] = useState<"todas" | "escritas" | "generales">("todas");
  const [habilidad, setHabilidad] = useState("");
  const [editando, setEditando] = useState<PistaEj | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(() => {
    api<Stats>("/admin/apoyo/estadisticas").then(setSt, (e) => setError(e.message));
    const q = new URLSearchParams({ estado, ...(habilidad ? { habilidad } : {}) });
    api<PistaEj[]>(`/admin/apoyo/pistas?${q}`).then(setLista, (e) => setError(e.message));
  }, [estado, habilidad]);
  useEffect(cargar, [cargar]);

  const habilidades = [...new Set(lista.map((e) => e.habilidad))].sort();
  return (
    <section data-testid="adm-apoyo">
      <div className="pagina-cab">
        <h2>Pistas y apoyo</h2>
        <p>Cuánto apoyo necesitan los niños (siempre en conjunto, nunca uno por uno) y las pistas de cada ejercicio.</p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}

      {st && (
        <>
          <div className="adm-tiles">
            <div className="adm-tile anim adm-c2"><span className="adm-tile-t"><span className="adm-tile-ico"><Icono nombre="chispa" tam={16} /></span>Pistas (30 días)</span><strong>{st.pistas_30d}</strong><small>en {st.sesiones_con_pistas_30d} sesiones</small></div>
            <div className="adm-tile anim adm-c1"><span className="adm-tile-t"><span className="adm-tile-ico"><Icono nombre="ojo" tam={16} /></span>Atención media</span><strong>{st.atencion_media_30d === null ? "—" : `${Math.round(st.atencion_media_30d * 100)} %`}</strong><small>{st.sesiones_con_emociones_30d} sesiones con registro</small></div>
            <div className="adm-tile anim adm-c0"><span className="adm-tile-t"><span className="adm-tile-ico"><Icono nombre="libro" tam={16} /></span>Pistas escritas</span><strong>{st.pistas_escritas}</strong><small>de {st.ejercicios_total} ejercicios</small></div>
          </div>
          <div className="rejilla-2">
            <div className="tarjeta">
              <h3>Apoyo que necesitaron las sesiones</h3>
              <Barras etiqueta="Sesiones por nivel de apoyo" datos={["0", "1", "2"].map((k) => ({ x: APOYO[k], y: st.nivel_apoyo.find((n) => n.clave === k)?.total ?? 0 }))} alto={150} />
            </div>
            <div className="tarjeta">
              <h3>Pistas por actividad</h3>
              {st.por_habilidad.length === 0 ? <p className="suave">Todavía no se pidieron pistas.</p> : (
                <Barras etiqueta="Pistas por actividad" datos={st.por_habilidad.map((h) => ({ x: nombreHabilidad(h.clave), y: h.total }))} alto={150} />
              )}
            </div>
          </div>
          {st.ejercicios_total > 0 && (
            <Porcentaje etiqueta="Ejercicios con pista escrita por el equipo" valor={st.pistas_escritas / st.ejercicios_total} detalle="Los demás usan la pista general de su actividad." />
          )}
          {st.ejercicios_mas_pistas.length > 0 && (
            <div className="tarjeta" style={{ marginTop: 16 }}>
              <h3>Ejercicios donde más ayuda piden</h3>
              <p className="suave" style={{ marginTop: -4 }}>Buenos candidatos para escribir una pista propia o revisar si el enunciado se entiende.</p>
              <div className="lista-filas">
                {st.ejercicios_mas_pistas.map((e) => (
                  <div key={e.codigo} className="fila-item">
                    <code>{e.codigo}</code>
                    <span style={{ flex: 1 }}>{nombreHabilidad(e.habilidad)} · nivel {e.nivel}</span>
                    <span className="ds-chip"><Icono nombre="chispa" tam={13} /> {e.pistas}</span>
                    <span className={`etiqueta ${e.escrita ? "ok" : "pendiente"}`}>{e.escrita ? "Pista escrita" : "Pista general"}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <h3 style={{ margin: "26px 0 10px" }}>Pistas de cada ejercicio</h3>
      <div className="adm-filtros">
        <div className="segmento" role="radiogroup" aria-label="Mostrar" style={{ marginLeft: 0 }}>
          {(["todas", "escritas", "generales"] as const).map((v) => (
            <button key={v} type="button" role="radio" aria-checked={estado === v} className={estado === v ? "activo" : ""} onClick={() => setEstado(v)}>{{ todas: "Todas", escritas: "Escritas", generales: "Sin escribir" }[v]}</button>
          ))}
        </div>
        <select aria-label="Actividad" value={habilidad} onChange={(e) => setHabilidad(e.target.value)}>
          <option value="">Todas las actividades</option>
          {habilidades.map((h) => <option key={h} value={h}>{nombreHabilidad(h)}</option>)}
        </select>
      </div>
      {lista.length === 0 ? <p className="suave">No hay ejercicios con ese filtro.</p> : (
        <div className="pa-lista">
          {lista.map((e) => (
            <div key={e.id} className="pa-item">
              <div className="pa-cab">
                <code>{e.codigo}</code>
                <span className="suave">{nombreHabilidad(e.habilidad)} · nivel {e.nivel}</span>
                {!e.activo && <span className="etiqueta pendiente">Borrador</span>}
                <span className="pa-usos" title="Veces que se pidió una pista en este ejercicio"><Icono nombre="chispa" tam={13} /> {e.usos}</span>
              </div>
              <p className="pa-enunciado">{e.enunciado || "(sin enunciado)"}</p>
              <p className={`pa-pista ${e.pista1 ? "escrita" : ""}`}><Icono nombre={e.pista1 ? "check" : "info"} tam={14} /> {e.pista1 ?? `General: ${e.general}`}</p>
              <button className="boton secundario pequeno" onClick={() => setEditando(e)}><Icono nombre="pincel" tam={14} /> {e.pista1 ? "Editar pista" : "Escribir pista"}</button>
            </div>
          ))}
        </div>
      )}
      {editando && <EditarPista e={editando} onCerrar={(cambio) => { setEditando(null); if (cambio) cargar(); }} />}
    </section>
  );
}

function EditarPista({ e, onCerrar }: { e: PistaEj; onCerrar: (cambio: boolean) => void }) {
  const caja = useDialogo(true, () => onCerrar(false));
  const [p1, setP1] = useState(e.pista1 ?? "");
  const [p2, setP2] = useState(e.pista2 ?? "");
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    setOcupado(true);
    setError(null);
    try {
      await api(`/admin/apoyo/pistas/${e.id}`, { metodo: "PUT", cuerpo: { pista1: p1.trim(), pista2: p2.trim() || null } });
      onCerrar(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar");
      setOcupado(false);
    }
  }
  async function quitar() {
    if (!(await confirmar({ titulo: "¿Quitar la pista escrita?", texto: "Se volverá a usar la pista general.", aceptar: "Quitar pista", peligro: true }))) return;
    await api(`/admin/apoyo/pistas/${e.id}`, { metodo: "DELETE" });
    onCerrar(true);
  }
  return createPortal(
    <div className="modal-fondo" role="dialog" aria-modal="true" aria-labelledby="t-pista" ref={caja} tabIndex={-1} onClick={(x) => x.target === x.currentTarget && onCerrar(false)}>
      <form className="modal" onSubmit={guardar} style={{ maxWidth: 560 }}>
        <h2 id="t-pista">Pista para {e.codigo}</h2>
        <p className="pa-enunciado">{e.enunciado}</p>
        <label htmlFor="p1">Pista 1: una forma de pensarlo (sin dar la respuesta)</label>
        <textarea id="p1" rows={3} maxLength={300} required minLength={3} value={p1} onChange={(x) => setP1(x.target.value)} placeholder={e.general} />
        <small className="ayuda-campo">{p1.length}/300 · Se lee en voz alta: frases cortas y simples.</small>
        <label htmlFor="p2">Pista 2 (opcional): un paso más concreto</label>
        <textarea id="p2" rows={3} maxLength={300} value={p2} onChange={(x) => setP2(x.target.value)} placeholder="Si la dejas vacía, se repite la pista 1 y se quita una respuesta incorrecta." />
        <p className="nota-privada"><Icono nombre="info" tam={16} /><span>Nunca escribas la respuesta. La pista 2 además quita una opción incorrecta automáticamente.</span></p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="modal-acciones">
          {e.pista1 && <button type="button" className="boton fantasma" onClick={() => void quitar()} style={{ marginRight: "auto" }}>Usar la general</button>}
          <button type="button" className="boton secundario" onClick={() => onCerrar(false)}>Cancelar</button>
          <button className="boton" disabled={ocupado || p1.trim().length < 3}>{ocupado ? "Guardando…" : "Guardar pista"}</button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
