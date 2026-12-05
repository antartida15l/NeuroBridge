import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Icono } from "../marca/Iconos";
import { posterMundo, videoMundo } from "./CineMundos";
import DecoMundo from "./DecoMundo";
import Mascota, { type EstadoMascota } from "./Mascota";
import { leerAjustes } from "../audio/ajustes";
import { GUIA_VIDEO, MUNDO_INFO, type MundoId } from "./mundosDatos";
import "./aprendizaje.css";

/**
 * Antes de cada práctica: el video del mundo a pantalla completa (renderizado con Remotion, en
 * public/videos/mundos). El video no tiene sonido; lo acompaña la mascota del niño, que salta y habla
 * con la voz de la app: primero lo saluda por su nombre y, cuando el video llega a «Tu misión», la voz
 * lee la misión tal como aparece en pantalla. Se salta con «¡A jugar!» o Escape. Si el video no carga, avisa con `onFallo`.
 */

export function pedirPantallaCompleta(): void {
  const el = document.documentElement;
  if (!document.fullscreenElement && el.requestFullscreen) void el.requestFullscreen().catch(() => undefined);
}
export function salirPantallaCompleta(): void {
  if (document.fullscreenElement && document.exitFullscreen) void document.exitFullscreen().catch(() => undefined);
}

export default function VideoMundo({ mundo, animal, etapa = 0, nombreNino, onFin, onFallo }: {
  mundo: MundoId;
  animal?: string | null;
  etapa?: number;
  nombreNino: string;
  onFin: () => void;
  onFallo: () => void;
}) {
  const info = MUNDO_INFO[mundo];
  const video = useRef<HTMLVideoElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const fin = useRef(onFin);
  fin.current = onFin;
  const [avance, setAvance] = useState(0);
  const [globo, setGlobo] = useState(`¡Mira, ${nombreNino}! ¡Vamos al mundo ${info.nombre}!`);
  const [estado, setEstado] = useState<EstadoMascota>("celebra");
  const misionDicha = useRef(false);
  // El video trae su propia narración y música. Si el navegador no deja sonar solo, se pide un toque.
  const [sinSonido, setSinSonido] = useState(false);

  useEffect(() => {
    pedirPantallaCompleta();
    boton.current?.focus();
    const v = video.current;
    const a = leerAjustes();
    if (v) {
      v.volume = Math.max(0, Math.min(1, a.volumenVoz));
      v.muted = a.silencio;
      v.play()?.catch(() => {
        // Sin un toque previo, los navegadores no reproducen con sonido: se sigue en silencio
        v.muted = true;
        setSinSonido(!a.silencio);
        void v.play()?.catch(() => undefined);
      });
    }
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") fin.current(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const conSonido = () => {
    const v = video.current;
    if (!v) return;
    v.muted = false;
    setSinSonido(false);
    void v.play()?.catch(() => undefined);
  };

  const alAvanzar = () => {
    const v = video.current;
    if (!v || !v.duration) return;
    setAvance(v.currentTime / v.duration);
    if (!misionDicha.current && v.currentTime >= v.duration * 0.62) {
      misionDicha.current = true;
      // El video ya narra la misión; la mascota del niño solo lo anima a ayudar
      setGlobo(`¡Ayudemos a ${GUIA_VIDEO[mundo].nombre}, ${nombreNino}!`);
      setEstado("feliz");
    }
    if (v.duration - v.currentTime < 1.6) setEstado("celebra");
  };

  return (
    <div className="vm" style={{ "--mundo": info.color } as CSSProperties} role="dialog" aria-modal="true"
      aria-label={`Presentación del mundo ${info.nombre}`} data-testid="video-mundo-previo">
      <video ref={video} className="vm-video" src={videoMundo(mundo)} poster={posterMundo(mundo)} playsInline
        onTimeUpdate={alAvanzar} onEnded={() => fin.current()} onError={onFallo} aria-hidden="true" />
      <DecoMundo mundo={mundo} n={10} modo="flotar" className="vm-deco" />
      <div className="vm-arriba">
        <span className="vm-chip"><Icono nombre="jugar" tam={16} relleno /> Mundo {info.nombre}</span>
        {sinSonido && (
          <button type="button" className="boton claro vm-sonido" onClick={conSonido} data-testid="video-sonido">
            <Icono nombre="audio" tam={20} /> Escuchar
          </button>
        )}
      </div>
      <div className="vm-abajo">
        {animal && (
          <div className="vm-companero">
            <span className="vm-globo" key={globo} aria-live="polite">{globo}</span>
            <Mascota animal={animal} etapa={etapa} estado={estado} tam={132} />
          </div>
        )}
        <div className="vm-controles">
          <div className="vm-barra" role="progressbar" aria-label="Avance del video" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(avance * 100)}>
            <span style={{ width: `${Math.max(2, avance * 100)}%` }} />
          </div>
          <button ref={boton} type="button" className="boton claro vm-jugar" onClick={() => fin.current()} data-testid="video-jugar">
            ¡A jugar! <Icono nombre="adelante" tam={20} />
          </button>
        </div>
      </div>
    </div>
  );
}
