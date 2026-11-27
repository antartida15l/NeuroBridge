import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/cliente";
import { Icono, type NombreIcono } from "../marca/Iconos";
import { fechaHora, nombreHabilidad } from "../reportes/etiquetas";
import { pitido } from "./aviso";
import { expresion, porcentaje } from "./etiquetas";
import Linea from "./Linea";
import VisorRemoto from "./VisorRemoto";
import { cargarPreferencias } from "../avisos/preferencias";
import Cargando from "../marca/Cargando";

export interface Vivo {
  nino_id: string;
  nombre: string;
  jugando: boolean;
  habilidad: string | null;
  hace_s: number | null;
  estado: { atencion: number | null; emocion: string | null; rostro: boolean | null; camara?: boolean; puntos: number; hechos: number | null; total: number | null } | null;
  sin_leer: number;
}
export interface Alerta {
  id: number;
  nino_id: string;
  nombre: string;
  motivo: string;
  accion: string;
  texto: string;
  creado_en: string;
  leida: boolean;
}

const ICONO: Record<string, NombreIcono> = { atencion_baja: "ojo", ausente: "usuario", malestar: "corazon", concentracion: "estrella" };
const CADA_MS = 4000;
const PUNTOS_HISTORIA = 45; // 45 lecturas × 4 s = 3 minutos
const MOTIVOS: Record<string, string> = { atencion_baja: "Distracción", ausente: "Se alejó", malestar: "Malestar", concentracion: "Concentración" };

interface VistaCamara { id: string; nino_nombre: string; creado_en: string; conectado: boolean; duracion_s: number | null }

function leerPref(clave: string): boolean {
  try {
    return localStorage.getItem(clave) === "1";
  } catch {
    return false;
  }
}
function guardarPref(clave: string, v: boolean) {
  try {
    localStorage.setItem(clave, v ? "1" : "0");
  } catch {
    /* sin almacenamiento: solo dura esta visita */
  }
}
const hayNotificaciones = () => typeof window !== "undefined" && "Notification" in window;

