import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { ApiError, api } from "../api/cliente";
import { Icono } from "../marca/Iconos";
import { expresion, porcentaje } from "./etiquetas";
import Linea from "./Linea";
import { dormir, esperarIce, webrtcDisponible, type EstadoVideo, type LecturaVivo, type TipoAyuda } from "./webrtc";
import type { NombreIcono } from "../marca/Iconos";
import { useDialogo } from "../accesibilidad/useDialogo";

const MAX_S = 10 * 60;
const FRASES: [string, string][] = [
  ["¡Tú puedes!", "¡Tú puedes!"],
  ["Mira aquí", "Mira la pantalla, por favor."],
  ["Respira", "Respira conmigo. Inhala… y exhala."],
  ["¡Muy bien!", "¡Muy bien, sigue así!"],
  ["Estoy contigo", "Aquí estoy contigo. ¡Vas muy bien!"],
];

// Ayudas además de la voz: actúan en la pantalla del niño
const AYUDAS: { tipo: TipoAyuda; texto: string; icono: NombreIcono; detalle: string }[] = [
  { tipo: "pista", texto: "Darle una pista", icono: "chispa", detalle: "Aparece la siguiente pista del ejercicio" },
  { tipo: "dibujo", texto: "Mostrar el dibujo", icono: "ojo", detalle: "Muestra la escena para ver y tocar" },
  { tipo: "respirar", texto: "Respirar juntos", icono: "respirar", detalle: "Pausa con el juego de calma" },
  { tipo: "pausa", texto: "Pausa corta", icono: "pausa", detalle: "Descanso breve; luego sigue donde iba" },
  { tipo: "estrella", texto: "Mandar una estrella", icono: "estrella", detalle: "Celebración y sonido de estrella" },
];

/** Rutas según quién mira: la familia (con PIN) o un especialista con monitoreo activado por la familia. */
const RUTAS = {
  familia: { base: "/video-vivo", zona: true },
  especialista: { base: "/especialista/monitoreo/video", zona: false },
} as const;

type Fase = "pidiendo" | "esperando" | "conectando" | "conectado" | "error" | "terminado";

