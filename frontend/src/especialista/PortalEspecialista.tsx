import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/cliente";
import type { NinoCompartido, Reporte } from "../api/tipos";
import { useAuth } from "../auth/AuthContext";
import { avatarDe } from "../ninos/avatar";
import { Icono } from "../marca/Iconos";
import Logo from "../marca/Logo";
import { fechaCorta } from "../reportes/etiquetas";
import VistaReporte from "../reportes/VistaReporte";
import Conversacion, { type AccesoChat } from "../comunicacion/Conversacion";
import EmocionesEspecialista from "../emociones/EmocionesEspecialista";
import AprendizajeEspecialista from "./AprendizajeEspecialista";
import MonitoreoEspecialista from "./MonitoreoEspecialista";
import PlanEspecialista from "./PlanEspecialista";
import ModoAula from "./ModoAula";
import Cargando from "../marca/Cargando";
import FondoVivo from "../marca/FondoVivo";

const diasRestantes = (iso: string) => Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));

/** Portal de solo lectura para especialistas: ven únicamente lo que cada familia les compartió, y por cuánto tiempo. */
export default function PortalEspecialista() {
  const { usuario, salir } = useAuth();
  const navegar = useNavigate();
  const [ninos, setNinos] = useState<NinoCompartido[] | null>(null);
  const [ninoId, setNinoId] = useState("");
  const [aula, setAula] = useState(false);
  const [dias, setDias] = useState(30);
  const [reporte, setReporte] = useState<Reporte | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chats, setChats] = useState<AccesoChat[]>([]);
  const [vista, setVista] = useState<"reporte" | "aprendizaje" | "emociones" | "vivo" | "plan" | "conversacion">("reporte");

  useEffect(() => {
    api<NinoCompartido[]>("/especialista/ninos").then(
      (l) => {
        setNinos(l);
        if (l.length === 1) setNinoId(l[0].nino_id);
      },
      (e) => setError(e.message),
    );
    const cargarChats = () => api<AccesoChat[]>("/comunicacion/accesos").then(setChats, () => undefined);
    void cargarChats();
    const id = window.setInterval(() => document.visibilityState === "visible" && void cargarChats(), 10000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!ninoId) return;
    setError(null);
    setReporte(null);
    setCargando(true);
    api<Reporte>(`/especialista/ninos/${ninoId}/reporte?dias=${dias}`)
      .then(setReporte, (e) => setError(e.status === 404 ? "Ya no tienes acceso a este reporte: la familia lo quitó o venció." : e.message))
      .finally(() => setCargando(false));
  }, [ninoId, dias]);

  const elegido = ninos?.find((n) => n.nino_id === ninoId);
  const chat = chats.find((c) => c.nino_id === ninoId && c.estado === "vigente");
  const pendientes = (c?: AccesoChat) => (c ? c.sin_leer + c.citas_por_responder : 0);

  return (
    <div data-testid="portal-especialista">
      <FondoVivo />
      <header className="cab no-imprimir">
        <div className="cab-in">
          <Logo tam={36} />
          <span className="etiqueta pendiente">Especialista</span>
          <div className="cab-espacio" />
          <span className="cab-correo suave">{usuario?.email}</span>
          <button className="boton secundario pequeno cab-zona" aria-label="Salir" onClick={async () => { await salir(); navegar("/entrar"); }}>
            <Icono nombre="salir" tam={16} /> <span className="cab-zona-txt">Salir</span>
          </button>
        </div>
      </header>

      <main className="contenedor">
        <div className="zona">
          <aside className="zona-lado no-imprimir">
            {ninos?.some((n) => n.monitoreo_vivo) && (
              <button className={`boton ${aula ? "" : "secundario"} aula-boton`} aria-pressed={aula} onClick={() => { setAula(true); setNinoId(""); }} data-testid="abrir-aula">
                <Icono nombre="ninos" tam={18} /> Modo aula
              </button>
            )}
            <div className="zona-titulo">Niños compartidos contigo</div>
            {ninos === null && !error && <Cargando variante="filas" cuantas={2} />}
            {ninos?.length === 0 && (
              <div className="esp-vacio" data-testid="sin-ninos">
                <Icono nombre="ninos" tam={26} />
                <p>Todavía ninguna familia te ha compartido un reporte.</p>
                <small>Las familias te dan acceso desde su Zona de padres usando tu correo.</small>
              </div>
            )}
            <div className="esp-lista">
              {ninos?.map((n, i) => {
                const quedan = diasRestantes(n.expira_en);
                return (
                  <button key={n.nino_id} className="esp-nino" aria-pressed={n.nino_id === ninoId} onClick={() => { setAula(false); setNinoId(n.nino_id); setVista("reporte"); }}>
                    <span className="avatar-g" aria-hidden="true" style={{ background: avatarDe(n.nino_id).fondo, width: 40, height: 40 }}><Icono nombre={avatarDe(n.nino_id).ico} tam={20} /></span>
                    <span className="esp-nino-texto">
                      <strong>{n.nombre} {pendientes(chats.find((c) => c.nino_id === n.nino_id && c.estado === "vigente")) > 0 && <span className="insignia">{pendientes(chats.find((c) => c.nino_id === n.nino_id && c.estado === "vigente"))}</span>}</strong>
                      <small>{n.alcance === "completo" ? "Reporte completo" : "Resumen"} · {quedan === 0 ? "vence hoy" : `quedan ${quedan} días`}</small>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="esp-reglas">
              <strong><Icono nombre="permisos" tam={15} /> Tus permisos</strong>
              <ul>
                <li>Ves lo que la familia eligió, por el tiempo que eligió (máximo 90 días).</li>
                <li>Nunca ves respuestas una por una ni la condición declarada.</li>
                <li>Cada consulta queda registrada y la familia la ve.</li>
                <li>Tu plan de trabajo se aplica solo en cada sesión; la familia lo ve y lo puede quitar.</li>
                <li>El monitoreo en vivo solo aparece si la familia lo activa.</li>
              </ul>
            </div>
          </aside>

          <section className="zona-contenido">
            {error && <p className="error" role="alert">{error}</p>}
            {aula && <ModoAula />}
            {!aula && !ninoId && ninos && ninos.length > 0 && (
              <div className="esp-elegir">
                <Icono nombre="reporte" tam={34} />
                <h2>Elige un niño</h2>
                <p className="suave">Toca el nombre de un niño para ver su reporte.</p>
              </div>
            )}
            {elegido && (
              <>
                <div className="resumen-saludo no-imprimir">
                  <div>
                    <h2 style={{ margin: 0 }}>{elegido.nombre}</h2>
                    <p className="suave" style={{ margin: 0 }}>
                      {elegido.alcance === "completo" ? "Reporte completo (incluye atención y recomendaciones)" : "Resumen (sesiones, notas y nivel por habilidad)"} · acceso hasta el {fechaCorta(elegido.expira_en)}
                    </p>
                  </div>
                  <div className="fila esp-herramientas" style={{ gap: 8 }}>
                    <div className="segmento" role="tablist" style={{ marginLeft: 0 }}>
                      <button role="tab" aria-checked={vista === "reporte"} className="si" onClick={() => setVista("reporte")}><Icono nombre="reporte" tam={15} /> Reporte</button>
                      <button role="tab" aria-checked={vista === "aprendizaje"} className="si" onClick={() => setVista("aprendizaje")} data-testid="tab-aprendizaje"><Icono nombre="libro" tam={15} /> Aprendizaje</button>
                      <button role="tab" aria-checked={vista === "emociones"} className="si" onClick={() => setVista("emociones")} data-testid="tab-emociones"><Icono nombre="corazon" tam={15} /> Emociones</button>
                      <button role="tab" aria-checked={vista === "plan"} className="si" onClick={() => setVista("plan")} data-testid="tab-plan"><Icono nombre="calendario" tam={15} /> Plan</button>
                      <button role="tab" aria-checked={vista === "vivo"} className="si" onClick={() => setVista("vivo")} data-testid="tab-vivo"><Icono nombre="vivo" tam={15} /> En vivo</button>
                      <button role="tab" aria-checked={vista === "conversacion"} className="si" onClick={() => setVista("conversacion")} disabled={!chat}>
                        <Icono nombre="ayuda" tam={15} /> Conversación{pendientes(chat) > 0 && <span className="insignia">{pendientes(chat)}</span>}
                      </button>
                    </div>
                    {vista !== "conversacion" && vista !== "vivo" && vista !== "plan" && <div className="segmento" role="tablist" style={{ marginLeft: 0 }}>
                      {[[7, "7 días"], [30, "30 días"], [90, "90 días"]].map(([v, t]) => (
                        <button key={v} role="tab" aria-checked={dias === v} className="si" onClick={() => setDias(Number(v))}>{t}</button>
                      ))}
                    </div>}
                    {(vista === "reporte" || vista === "aprendizaje") && <button className="boton translucido icono-solo esp-imprimir" aria-label="Imprimir o guardar como PDF" title="Imprimir o guardar como PDF" onClick={() => window.print()}><Icono nombre="documento" tam={18} /></button>}
                  </div>
                </div>
                {vista === "plan" ? <PlanEspecialista ninoId={elegido.nino_id} nombre={elegido.nombre} /> : vista === "vivo" ? <MonitoreoEspecialista ninoId={elegido.nino_id} nombre={elegido.nombre} permitido={!!elegido.monitoreo_vivo} /> : vista === "aprendizaje" ? <AprendizajeEspecialista ninoId={elegido.nino_id} dias={dias} /> : vista === "emociones" ? <EmocionesEspecialista ninoId={elegido.nino_id} alcance={elegido.alcance} dias={dias} /> : vista === "conversacion" && chat ? <Conversacion acceso={chat} rol="especialista" /> : (
                  <>
                    {cargando && !reporte && <Cargando variante="tarjetas" cuantas={5} texto="Preparando el reporte…" />}
                    {reporte && <div className={cargando ? "anim cargando-suave" : "anim"} aria-busy={cargando}><VistaReporte r={reporte} ninoId={elegido.nino_id} /></div>}
                  </>
                )}
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