/** Cómo van los niños ahora mismo y los avisos recientes. Solo etiquetas y números: nunca imágenes. */
export default function EnVivo() {
  const [vivos, setVivos] = useState<Vivo[] | null>(null);
  const [alertas, setAlertas] = useState<Alerta[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sonidoActivo, setSonidoActivo] = useState(() => leerPref("nb-envivo-sonido"));
  const [notificar, setNotificar] = useState(() => leerPref("nb-envivo-notificar") && hayNotificaciones() && Notification.permission === "granted");
  const [viendo, setViendo] = useState<Vivo | null>(null);
  const [vistas, setVistas] = useState<VistaCamara[]>([]);
  const historia = useRef<Record<string, (number | null)[]>>({});
  const quiereRef = useRef<string[]>(["atencion_baja", "ausente", "malestar", "concentracion"]);
  useEffect(() => {
    void cargarPreferencias().then((p) => {
      quiereRef.current = p.avisar_padre;
    });
  }, []);
  const notificarRef = useRef(notificar);
  notificarRef.current = notificar;
  const [nueva, setNueva] = useState<Alerta | null>(null);
  const mayorId = useRef<number | null>(null);
  const sonidoRef = useRef(sonidoActivo);
  sonidoRef.current = sonidoActivo;

  const cargar = useCallback(async () => {
    try {
      const [v, a] = await Promise.all([api<Vivo[]>("/supervision/vivo", { zona: true }), api<Alerta[]>("/supervision/alertas?limite=30", { zona: true })]);
      for (const x of v) {
        const h = historia.current[x.nino_id] ?? [];
        historia.current[x.nino_id] = x.jugando && x.estado ? [...h, x.estado.rostro === false ? null : x.estado.atencion].slice(-PUNTOS_HISTORIA) : [];
      }
      setVivos(v);
      setAlertas(a);
      setError(null);
      const maximo = a.reduce((m, x) => Math.max(m, x.id), 0);
      if (mayorId.current !== null) {
        // Solo suenan o notifican los tipos de aviso que la familia eligió en «Avisos»
        const frescas = a.filter((x) => x.id > (mayorId.current ?? 0) && !x.leida && quiereRef.current.includes(x.motivo));
        if (frescas.length > 0) {
          setNueva(frescas[0]);
          if (sonidoRef.current) pitido();
          // Si la pestaña está en segundo plano, aviso del sistema (solo el texto, nunca imágenes)
          if (notificarRef.current && document.visibilityState !== "visible") {
            for (const f of frescas.slice(0, 3)) {
              try {
                new Notification(`NeuroBridge · ${f.nombre}`, { body: f.texto, tag: `nb-alerta-${f.id}`, icon: "/favicon.svg" });
              } catch {
                /* el navegador no lo permite */
              }
            }
          }
          window.setTimeout(() => setNueva(null), 8000);
        }
      }
      mayorId.current = maximo;
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo actualizar");
    }
  }, []);

  useEffect(() => {
    void cargar();
    const id = window.setInterval(() => {
      // En segundo plano solo sigue preguntando si activaste las notificaciones
      if (document.visibilityState === "visible" || notificarRef.current) void cargar();
    }, CADA_MS);
    return () => window.clearInterval(id);
  }, [cargar]);

  const cargarVistas = useCallback(async () => {
    try {
      setVistas(await api<VistaCamara[]>("/video-vivo/historial?limite=5", { zona: true }));
    } catch {
      /* si el módulo aún no está instalado, simplemente no se muestra */
    }
  }, []);
  useEffect(() => {
    void cargarVistas();
  }, [cargarVistas]);

  async function cambiarNotificar(v: boolean) {
    if (v && hayNotificaciones() && Notification.permission !== "granted") {
      const r = await Notification.requestPermission();
      if (r !== "granted") {
        setError("El navegador bloqueó las notificaciones. Actívalas en el candado de la barra de direcciones.");
        return;
      }
    }
    setNotificar(v);
    guardarPref("nb-envivo-notificar", v);
  }

  async function marcarLeidas() {
    await api("/supervision/alertas/leer", { cuerpo: {}, zona: true });
    await cargar();
  }

  const sinLeer = alertas.filter((a) => !a.leida).length;
  const hoy = new Date().toDateString();
  const deHoy = alertas.filter((a) => new Date(a.creado_en).toDateString() === hoy);
  const conteo = Object.entries(MOTIVOS)
    .map(([m, nombre]) => [m, nombre, deHoy.filter((a) => a.motivo === m).length] as const)
    .filter(([, , n]) => n > 0);
  return (
    <section>
      <div className="pagina-cab">
        <h2>En vivo</h2>
        <p>Se actualiza solo. El avance se ve siempre; la atención, la expresión y los avisos solo existen si la cámara está activada en Permisos.</p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {nueva && (
        <div className="tarjeta aviso-nuevo" role="status" data-testid="alerta-nueva">
          <strong>Nuevo aviso · {nueva.nombre}</strong>
          <p style={{ margin: "4px 0 0" }}>{nueva.texto}</p>
        </div>
      )}
      {vivos === null && !error && <Cargando variante="tarjetas" cuantas={2} />}
      {vivos?.length === 0 && <p className="suave">Primero crea un perfil.</p>}
      {vivos?.map((v) => (
        <div key={v.nino_id} className="vivo-tarjeta" data-testid="tarjeta-vivo" data-jugando={v.jugando}>
          <div className="vivo-cab">
            <h3 style={{ margin: 0 }}>{v.nombre}</h3>
            <span className={`estado-punto ${v.jugando ? "vivo" : ""}`} data-testid="estado-vivo">
              {v.jugando ? `Jugando ahora · ${nombreHabilidad(v.habilidad ?? "")}` : "No está jugando"}
            </span>
          </div>
          {v.jugando && v.estado && v.estado.camara === false && (
            <p className="suave" style={{ margin: "10px 0 0", fontSize: "0.9rem" }} data-testid="sin-camara">
              Sesión sin cámara: solo se ve el avance. Para recibir avisos, activa la cámara en Permisos y empieza una sesión nueva.
            </p>
          )}
          {v.jugando && v.estado && (
            <div className="vivo-datos">
              <div className="vivo-dato"><small>Ejercicios</small><strong>{v.estado.hechos !== null && v.estado.total ? `${v.estado.hechos} de ${v.estado.total}` : "—"}</strong></div>
              <div className="vivo-dato">
                <small>Atención</small>
                <strong>{v.estado.atencion === null ? (v.estado.camara === false ? "Sin cámara" : "Sin lecturas") : porcentaje(v.estado.atencion)}</strong>
              </div>
              <div className="vivo-dato"><small>Expresión</small><strong>{v.estado.rostro === false ? "No se ve el rostro" : expresion(v.estado.emocion)}</strong></div>
              <div className="vivo-dato"><small>Estrellas</small><strong>{v.estado.puntos}</strong></div>
              <div className="vivo-dato"><small>Última señal</small><strong>hace {v.hace_s ?? 0} s</strong></div>
            </div>
          )}
          {v.jugando && v.estado && v.estado.camara !== false && (
            <div className="vivo-extra">
              <div style={{ flex: 1, minWidth: 0 }}>
                <small className="suave">Atención · últimos 3 minutos</small>
                <Linea valores={historia.current[v.nino_id] ?? []} alto={36} etiqueta={`Atención de ${v.nombre} en los últimos minutos`} />
              </div>
              <button className="boton pequeno" onClick={() => setViendo(v)} data-testid="ver-camara">
                <Icono nombre="video" tam={16} /> Ver cámara en vivo
              </button>
            </div>
          )}
        </div>
      ))}

      <div className="fila" style={{ justifyContent: "space-between", margin: "28px 0 12px" }}>
        <div className="seccion-titulo" style={{ margin: 0 }}>Avisos recientes {sinLeer > 0 && <span className="insignia" data-testid="sin-leer">{sinLeer}</span>}</div>
        <div className="fila" style={{ margin: 0, gap: 16 }}>
          <label className="fila" style={{ margin: 0 }}>
            <input type="checkbox" checked={sonidoActivo} onChange={(e) => { setSonidoActivo(e.target.checked); guardarPref("nb-envivo-sonido", e.target.checked); }} />
            <span>Sonido</span>
          </label>
          {hayNotificaciones() && (
            <label className="fila" style={{ margin: 0 }} title="Te avisa aunque estés en otra pestaña (deja esta página abierta)">
              <input type="checkbox" checked={notificar} onChange={(e) => void cambiarNotificar(e.target.checked)} data-testid="notificar" />
              <span>Notificaciones</span>
            </label>
          )}
        </div>
      </div>
      {conteo.length > 0 && (
        <div className="fila" style={{ gap: 8, margin: "0 0 12px", flexWrap: "wrap" }} data-testid="resumen-hoy">
          <small className="suave">Hoy:</small>
          {conteo.map(([m, nombre, n]) => (
            <span key={m} className={`etiqueta ${m === "concentracion" ? "ok" : "info"}`}>{nombre} · {n}</span>
          ))}
        </div>
      )}
      {alertas.length === 0 ? (
        <p className="suave">Todavía no hay avisos. Aparecerán aquí cuando el sistema acompañe a tu hijo o hija.</p>
      ) : (
        <>
          <ul className="lista-alertas" data-testid="lista-alertas">
            {alertas.map((a) => (
              <li key={a.id} className={a.leida ? "" : "no-leida"}>
                <span className={`alerta-ico ${a.motivo}`}><Icono nombre={ICONO[a.motivo] ?? "info"} tam={16} /></span>
                <div style={{ flex: 1 }}>
                  <div>{a.texto}</div>
                  <small className="suave">{fechaHora(a.creado_en)}</small>
                </div>
                {!a.leida && <span className="etiqueta info">Nuevo</span>}
              </li>
            ))}
          </ul>
          {sinLeer > 0 && <p style={{ marginTop: 12 }}><button className="boton secundario pequeno" onClick={marcarLeidas}>Marcar todos como leídos</button></p>}
        </>
      )}

      {vistas.length > 0 && (
        <>
          <div className="seccion-titulo" style={{ margin: "28px 0 8px" }}>Registro de cámara en vivo</div>
          <p className="suave" style={{ margin: "0 0 8px", fontSize: "0.88rem" }}>Cada vez que alguien con tu PIN miró la cámara. No se guardan imágenes.</p>
          <div className="lista-filas" data-testid="registro-camara">
            {vistas.map((x) => (
              <div key={x.id} className="fila-item">
                <Icono nombre="video" tam={16} />
                <span style={{ flex: 1 }}>{x.nino_nombre}</span>
                <small className="suave">{fechaHora(x.creado_en)}</small>
                <span className={`etiqueta ${x.conectado ? "info" : ""}`}>{x.conectado ? `${Math.max(1, Math.round((x.duracion_s ?? 0) / 60))} min` : "No conectó"}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {viendo && (
        <VisorRemoto
          ninoId={viendo.nino_id}
          nombre={viendo.nombre}
          onCerrar={() => {
            setViendo(null);
            window.setTimeout(() => void cargarVistas(), 800);
          }}
        />
      )}
    </section>
  );
}
