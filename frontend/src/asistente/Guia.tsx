import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { ApiError, api } from "../api/cliente";
import type { Nino } from "../api/tipos";
import { Icono } from "../marca/Iconos";
import { PREGUNTAS } from "./preguntas";
import TextoGuia from "./TextoGuia";
import { desplazamiento } from "../accesibilidad/movimiento";

interface Estado {
  restantes: number;
  limite: number;
  ia_disponible: boolean;
  ia_activada: boolean;
  imagenes: boolean;
  sugerencias: string[];
}
interface Respuesta {
  respuesta: string;
  origen: "guia" | "datos" | "ia" | "emergencia";
  restantes: number;
  sugerencias: string[];
}
interface Mensaje {
  de: "yo" | "guia";
  texto: string;
  hora: string;
  origen?: Respuesta["origen"];
  foto?: string; // vista previa local (no se guarda)
}
interface Foto { tipo: "image/jpeg"; datos: string; vista: string }

const ORIGEN: Record<Respuesta["origen"], string> = { guia: "Guía escrita", datos: "Con sus datos reales", ia: "Con IA · orientativo", emergencia: "Importante" };
const hora = () => new Date().toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });

/** Reduce la foto en el navegador (máx. 1280 px, JPEG) para que pese poco. Nada se guarda. */
function prepararFoto(archivo: File): Promise<Foto> {
  return new Promise((ok, mal) => {
    const lector = new FileReader();
    lector.onerror = () => mal(new Error("No se pudo leer la imagen"));
    lector.onload = () => {
      const img = new Image();
      img.onerror = () => mal(new Error("Ese archivo no es una imagen"));
      img.onload = () => {
        const escala = Math.min(1, 1280 / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * escala);
        c.height = Math.round(img.height * escala);
        c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
        const url = c.toDataURL("image/jpeg", 0.85);
        ok({ tipo: "image/jpeg", datos: url.split(",")[1], vista: url });
      };
      img.src = String(lector.result);
    };
    lector.readAsDataURL(archivo);
  });
}

/** Mientras la guía responde: los puntitos, «Pensando…» y los segundos, para que la espera se entienda.
 * El contador es solo visual (aria-hidden): dentro del registro de la conversación se anunciaría cada segundo. */
