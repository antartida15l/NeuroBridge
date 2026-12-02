import { useCallback, useEffect, useState, type FormEvent } from "react";
import Conversacion, { type AccesoChat } from "../comunicacion/Conversacion";
import { api } from "../api/cliente";
import type { Acceso, EventoAuditoria, Nino } from "../api/tipos";
import { Icono, type NombreIcono } from "../marca/Iconos";
import { fechaCorta, fechaHora } from "../reportes/etiquetas";
import { COLORES_NINO } from "./Resumen";
import { confirmar } from "../marca/Confirmar";

const ACCION: Record<EventoAuditoria["accion"], { texto: string; ico: NombreIcono; clase: string }> = {
  otorgado: { texto: "Acceso otorgado", ico: "check", clase: "concentracion" },
  revocado: { texto: "Acceso quitado", ico: "x", clase: "malestar" },
  consultado: { texto: "Consultó el reporte", ico: "ojo", clase: "atencion_baja" },
  monitoreo_activado: { texto: "Activaste el monitoreo en vivo", ico: "vivo", clase: "concentracion" },
  monitoreo_desactivado: { texto: "Apagaste el monitoreo en vivo", ico: "candado", clase: "malestar" },
  vivo_visto: { texto: "Miró la sesión en vivo", ico: "video", clase: "atencion_baja" },
  ayuda_enviada: { texto: "Envió una ayuda durante la sesión", ico: "chispa", clase: "concentracion" },
};
const DURACIONES = [15, 30, 60, 90];
const diasRestantes = (iso: string) => Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));

