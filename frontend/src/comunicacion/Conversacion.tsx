import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ApiError, api } from "../api/cliente";
import { Icono, type NombreIcono } from "../marca/Iconos";
import { fechaHora } from "../reportes/etiquetas";
import Cargando from "../marca/Cargando";
import { confirmar } from "../marca/Confirmar";

export interface AccesoChat {
  acceso_id: string;
  nino_id: string;
  nino_nombre: string;
  contraparte: string;
  estado: "vigente" | "expirado" | "revocado";
  expira_en: string;
  sin_leer: number;
  citas_por_responder: number;
  llamadas_permitidas: boolean;
}
interface Mensaje { id: number; autor_rol: "padre" | "especialista"; tipo: "mensaje" | "recomendacion"; texto: string; creado_en: string; leido: boolean; mio: boolean }
interface Cita { id: string; propuesta_por: "padre" | "especialista"; modo: "video" | "audio" | "externa"; inicio: string; duracion_min: number; nota: string | null; estado: "propuesta" | "confirmada" | "cancelada"; mia: boolean; puedo_confirmar: boolean }

const MODO: Record<Cita["modo"], { t: string; ico: NombreIcono }> = {
  video: { t: "Videollamada", ico: "video" },
  audio: { t: "Llamada de voz", ico: "telefono" },
  externa: { t: "Reunión externa", ico: "enlace" },
};
const mensaje = (e: unknown) => (e instanceof ApiError || e instanceof Error ? e.message : "Error");
const opciones = (soyPadre: boolean) => ({ zona: soyPadre }) as const;