function Esperando({ conIa }: { conIa: boolean }) {
  const [seg, setSeg] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setSeg((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, []);
  const texto = !conIa || seg < 3 ? "Pensando…" : seg < 10 ? "Preparando una respuesta para ti…" : "Está tardando un poco más de lo normal. Ya casi…";
  return (
    <div className="gc-fila guia" data-testid="guia-esperando">
      <span className="gc-avatar chico"><Icono nombre="chispa" tam={14} /></span>
      <div className="gc-contenido">
        <div className="msg msg-guia gc-escribiendo"><i /><i /><i /></div>
        <span className="gc-hora gc-espera">
          <span className="sr-only">La guía está escribiendo.</span>
          <span aria-hidden="true">{texto}{conIa && seg >= 1 ? ` · ${seg} s` : ""}</span>
        </span>
      </div>
    </div>
  );
}

function Chat() {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [ninos, setNinos] = useState<Nino[]>([]);
  const [ninoId, setNinoId] = useState("");
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [sugerencias, setSugerencias] = useState<string[]>([]);
  const [texto, setTexto] = useState("");
  const [foto, setFoto] = useState<Foto | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const caja = useRef<HTMLDivElement>(null);
  const entrada = useRef<HTMLTextAreaElement>(null);
  const archivo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api<Estado>("/asistente/estado", { zona: true }).then(
      (e) => {
        setEstado(e);
        setSugerencias(e.sugerencias);
      },
      (e) => setError(e instanceof Error ? e.message : "No se pudo cargar la guía"),
    );
    api<Nino[]>("/ninos").then((ns) => {
      setNinos(ns);
      if (ns.length === 1) setNinoId(ns[0].id); // con un solo hijo, las respuestas ya usan sus datos
    }, () => undefined);
  }, []);

  useEffect(() => {
    caja.current?.scrollTo?.({ top: caja.current.scrollHeight, behavior: desplazamiento() });
  }, [mensajes, ocupado]);

  async function enviar(pregunta: string) {
    const p = pregunta.trim() || (foto ? "¿Me ayudas con esta imagen?" : "");
    if (p.length < 2 || ocupado) return;
    setError(null);
    setOcupado(true);
    const historial = mensajes.slice(-10).map((m) => ({ rol: m.de, texto: m.texto }));
    const adjunta = foto;
    setTexto("");
    setFoto(null);
    setSugerencias([]);
    if (entrada.current) entrada.current.style.height = "auto";
    setMensajes((m) => [...m, { de: "yo", texto: p, hora: hora(), foto: adjunta?.vista }]);
    try {
      const r = await api<Respuesta>("/asistente/preguntar", {
        cuerpo: {
          pregunta: p.slice(0, 500),
          historial,
          ...(ninoId ? { nino_id: ninoId } : {}),
          ...(adjunta ? { imagen: { tipo: adjunta.tipo, datos: adjunta.datos } } : {}),
        },
        zona: true,
      });
      setMensajes((m) => [...m, { de: "guia", texto: r.respuesta, hora: hora(), origen: r.origen }]);
      setSugerencias(r.sugerencias);
      setEstado((e) => (e ? { ...e, restantes: r.restantes } : e));
    } catch (e) {
      setError(e instanceof ApiError || e instanceof Error ? e.message : "No se pudo responder");
    } finally {
      setOcupado(false);
      entrada.current?.focus();
    }
  }

  async function elegirFoto(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      setFoto(await prepararFoto(f));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo usar la imagen");
    }
  }

  const alTeclear = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void enviar(texto);
    }
  };
  const sinCupo = estado !== null && estado.restantes <= 0;

  return (
    <div className="gc" data-testid="guia-chat">
      <div className="gc-cab">
        <span className="gc-avatar"><Icono nombre="chispa" tam={20} /></span>
        <div className="gc-cab-texto">
          <strong>Guía NeuroBridge</strong>
          <span><i className={`gc-punto ${estado?.ia_activada ? "ia" : ""}`} /> {estado?.ia_activada ? "Con inteligencia artificial" : "Respuestas escritas · sin internet"}</span>
        </div>
        {ninos.length > 0 && (
          <select value={ninoId} onChange={(e) => setNinoId(e.target.value)} aria-label="Preguntar sobre" className="gc-select">
            <option value="">Preguntas generales</option>
            {ninos.map((n) => <option key={n.id} value={n.id}>Sobre {n.nombre}</option>)}
          </select>
        )}
        <button className="boton fantasma pequeno icono-solo" title="Nueva conversación" aria-label="Nueva conversación"
          onClick={() => { setMensajes([]); setSugerencias(estado?.sugerencias ?? []); setError(null); }}>
          <Icono nombre="repetir" tam={17} />
        </button>
      </div>

      <div className="gc-mensajes" ref={caja} role="log" aria-live="polite" aria-label="Conversación con la guía" data-testid="chat">
        {mensajes.length === 0 && (
          <div className="gc-bienvenida">
            <span className="gc-avatar grande"><Icono nombre="chispa" tam={30} /></span>
            <h3>¡Hola! Soy la Guía de NeuroBridge</h3>
            <p>
              Te ayudo a acompañar el aprendizaje de tu hijo o hija y a usar la plataforma.
              {estado?.imagenes ? " También puedes enviarme una foto, por ejemplo de una tarea." : ""} No diagnostico ni reemplazo a un profesional.
            </p>
          </div>
        )}
        {mensajes.map((m, i) => (
          <div key={i} className={`gc-fila ${m.de}`}>
            {m.de === "guia" && <span className="gc-avatar chico"><Icono nombre="chispa" tam={14} /></span>}
            <div className="gc-contenido">
              <div className={`msg ${m.de === "yo" ? "msg-mio" : "msg-guia"} ${m.origen === "emergencia" ? "msg-urgente" : ""}`} data-testid={m.de === "yo" ? "msg-mio" : "msg-guia"}>
                {m.de === "guia" && m.origen && <div className={`msg-origen ${m.origen}`}>{ORIGEN[m.origen]}</div>}
                {m.foto && <img src={m.foto} alt="Imagen enviada" className="gc-foto" />}
                {m.de === "guia" ? <TextoGuia texto={m.texto} /> : m.texto.split("\n").map((l, k) => <p key={k}>{l}</p>)}
              </div>
              <span className="gc-hora">{m.hora}</span>
            </div>
          </div>
        ))}
        {ocupado && <Esperando conIa={!!estado?.ia_activada} />}
      </div>

      {sugerencias.length > 0 && !sinCupo && (
        <div className="gc-chips" data-testid="sugerencias">
          {sugerencias.map((s) => <button key={s} className="chip" onClick={() => void enviar(s)} disabled={ocupado}>{s}</button>)}
        </div>
      )}
      {error && <p className="error" role="alert" style={{ margin: "0 16px 10px" }}>{error}</p>}

      {foto && (
        <div className="gc-adjunto">
          <img src={foto.vista} alt="Imagen a enviar" />
          <span>Imagen lista para enviar. No subas fotos con la cara o el nombre de tu hijo o hija.</span>
          <button className="boton fantasma pequeno icono-solo" aria-label="Quitar imagen" onClick={() => setFoto(null)}><Icono nombre="x" tam={16} /></button>
        </div>
      )}

      <div className="gc-entrada">
        {estado?.imagenes && (
          <>
            <input ref={archivo} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={elegirFoto} />
            <button className="boton secundario icono-solo" title="Enviar una foto" aria-label="Enviar una foto" disabled={ocupado || sinCupo} onClick={() => archivo.current?.click()}>
              <Icono nombre="camara" tam={18} />
            </button>
          </>
        )}
        <label htmlFor="guia-texto" className="solo-lectores">Tu pregunta</label>
        <textarea id="guia-texto" ref={entrada} rows={1} maxLength={500} value={texto} disabled={ocupado || sinCupo}
          placeholder={sinCupo ? "Llegaste al límite de hoy" : "Escribe tu pregunta…"}
          onChange={(e) => { setTexto(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`; }}
          onKeyDown={alTeclear} />
        <button className="boton icono-solo gc-enviar" aria-label="Enviar" disabled={ocupado || sinCupo || (texto.trim().length < 2 && !foto)} onClick={() => void enviar(texto)}>
          <Icono nombre="adelante" tam={18} />
        </button>
      </div>
      {estado && <p className="gc-pie">Te quedan {estado.restantes} de {estado.limite} preguntas hoy · La conversación no se guarda.</p>}
    </div>
  );
}

/** Ayuda para padres: la guía en chat y las preguntas frecuentes («por qué» se hace cada cosa). */
export default function Guia() {
  const [vista, setVista] = useState<"chat" | "faq">("chat");
  return (
    <section data-testid="guia">
      <div className="resumen-saludo">
        <div className="pagina-cab" style={{ margin: 0 }}>
          <h2>Ayuda</h2>
          <p>Pregúntale a la guía o revisa por qué NeuroBridge funciona como funciona.</p>
        </div>
        <div className="segmento" role="tablist" style={{ marginLeft: 0 }}>
          <button role="tab" aria-checked={vista === "chat"} className="si" onClick={() => setVista("chat")}>Guía</button>
          <button role="tab" aria-checked={vista === "faq"} className="si" onClick={() => setVista("faq")}>Preguntas frecuentes</button>
        </div>
      </div>
      {vista === "chat" ? <Chat /> : (
        <div className="faq" data-testid="faq">
          {PREGUNTAS.map((p) => (
            <details key={p.q}>
              <summary>{p.q}</summary>
              <div className="resp">{p.a.map((t, i) => <p key={i}>{t}</p>)}</div>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