/** El padre decide con quién comparte el reporte, qué se ve y por cuánto tiempo. Todo queda registrado. */
export default function Especialistas() {
  const [ninos, setNinos] = useState<Nino[] | null>(null);
  const [ninoId, setNinoId] = useState("");
  const [accesos, setAccesos] = useState<Acceso[]>([]);
  const [eventos, setEventos] = useState<EventoAuditoria[]>([]);
  const [email, setEmail] = useState("");
  const [alcance, setAlcance] = useState<"resumen" | "completo">("resumen");
  const [dias, setDias] = useState(30);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [formulario, setFormulario] = useState(false);
  const [acepta, setAcepta] = useState(false);
  const [vivo, setVivo] = useState(false);
  const [chats, setChats] = useState<AccesoChat[]>([]);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [recomendaciones, setRecomendaciones] = useState<{ id: number; texto: string; creado_en: string; especialista_email: string }[]>([]);

  useEffect(() => {
    api<Nino[]>("/ninos").then((n) => {
      setNinos(n);
      if (n[0]) setNinoId(n[0].id);
    }, (e) => setError(e.message));
  }, []);

  const cargar = useCallback(async () => {
    if (!ninoId) return;
    try {
      const [a, e, c, r] = await Promise.all([
        api<Acceso[]>(`/accesos?nino_id=${ninoId}`),
        api<EventoAuditoria[]>(`/accesos/auditoria?nino_id=${ninoId}`),
        api<AccesoChat[]>(`/comunicacion/accesos?nino_id=${ninoId}`, { zona: true }).catch(() => [] as AccesoChat[]),
        api<{ id: number; texto: string; creado_en: string; especialista_email: string }[]>(`/comunicacion/recomendaciones?nino_id=${ninoId}`).catch(() => []),
      ]);
      setAccesos(a);
      setEventos(e);
      setChats(c);
      setRecomendaciones(r);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    }
  }, [ninoId]);
  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function otorgar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setAviso(null);
    setOcupado(true);
    try {
      await api("/accesos", { zona: true, cuerpo: { nino_id: ninoId, email, alcance, dias, acepta_compartir: true, monitoreo_vivo: vivo } });
      setAviso(`Listo: ${email} puede ver el ${alcance === "completo" ? "reporte completo" : "resumen"} durante ${dias} días.`);
      setEmail("");
      setAcepta(false);
      setVivo(false);
      setFormulario(false);
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo dar el acceso");
    } finally {
      setOcupado(false);
    }
  }

  async function cambiarMonitoreo(a: Acceso) {
    const activar = !a.monitoreo_vivo;
    if (activar && !(await confirmar({ titulo: "¿Activar el monitoreo en vivo?", texto: `${a.especialista_email} podrá ver cómo va mientras juega y, si tienes activada la cámara en vivo, verla y mandarle ayudas. Cada vez queda registrado y puedes apagarlo cuando quieras.`, aceptar: "Activar" }))) return;
    setError(null);
    try {
      await api(`/accesos/${a.id}/monitoreo`, { metodo: "PATCH", zona: true, cuerpo: { activo: activar } });
      setAviso(activar ? `Listo: ${a.especialista_email} puede acompañar las sesiones en vivo.` : `Se apagó el monitoreo en vivo de ${a.especialista_email}.`);
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cambiar el monitoreo");
    }
  }

  async function revocar(a: Acceso) {
    if (!(await confirmar({ titulo: "¿Quitar el acceso?", texto: `${a.especialista_email} dejará de ver el reporte de inmediato.`, aceptar: "Quitar acceso", peligro: true }))) return;
    setError(null);
    try {
      await api(`/accesos/${a.id}`, { metodo: "DELETE", zona: true });
      setAviso(`Se quitó el acceso de ${a.especialista_email}.`);
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo quitar el acceso");
    }
  }

  const vigentes = accesos.filter((a) => a.estado === "vigente");
  const pasados = accesos.filter((a) => a.estado !== "vigente");

  return (
    <section>
      <div className="resumen-saludo">
        <div className="pagina-cab" style={{ margin: 0 }}>
          <h2>Especialistas</h2>
          <p>Comparte el reporte con quien acompaña a tu hijo o hija (psicopedagogo, terapeuta, docente). Tú decides qué ve y hasta cuándo.</p>
        </div>
        {ninos && ninos.length > 0 && !formulario && (
          <button className="boton" onClick={() => { setFormulario(true); setAviso(null); }}><Icono nombre="mas" tam={16} /> Dar acceso</button>
        )}
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {aviso && <p className="exito" role="status">{aviso}</p>}
      {ninos?.length === 0 && <p className="suave">Primero crea un perfil.</p>}

      {ninos && ninos.length > 1 && (
        <div className="esp-hijos" role="tablist" aria-label="Perfil">
          {ninos.map((n, i) => (
            <button key={n.id} role="tab" aria-selected={n.id === ninoId} onClick={() => setNinoId(n.id)}>
              <span className="avatar-g" style={{ background: COLORES_NINO[i % COLORES_NINO.length], width: 30, height: 30, fontSize: "0.85rem", borderRadius: 10 }}>{n.nombre.slice(0, 1).toUpperCase()}</span>
              {n.nombre}
            </button>
          ))}
        </div>
      )}

      {formulario && (
        <form className="tarjeta esp-form anim" onSubmit={otorgar}>
          <div className="fila" style={{ justifyContent: "space-between" }}>
            <h3 style={{ margin: 0 }}>Dar acceso a {ninos?.find((n) => n.id === ninoId)?.nombre}</h3>
            <button type="button" className="boton fantasma pequeno icono-solo" aria-label="Cerrar" onClick={() => setFormulario(false)}><Icono nombre="x" tam={16} /></button>
          </div>
          <label htmlFor="e-email">Correo del especialista</label>
          <input id="e-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nombre@ejemplo.com" />
          <small className="suave">Debe tener una cuenta de especialista en NeuroBridge (la crea la administración).</small>

          <label>Qué puede ver</label>
          <div className="esp-opciones" role="radiogroup">
            {([
              ["resumen", "Resumen", "Sesiones, notas y nivel por habilidad."],
              ["completo", "Completo", "Además, la atención estimada y las recomendaciones."],
            ] as const).map(([v, t, d]) => (
              <button key={v} type="button" role="radio" aria-checked={alcance === v} className="esp-opcion" onClick={() => setAlcance(v)}>
                <span className="marca-radio">{alcance === v && <Icono nombre="check" tam={13} grosor={3} />}</span>
                <span><strong>{t}</strong><small>{d}</small></span>
              </button>
            ))}
          </div>
          <p className="suave" style={{ fontSize: "0.85rem", marginTop: 8 }}>En ningún caso ve las respuestas una por una ni la condición declarada.</p>

          <label>Durante cuánto tiempo</label>
          <div className="segmento" role="radiogroup" style={{ marginLeft: 0 }}>
            {DURACIONES.map((d) => (
              <button key={d} type="button" role="radio" aria-checked={dias === d} className="si" onClick={() => setDias(d)}>{d} días</button>
            ))}
          </div>
          <p className="suave" style={{ fontSize: "0.85rem", marginTop: 8 }}>Vence el {fechaCorta(new Date(Date.now() + dias * 86_400_000).toISOString())}. Puedes quitarlo antes cuando quieras.</p>

          <label className="fila" style={{ marginTop: 16, alignItems: "flex-start" }}>
            <input type="checkbox" checked={vivo} onChange={(e) => setVivo(e.target.checked)} data-testid="acceso-vivo" />
            <span><strong>Permitir monitoreo en vivo.</strong> Podrá ver cómo va mientras juega (atención, expresión y avisos) y, si activaste la cámara en vivo, verla y mandarle ayudas. Lo puedes apagar cuando quieras.</span>
          </label>
          <label className="fila" style={{ marginTop: 12 }}>
            <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} required />
            <span>Acepto compartir este reporte con el especialista por el tiempo elegido. Queda registrado.</span>
          </label>
          <div className="modal-acciones">
            <button type="button" className="boton secundario" onClick={() => setFormulario(false)}>Cancelar</button>
            <button className="boton" type="submit" disabled={ocupado || !acepta}>{ocupado ? "Guardando…" : "Dar acceso"}</button>
          </div>
        </form>
      )}

      {ninos && ninos.length > 0 && (
        <>
          <div className="seccion-titulo">Con acceso ahora</div>
          {vigentes.length === 0 ? (
            <div className="esp-vacio"><Icono nombre="candado" tam={24} /><p>Nadie puede ver este reporte.</p></div>
          ) : (
            <div className="lista-filas" data-testid="tabla-accesos">
              {vigentes.map((a) => {
                const quedan = diasRestantes(a.expira_en);
                return (
                  <div key={a.id} className="fila-item">
                    <span className="fi-ico"><Icono nombre="especialista" tam={18} /></span>
                    <span className="fi-texto">
                      {a.especialista_email}
                      <small>{a.alcance === "completo" ? "Completo" : "Resumen"}{a.monitoreo_vivo ? " · monitoreo en vivo" : ""} · vence el {fechaCorta(a.expira_en)} ({quedan === 0 ? "hoy" : `${quedan} días`})</small>
                    </span>
                    {(() => {
                      const ch = chats.find((x) => x.acceso_id === a.id);
                      const pend = (ch?.sin_leer ?? 0) + (ch?.citas_por_responder ?? 0);
                      return (
                        <button className="boton pequeno" onClick={() => setAbierto(abierto === a.id ? null : a.id)} aria-expanded={abierto === a.id}>
                          <Icono nombre="ayuda" tam={15} /> {abierto === a.id ? "Cerrar" : "Conversar"}{pend > 0 && <span className="insignia">{pend}</span>}
                        </button>
                      );
                    })()}
                    <button className={`boton pequeno ${a.monitoreo_vivo ? "" : "secundario"}`} onClick={() => void cambiarMonitoreo(a)} aria-pressed={!!a.monitoreo_vivo} data-testid="toggle-vivo"
                      title={a.monitoreo_vivo ? "Apagar el monitoreo en vivo" : "Permitir que acompañe las sesiones en vivo"}>
                      <Icono nombre={a.monitoreo_vivo ? "vivo" : "candado"} tam={15} /> {a.monitoreo_vivo ? "En vivo: sí" : "En vivo: no"}
                    </button>
                    <button className="boton secundario peligro pequeno" onClick={() => revocar(a)}>Quitar</button>
                  </div>
                );
              })}
            </div>
          )}

          {abierto && chats.find((x) => x.acceso_id === abierto) && (
            <div style={{ marginTop: 14 }}><Conversacion acceso={chats.find((x) => x.acceso_id === abierto)!} rol="padre" /></div>
          )}

          {recomendaciones.length > 0 && (
            <>
              <div className="seccion-titulo">Recomendaciones de los especialistas</div>
              <div className="lista-filas">
                {recomendaciones.map((r) => (
                  <div key={r.id} className="fila-item">
                    <span className="fi-ico" style={{ background: "var(--sol-suave)", color: "var(--sol-oscuro)" }}><Icono nombre="estrella" tam={17} relleno /></span>
                    <span className="fi-texto">{r.texto}<small>{r.especialista_email} · {fechaHora(r.creado_en)}</small></span>
                  </div>
                ))}
              </div>
            </>
          )}

          {pasados.length > 0 && (
            <details className="esp-pasados">
              <summary>Accesos anteriores ({pasados.length})</summary>
              <div className="lista-filas">
                {pasados.map((a) => (
                  <div key={a.id} className="fila-item">
                    <span className="fi-texto">{a.especialista_email}<small>{a.alcance === "completo" ? "Completo" : "Resumen"} · hasta {fechaCorta(a.expira_en)}</small></span>
                    <span className="etiqueta">{a.estado === "expirado" ? "Vencido" : "Quitado"}</span>
                  </div>
                ))}
              </div>
            </details>
          )}

          <div className="seccion-titulo">Registro de actividad</div>
          {eventos.length === 0 ? (
            <p className="suave">Aún no hay actividad.</p>
          ) : (
            <ul className="lista-alertas" data-testid="auditoria">
              {eventos.map((e) => {
                const a = ACCION[e.accion] ?? { texto: e.accion, ico: "info" as NombreIcono, clase: "" };
                return (
                  <li key={e.id}>
                    <span className={`alerta-ico ${a.clase}`}><Icono nombre={a.ico} tam={15} /></span>
                    <div style={{ flex: 1 }}>
                      <div><strong style={{ fontWeight: 600 }}>{a.texto}</strong> · {e.especialista_email}</div>
                      <small className="suave">{fechaHora(e.fecha)}</small>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
