import { useEffect, useRef, useState, type CSSProperties } from "react";
import { leerAjustes } from "../audio/ajustes";
import { Icono } from "../marca/Iconos";
import { CUENTOS } from "./cuentos";
import { MUNDO_INFO, type MundoId } from "./mundosDatos";
import "./aprendizaje.css";

/**
 * «Cine de mundos»: los videos de presentación de cada mundo (renderizados con Remotion en video/,
 * archivos en public/videos/mundos). Cada video trae su propio audio: narración, música y efectos.
 * La cartelera suena sola (con botón para silenciar); las tarjetas se ven sin sonido al pasar el dedo.
 * Solo aparecen los mundos que la familia permite y cuyos videos existen.
 */
const base = import.meta.env.BASE_URL;
// Cambiar al volver a renderizar los videos: así el navegador no usa los guardados (sin audio)
const VERSION = "historia-4";
export const videoMundo = (m: MundoId) => `${base}videos/mundos/${m}.mp4?v=${VERSION}`;
export const posterMundo = (m: MundoId) => `${base}videos/mundos/${m}.jpg?v=${VERSION}`;
const sinMovimiento = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Cartelera: el video del mundo destacado se reproduce solo CON SU AUDIO y pasa al siguiente al terminar.
 * Si el navegador no deja sonar sin un toque, empieza en silencio y muestra «Activar sonido».
 */
function Cartelera({ mundos, onVer, pausada }: { mundos: MundoId[]; onVer: (m: MundoId) => void; pausada: boolean }) {
  const [i, setI] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const a = leerAjustes();
  const [sonido, setSonido] = useState(!a.silencio);
  const [bloqueado, setBloqueado] = useState(false);
  const m = mundos[i % mundos.length];
  const info = MUNDO_INFO[m];
  const quieto = sinMovimiento();
  const siguiente = () => setI((k) => (k + 1) % mundos.length);
  useEffect(() => {
    if (!quieto) return;
    const t = window.setInterval(siguiente, 8000); // sin movimiento: cambia el cartel cada 8 s, sin video
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quieto]);
  // Cada video nuevo (y cada cambio de sonido) intenta sonar; si el navegador lo bloquea, sigue en silencio
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.volume = Math.max(0, Math.min(1, a.volumenVoz));
    v.muted = !sonido;
    if (pausada) { v.pause(); return; }
    v.play()?.then(() => setBloqueado(false)).catch(() => {
      v.muted = true;
      setBloqueado(sonido);
      void v.play()?.catch(() => undefined);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m, sonido, pausada]);
  // El toque del adulto o del niño es lo que permite sonar: se activa aquí mismo, no en un efecto
  const alternar = () => {
    const v = video.current;
    if (bloqueado || !sonido) {
      setSonido(true);
      setBloqueado(false);
      if (v) { v.muted = false; void v.play()?.catch(() => undefined); }
    } else {
      setSonido(false);
      if (v) v.muted = true;
    }
  };
  return (
    <div className="cartelera" style={{ "--mundo": info.color } as CSSProperties} data-testid="cartelera">
      {quieto
        ? <img className="cartelera-video" src={posterMundo(m)} alt="" />
        : <video key={m} ref={video} className="cartelera-video" src={videoMundo(m)} poster={posterMundo(m)} playsInline onEnded={siguiente} aria-hidden="true" data-testid="cartelera-video" />}
      {!quieto && (
        <button type="button" className={`boton claro cartelera-sonido ${bloqueado ? "pide" : ""}`} onClick={alternar} data-testid="cartelera-sonido"
          aria-label={sonido && !bloqueado ? "Silenciar la cartelera" : "Activar el sonido de la cartelera"}>
          <Icono nombre={sonido && !bloqueado ? "audio" : "silencio"} tam={20} /> {bloqueado ? "Activar sonido" : sonido ? "" : "Sin sonido"}
        </button>
      )}
      <div className="cartelera-texto" key={`t-${m}`}>
        <span className="cartelera-etiqueta">Ahora en el cine · {info.nombre}</span>
        <button type="button" className="boton claro cartelera-ver" onClick={() => onVer(m)} data-testid="cartelera-ver">
          <Icono nombre="jugar" tam={18} relleno /> Ver el video
        </button>
      </div>
      <div className="cartelera-puntos" role="tablist" aria-label="Elegir mundo de la cartelera">
        {mundos.map((x, k) => (
          <button key={x} type="button" role="tab" aria-selected={k === i % mundos.length} aria-label={`Mundo ${MUNDO_INFO[x].nombre}`}
            className={k === i % mundos.length ? "aqui" : ""} onClick={() => setI(k)} />
        ))}
      </div>
    </div>
  );
}