/** Lado del ADULTO: ve la cámara del niño en tiempo real, con su atención y expresión, y puede ayudarle. */
export default function VisorRemoto({ ninoId, nombre, onCerrar, quien = "familia" }: {
  ninoId: string; nombre: string; onCerrar: () => void; quien?: keyof typeof RUTAS;
}) {
  const ruta = RUTAS[quien];
  const caja = useDialogo(true, onCerrar);
  const [fase, setFase] = useState<Fase>("pidiendo");
  const [error, setError] = useState<string | null>(null);
  const [lectura, setLectura] = useState<LecturaVivo | null>(null);
  const [historia, setHistoria] = useState<(number | null)[]>([]);
  const [restante, setRestante] = useState(MAX_S);
  const [texto, setTexto] = useState("");
  const [enviado, setEnviado] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const canal = useRef<RTCDataChannel | null>(null);
  const conexion = useRef<RTCPeerConnection | null>(null);

  useEffect(() => {
    if (!webrtcDisponible()) {
      setFase("error");
      setError("Este navegador no permite ver video en vivo. Prueba con Chrome, Edge o Firefox actualizados.");
      return;
    }
    let vivo = true;
    let id: string | null = null;
    let pc: RTCPeerConnection | null = null;
    const fallar = (m: string) => {
      if (!vivo) return;
      setFase("error");
      setError(m);
    };

    (async () => {
      try {
        const r = await api<{ id: string; ice_servers: RTCIceServer[] }>(`${ruta.base}/solicitar`, { cuerpo: { nino_id: ninoId }, zona: ruta.zona });
        id = r.id;
        setFase("esperando");
        let e: EstadoVideo | null = null;
        for (let i = 0; i < 25 && vivo; i++) {
          e = await api<EstadoVideo>(`${ruta.base}/${id}`, { zona: ruta.zona });
          if (e.oferta || e.estado === "terminado") break;
          await dormir(1000);
        }
        if (!vivo) return;
        if (!e?.oferta) return fallar(`El dispositivo de ${nombre} no respondió. Revisa que siga jugando con la cámara activa y que tenga internet.`);
        setFase("conectando");
        pc = new RTCPeerConnection({ iceServers: r.ice_servers });
        conexion.current = pc;
        const esta = pc;
        esta.ontrack = (ev) => {
          if (video.current) video.current.srcObject = ev.streams[0] ?? new MediaStream([ev.track]);
        };
        esta.ondatachannel = (ev) => {
          canal.current = ev.channel;
          ev.channel.onmessage = (m) => {
            try {
              const d = JSON.parse(String(m.data)) as LecturaVivo;
              if (d.t !== "lectura") return;
              setLectura(d);
              setHistoria((h) => [...h.slice(-59), d.rostro ? d.atencion : null]);
            } catch {
              /* se ignora */
            }
          };
        };
        esta.onconnectionstatechange = () => {
          if (esta.connectionState === "connected") vivo && setFase("conectado");
          if (esta.connectionState === "failed") fallar("Se perdió la conexión. Si están en redes distintas, pide al administrador configurar WEBRTC_STUN.");
          if (esta.connectionState === "disconnected") window.setTimeout(() => esta.connectionState === "disconnected" && fallar("Se cortó la conexión (¿terminó la sesión de juego?)."), 4000);
        };
        await esta.setRemoteDescription({ type: "offer", sdp: e.oferta });
        await esta.setLocalDescription(await esta.createAnswer());
        await esperarIce(esta);
        await api(`${ruta.base}/${id}/respuesta`, { cuerpo: { sdp: esta.localDescription?.sdp ?? "" }, zona: ruta.zona });
      } catch (err) {
        if (err instanceof ApiError && (err.status === 409 || err.status === 404)) fallar(err.message);
        else if (err instanceof ApiError && err.status === 403) fallar(quien === "familia" ? "Tu PIN venció. Vuelve a entrar a la zona de padres." : "No tienes permiso para ver esta cámara.");
        else fallar("No se pudo conectar con la cámara.");
      }
    })();

    return () => {
      vivo = false;
      pc?.close();
      canal.current = null;
      if (id) void api(`${ruta.base}/${id}/terminar`, { cuerpo: {}, zona: ruta.zona }).catch(() => undefined);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ninoId, nombre]);

  // Máximo 10 minutos por vista
  useEffect(() => {
    if (fase !== "conectado") return;
    const h = window.setInterval(() => setRestante((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(h);
  }, [fase]);
  useEffect(() => {
    if (restante === 0) {
      conexion.current?.close();
      setFase("terminado");
      setError("Pasaron 10 minutos. Si quieres seguir mirando, ábrela otra vez.");
    }
  }, [restante]);

  function mandar(frase: string) {
    const c = canal.current;
    if (!c || c.readyState !== "open" || !frase.trim()) return;
    c.send(JSON.stringify({ t: "frase", texto: frase.trim().slice(0, 160) }));
    setEnviado(frase.trim());
    window.setTimeout(() => setEnviado(null), 3000);
    registrar("frase");
  }
  function ayudar(a: (typeof AYUDAS)[number]) {
    const c = canal.current;
    if (!c || c.readyState !== "open") return;
    c.send(JSON.stringify({ t: a.tipo }));
    setEnviado(a.texto);
    window.setTimeout(() => setEnviado(null), 3000);
    registrar(a.tipo);
  }
  /** El especialista deja constancia de cada ayuda (la familia la ve en su registro). */
  function registrar(tipo: TipoAyuda | "frase") {
    if (quien === "especialista") void api(`/especialista/monitoreo/ninos/${ninoId}/ayuda`, { cuerpo: { tipo } }).catch(() => undefined);
  }
  function enviarTexto(e: FormEvent) {
    e.preventDefault();
    mandar(texto);
    setTexto("");
  }

  const min = Math.floor(restante / 60);
  const seg = String(restante % 60).padStart(2, "0");
  const atencion = lectura?.rostro ? lectura.atencion : null;
  const baja = atencion !== null && atencion < 0.45;

  // Portal: se dibuja sobre toda la página, no dentro de la sección animada
  return createPortal(
    <div className="modal-fondo" role="dialog" aria-modal="true" aria-label={`Cámara en vivo de ${nombre}`} data-testid="visor-remoto" ref={caja} tabIndex={-1}>
      <div className="modal rv-modal">
        <div className="rv-cab">
          <div>
            <h2 style={{ margin: 0 }}>{nombre}</h2>
            <small className="suave">Cámara en vivo · no se graba</small>
          </div>
          {fase === "conectado" && (
            <span className="rv-envivo" data-testid="rv-envivo"><span className="rv-punto" /> EN VIVO · {min}:{seg}</span>
          )}
          <button className="boton secundario pequeno" onClick={onCerrar} data-testid="rv-cerrar">
            <Icono nombre="x" tam={16} /> Terminar
          </button>
        </div>

        <div className="rv-cuerpo">
          <div className={`rv-video ${baja ? "alerta" : ""}`}>
            <video ref={video} autoPlay playsInline muted />
            {fase !== "conectado" && (
              <div className="rv-capa" data-testid="rv-estado">
                {fase === "pidiendo" && <p>Pidiendo permiso al dispositivo…</p>}
                {fase === "esperando" && <p>Esperando a que el dispositivo de {nombre} responda…</p>}
                {fase === "conectando" && <p>Conectando…</p>}
                {(fase === "error" || fase === "terminado") && <p role="alert">{error}</p>}
              </div>
            )}
            {fase === "conectado" && lectura && !lectura.rostro && <div className="rv-chip aviso">No se ve su rostro</div>}
            {fase === "conectado" && baja && <div className="rv-chip aviso">Parece distraído/a</div>}
          </div>

          <aside className="rv-lado">
            <div className="rv-dato">
              <small>Atención</small>
              <div className="fila" style={{ gap: 8, margin: 0 }}>
                <meter min={0} max={1} low={0.45} high={0.7} optimum={1} value={atencion ?? 0} aria-label="Atención" />
                <strong data-testid="rv-atencion">{atencion === null ? "—" : porcentaje(atencion)}</strong>
              </div>
              <Linea valores={historia} etiqueta="Atención del último minuto" />
              <small className="suave">Último minuto</small>
            </div>
            <div className="rv-datos">
              <div className="rv-dato"><small>Expresión</small><strong data-testid="rv-expresion">{lectura ? (lectura.rostro ? expresion(lectura.emocion) : "—") : "—"}</strong></div>
              <div className="rv-dato"><small>Ejercicio</small><strong>{lectura && lectura.total ? `${Math.min(lectura.hechos + 1, lectura.total)} de ${lectura.total}` : "—"}</strong></div>
              <div className="rv-dato"><small>Estrellas</small><strong>{lectura?.puntos ?? 0}</strong></div>
            </div>

            <h3 style={{ margin: "14px 0 6px" }}>Decirle algo</h3>
            <p className="suave" style={{ margin: "0 0 8px", fontSize: "0.85rem" }}>Se lee en voz alta en su pantalla.</p>
            <div className="botones-audio">
              {FRASES.map(([corto, frase]) => (
                <button key={corto} className="boton secundario pequeno" disabled={fase !== "conectado"} title={frase} onClick={() => mandar(frase)}>
                  <Icono nombre="audio" tam={14} /> {corto}
                </button>
              ))}
            </div>
            <form className="fila" style={{ marginTop: 8, gap: 6 }} onSubmit={enviarTexto}>
              <input aria-label="Frase corta" placeholder="Escribe algo corto…" maxLength={160} value={texto} onChange={(e) => setTexto(e.target.value)} disabled={fase !== "conectado"} style={{ flex: 1, minWidth: 0 }} />
              <button className="boton pequeno icono-solo" aria-label="Enviar frase" disabled={fase !== "conectado" || !texto.trim()}><Icono nombre="enviar" tam={16} /></button>
            </form>
            <h3 style={{ margin: "14px 0 6px" }}>Ayudarle</h3>
            <div className="rv-ayudas">
              {AYUDAS.map((a) => (
                <button key={a.tipo} type="button" className="boton secundario pequeno" disabled={fase !== "conectado"} title={a.detalle} onClick={() => ayudar(a)} data-testid={`rv-ayuda-${a.tipo}`}>
                  <Icono nombre={a.icono} tam={15} /> {a.texto}
                </button>
              ))}
            </div>
            {enviado && <p className="msg ok" role="status" style={{ marginTop: 8 }}>Enviado: «{enviado}»</p>}

            <p className="suave rv-nota">
              <Icono nombre="candado" tam={14} /> El video va directo de su dispositivo al tuyo: no pasa por el servidor ni se guarda. {nombre} ve un aviso de que lo estás acompañando.{quien === "especialista" && " La familia ve en su registro cuándo miraste y qué ayudas enviaste."} La atención y la expresión son estimaciones, no diagnósticos.
            </p>
          </aside>
        </div>
      </div>
    </div>,
    document.body,
  );
}