/** Hilo entre la familia y el especialista de un acceso: mensajes, recomendaciones y llamadas. */
export default function Conversacion({ acceso, rol }: { acceso: AccesoChat; rol: "padre" | "especialista" }) {
  const soyPadre = rol === "padre";
  const [vista, setVista] = useState<"mensajes" | "llamadas">("mensajes");
  const [mensajes, setMensajes] = useState<Mensaje[] | null>(null);
  const [citas, setCitas] = useState<Cita[]>([]);
  const [texto, setTexto] = useState("");
  const [recomendacion, setRecomendacion] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [agendando, setAgendando] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const vigente = acceso.estado === "vigente";
  const base = `/comunicacion/accesos/${acceso.acceso_id}`;

  const cargar = useCallback(async () => {
    try {
      const [m, c] = await Promise.all([api<Mensaje[]>(`${base}/mensajes`, opciones(soyPadre)), api<Cita[]>(`${base}/citas`, opciones(soyPadre))]);
      setMensajes(m);
      setCitas(c);
    } catch (e) {
      setError(mensaje(e));
    }
  }, [base, soyPadre]);

  useEffect(() => {
    void cargar();
    const id = window.setInterval(() => document.visibilityState === "visible" && void cargar(), 8000);
    return () => window.clearInterval(id);
  }, [cargar]);
  useEffect(() => {
    caja.current?.scrollTo?.({ top: caja.current.scrollHeight });
  }, [mensajes?.length]);

  async function enviar() {
    const t = texto.trim();
    if (!t || ocupado) return;
    setOcupado(true);
    setError(null);
    try {
      await api(`${base}/mensajes`, { cuerpo: { texto: t, tipo: recomendacion ? "recomendacion" : "mensaje" }, ...opciones(soyPadre) });
      setTexto("");
      setRecomendacion(false);
      await cargar();
    } catch (e) {
      setError(mensaje(e));
    } finally {
      setOcupado(false);
    }
  }
  const alTeclear = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void enviar();
    }
  };

  async function accion(c: Cita, que: "confirmar" | "cancelar" | "unirse") {
    setError(null);
    try {
      if (que === "unirse") {
        const r = await api<{ url: string }>(`/comunicacion/citas/${c.id}/unirse`, opciones(soyPadre));
        window.open(r.url, "_blank", "noopener");
        return;
      }
      if (que === "cancelar" && !(await confirmar({ titulo: "¿Cancelar esta cita?", texto: "La otra persona verá que la cancelaste.", aceptar: "Cancelar cita", cancelar: "Mantener cita", peligro: true }))) return;
      await api(`/comunicacion/citas/${c.id}/${que}`, { metodo: "POST", ...opciones(soyPadre) });
      await cargar();
    } catch (e) {
      setError(mensaje(e));
    }
  }

  const proximas = citas.filter((c) => c.estado !== "cancelada" && new Date(c.inicio).getTime() + c.duracion_min * 60_000 > Date.now());
  const anteriores = citas.filter((c) => !proximas.includes(c));

  return (
    <div className="conv" data-testid="conversacion">
      <div className="conv-cab">
        <div>
          <strong>{acceso.contraparte}</strong>
          <small>{soyPadre ? `Especialista de ${acceso.nino_nombre}` : `Reporte compartido de ${acceso.nino_nombre}`}{!vigente && " · acceso terminado: solo lectura"}</small>
        </div>
        <div className="segmento" role="tablist" style={{ marginLeft: "auto" }}>
          <button role="tab" aria-checked={vista === "mensajes"} className="si" onClick={() => setVista("mensajes")}><Icono nombre="ayuda" tam={15} /> Mensajes</button>
          <button role="tab" aria-checked={vista === "llamadas"} className="si" onClick={() => setVista("llamadas")}>
            <Icono nombre="video" tam={15} /> Llamadas{acceso.citas_por_responder > 0 && <span className="insignia">{acceso.citas_por_responder}</span>}
          </button>
        </div>
      </div>
      {error && <p className="error" role="alert" style={{ margin: "12px 16px 0" }}>{error}</p>}

      {vista === "mensajes" ? (
        <>
          <div className="conv-mensajes" ref={caja} role="log" aria-live="polite">
            {mensajes === null && <Cargando variante="filas" cuantas={3} texto="Cargando la conversación…" />}
            {mensajes?.length === 0 && (
              <div className="gc-bienvenida">
                <span className="gc-avatar grande" style={{ background: "linear-gradient(145deg,#ffbe4d,#ff9a2e)" }}><Icono nombre="especialista" tam={28} /></span>
                <h3>{soyPadre ? "Escríbele al especialista" : "Escríbele a la familia"}</h3>
                <p>{soyPadre ? "Cuéntale cómo va en casa o pregúntale lo que necesites." : "Puedes enviar mensajes y marcar recomendaciones: la familia las verá destacadas."}</p>
              </div>
            )}
            {mensajes?.map((m) => (
              <div key={m.id} className={`gc-fila ${m.mio ? "yo" : "guia"}`}>
                <div className="gc-contenido">
                  <div className={`msg ${m.mio ? "msg-mio" : "msg-guia"} ${m.tipo === "recomendacion" ? "msg-recomendacion" : ""}`}>
                    {m.tipo === "recomendacion" && <div className="msg-origen"><Icono nombre="estrella" tam={12} relleno /> Recomendación</div>}
                    {m.texto.split("\n").map((l, k) => <p key={k}>{l}</p>)}
                  </div>
                  <span className="gc-hora">{fechaHora(m.creado_en)}{m.mio && m.leido ? " · leído" : ""}</span>
                </div>
              </div>
            ))}
          </div>
          {vigente ? (
            <div className="conv-entrada">
              {!soyPadre && (
                <label className="conv-rec">
                  <input type="checkbox" checked={recomendacion} onChange={(e) => setRecomendacion(e.target.checked)} />
                  Enviar como recomendación (la familia la verá destacada)
                </label>
              )}
              <div className="gc-entrada" style={{ padding: 0 }}>
                <textarea rows={1} maxLength={2000} value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={alTeclear}
                  placeholder={recomendacion ? "Escribe la recomendación…" : "Escribe un mensaje…"} aria-label="Mensaje" disabled={ocupado} />
                <button className="boton icono-solo gc-enviar" aria-label="Enviar" disabled={ocupado || !texto.trim()} onClick={() => void enviar()}><Icono nombre="enviar" tam={18} /></button>
              </div>
            </div>
          ) : <p className="gc-pie" style={{ paddingTop: 12 }}>El acceso terminó: puedes leer la conversación, pero ya no escribir.</p>}
        </>
      ) : (
        <div className="conv-llamadas">
          {!acceso.llamadas_permitidas && (
            <div className="conv-aviso">
              <Icono nombre="info" tam={18} />
              <span>{soyPadre
                ? "Para llamadas y videollamadas dentro de NeuroBridge, activa «Llamadas y videollamadas» en Permisos. Mientras tanto se pueden agendar reuniones con un enlace externo (Meet, Zoom…)."
                : "La familia aún no activó las llamadas en NeuroBridge. Puedes proponer una reunión con un enlace externo (Meet, Zoom…)."}</span>
            </div>
          )}
          {vigente && !agendando && <button className="boton" onClick={() => setAgendando(true)}><Icono nombre="calendario" tam={16} /> Agendar llamada</button>}
          {agendando && <Agendar base={base} soyPadre={soyPadre} permitidas={acceso.llamadas_permitidas} onListo={() => { setAgendando(false); void cargar(); }} onCerrar={() => setAgendando(false)} />}

          <div className="seccion-titulo">Próximas</div>
          {proximas.length === 0 ? <p className="suave">No hay llamadas agendadas.</p> : (
            <div className="lista-filas">
              {proximas.map((c) => {
                const inicio = new Date(c.inicio).getTime();
                const ahora = Date.now() >= inicio - 15 * 60_000;
                return (
                  <div key={c.id} className="fila-item">
                    <span className="fi-ico"><Icono nombre={MODO[c.modo].ico} tam={18} /></span>
                    <span className="fi-texto">
                      {MODO[c.modo].t} · {fechaHora(c.inicio)} · {c.duracion_min} min
                      <small>{c.estado === "propuesta" ? (c.mia ? "Esperando que la otra parte confirme" : "Te la propusieron: confírmala o cancélala") : "Confirmada"}{c.nota ? ` · ${c.nota}` : ""}</small>
                    </span>
                    {c.puedo_confirmar && <button className="boton pequeno" onClick={() => void accion(c, "confirmar")}>Confirmar</button>}
                    {c.estado === "confirmada" && (
                      <button className="boton pequeno" disabled={!ahora} title={ahora ? "" : "Disponible 15 minutos antes"} onClick={() => void accion(c, "unirse")}>
                        <Icono nombre={MODO[c.modo].ico} tam={15} /> Unirme
                      </button>
                    )}
                    {vigente && <button className="boton secundario pequeno" onClick={() => void accion(c, "cancelar")}>Cancelar</button>}
                  </div>
                );
              })}
            </div>
          )}
          {anteriores.length > 0 && (
            <details className="esp-pasados">
              <summary>Anteriores ({anteriores.length})</summary>
              <div className="lista-filas">
                {anteriores.map((c) => (
                  <div key={c.id} className="fila-item">
                    <span className="fi-texto">{MODO[c.modo].t} · {fechaHora(c.inicio)}<small>{c.estado === "cancelada" ? "Cancelada" : "Realizada o vencida"}</small></span>
                  </div>
                ))}
              </div>
            </details>
          )}
          <p className="gc-pie" style={{ padding: "14px 0 0" }}>
            Las llamadas de NeuroBridge se abren en Jitsi Meet, en una sala privada que solo existe para esta cita. No se graban y no se envían nombres reales.
          </p>
        </div>
      )}
    </div>
  );
}