/** Tarjeta que reproduce su video (sin sonido) al pasar el dedo o el ratón, o al enfocarla con el teclado. */
function Cartel({ m, i, onVer, onFalta }: { m: MundoId; i: number; onVer: () => void; onFalta: () => void }) {
  const [vivo, setVivo] = useState(false);
  const activar = () => { if (!sinMovimiento()) setVivo(true); };
  return (
    <button type="button" className={`cine-cartel ${vivo ? "vivo" : ""}`} style={{ "--mundo": MUNDO_INFO[m].color, animationDelay: `${i * 60}ms` } as CSSProperties}
      onClick={onVer} onMouseEnter={activar} onMouseLeave={() => setVivo(false)} onFocus={activar} onBlur={() => setVivo(false)}
      data-testid={`cine-${m}`} aria-label={`Ver el video del mundo ${MUNDO_INFO[m].nombre}`}>
      <span className="cine-poster">
        <img src={posterMundo(m)} alt="" loading="lazy" onError={onFalta} />
        {vivo && <video src={videoMundo(m)} autoPlay muted loop playsInline aria-hidden="true" />}
        <span className="cine-play" aria-hidden="true"><Icono nombre="jugar" tam={26} relleno /></span>
      </span>
      <span className="cine-nombre">{MUNDO_INFO[m].nombre}</span>
    </button>
  );
}

/** `decir` ya no se usa: los videos traen su propia narración (se mantiene por compatibilidad). */
export default function CineMundos({ mundos }: { mundos: MundoId[]; decir?: (t: string) => void }) {
  const [viendo, setViendo] = useState<MundoId | null>(null);
  const [faltan, setFaltan] = useState<MundoId[]>([]);
  const disponibles = mundos.filter((m) => !faltan.includes(m));
  if (disponibles.length === 0) return null;
  return (
    <section className="cine" aria-labelledby="cine-t" data-testid="cine-mundos">
      <h2 id="cine-t"><Icono nombre="jugar" tam={22} relleno /> Cine de mundos</h2>
      <p className="cine-sub">Mira cómo es cada mundo antes de jugar.</p>
      <Cartelera mundos={disponibles} onVer={setViendo} pausada={viendo !== null} />
      <div className="cine-fila">
        {disponibles.map((m, i) => (
          <Cartel key={m} m={m} i={i} onVer={() => setViendo(m)} onFalta={() => setFaltan((f) => [...f, m])} />
        ))}
      </div>
      {viendo && <SalaCine mundo={viendo} onCerrar={() => setViendo(null)} />}
    </section>
  );
}

function SalaCine({ mundo, onCerrar }: { mundo: MundoId; onCerrar: () => void }) {
  const cerrar = useRef<HTMLButtonElement>(null);
  const info = MUNDO_INFO[mundo];

  useEffect(() => {
    cerrar.current?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") onCerrar(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [onCerrar]);


  return (
    <div className="modal-fondo cine-sala" role="dialog" aria-modal="true" aria-label={`Video del mundo ${info.nombre}`} data-testid="sala-cine"
      onClick={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="cine-pantalla" style={{ "--mundo": info.color } as CSSProperties}>
        <div className="cine-cab">
          <strong>Mundo {info.nombre}</strong>
          <button ref={cerrar} type="button" className="boton fantasma pequeno icono-solo" onClick={onCerrar} aria-label="Cerrar el video">
            <Icono nombre="x" tam={20} />
          </button>
        </div>
        <video src={videoMundo(mundo)} poster={posterMundo(mundo)} controls playsInline autoPlay={!sinMovimiento()}
          data-testid="video-mundo" aria-label={`Presentación del mundo ${info.nombre}: ${info.frase}`} />
        <p className="cine-desc">{info.frase} · <em>{CUENTOS[mundo].titulo}</em></p>
      </div>
    </div>
  );
}