function Agendar({ base, soyPadre, permitidas, onListo, onCerrar }: { base: string; soyPadre: boolean; permitidas: boolean; onListo: () => void; onCerrar: () => void }) {
  const manana = new Date(Date.now() + 24 * 3600_000);
  manana.setMinutes(0, 0, 0);
  const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  const [modo, setModo] = useState<Cita["modo"]>(permitidas ? "video" : "externa");
  const [inicio, setInicio] = useState(local(manana));
  const [duracion, setDuracion] = useState(30);
  const [enlace, setEnlace] = useState("");
  const [nota, setNota] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setOcupado(true);
    try {
      await api(`${base}/citas`, {
        cuerpo: { modo, inicio: new Date(inicio).toISOString(), duracion_min: duracion, ...(modo === "externa" ? { enlace } : {}), ...(nota.trim() ? { nota } : {}) },
        zona: soyPadre,
      });
      onListo();
    } catch (err) {
      setError(mensaje(err));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <form className="tarjeta esp-form anim" onSubmit={enviar} style={{ marginTop: 14 }}>
      <div className="fila" style={{ justifyContent: "space-between" }}>
        <h3 style={{ margin: 0 }}>Agendar una llamada</h3>
        <button type="button" className="boton fantasma pequeno icono-solo" aria-label="Cerrar" onClick={onCerrar}><Icono nombre="x" tam={16} /></button>
      </div>
      <label>Tipo</label>
      <div className="esp-opciones conv-modos" role="radiogroup">
        {(["video", "audio", "externa"] as const).map((m) => (
          <button key={m} type="button" role="radio" aria-checked={modo === m} className="esp-opcion" disabled={m !== "externa" && !permitidas} onClick={() => setModo(m)}>
            <span className="marca-radio">{modo === m && <Icono nombre="check" tam={13} grosor={3} />}</span>
            <span><strong><Icono nombre={MODO[m].ico} tam={15} /> {MODO[m].t}</strong>
              <small>{m === "video" ? "Con cámara, en Jitsi" : m === "audio" ? "Solo voz, en Jitsi" : "Pega un enlace de Meet, Zoom u otra"}</small></span>
          </button>
        ))}
      </div>
      <div className="fila" style={{ alignItems: "flex-end" }}>
        <div style={{ flex: "1 1 220px" }}>
          <label htmlFor="c-inicio">Fecha y hora</label>
          <input id="c-inicio" type="datetime-local" required value={inicio} onChange={(e) => setInicio(e.target.value)} />
        </div>
        <div style={{ flex: "0 1 160px" }}>
          <label htmlFor="c-dur">Duración</label>
          <select id="c-dur" value={duracion} onChange={(e) => setDuracion(Number(e.target.value))}>
            {[15, 30, 45, 60].map((d) => <option key={d} value={d}>{d} minutos</option>)}
          </select>
        </div>
      </div>
      {modo === "externa" && (
        <>
          <label htmlFor="c-enlace">Enlace de la reunión</label>
          <input id="c-enlace" type="url" required pattern="https://.*" placeholder="https://meet.google.com/…" value={enlace} onChange={(e) => setEnlace(e.target.value)} />
        </>
      )}
      <label htmlFor="c-nota">Motivo (opcional)</label>
      <input id="c-nota" type="text" maxLength={500} placeholder="Por ejemplo: revisar avances en lectura" value={nota} onChange={(e) => setNota(e.target.value)} />
      {error && <p className="error" role="alert" style={{ marginTop: 12 }}>{error}</p>}
      <div className="modal-acciones">
        <button type="button" className="boton secundario" onClick={onCerrar}>Cancelar</button>
        <button className="boton" disabled={ocupado}>{ocupado ? "Enviando…" : "Proponer cita"}</button>
      </div>
    </form>
  );
}
