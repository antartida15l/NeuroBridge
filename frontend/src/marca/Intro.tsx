import { useEffect, useRef, useState, type ReactNode } from "react";
import Bienvenida from "./Bienvenida";
import { marcarIntro } from "./introEstado";

/**
 * La intro sale SIEMPRE que se abre o se recarga la web (no al moverse entre pantallas,
 * porque este componente se monta una sola vez).
 * Para desactivarla mientras programas, abre la web con ?sinintro.
 */
function debeMostrarse(): boolean {
  try {
    // Con «reducir movimiento» activado en el sistema, la intro (video con movimiento y sonido) no se muestra
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
    return !new URLSearchParams(window.location.search).has("sinintro");
  } catch {
    return true;
  }
}

/** Celular o tableta en vertical → video vertical (9:16). Computadora o tableta acostada → horizontal (16:9). */
const esVertical = () => window.innerHeight > window.innerWidth;

/**
 * Video de presentación al entrar a la web (con sonido).
 * - Elige el formato según la orientación de la pantalla.
 * - Hacer clic NO corta la intro: si el navegador bloqueó el audio inicial, reproduce con sonido.
 * - Se cierra automáticamente al terminar el video (o por respaldo si no avisa).
 * Sirve de las dos formas: <Intro /> o <Intro><App /></Intro>.
 */
export default function Intro({ children }: { children?: ReactNode }) {
  const [visible, setVisible] = useState(() => {
    const mostrar = debeMostrarse();
    marcarIntro(mostrar, false); // antes del primer render de la app: el aviso ya sabe que debe esperar
    return mostrar;
  });
  // Tras el video sale la bienvenida (solo si hubo intro: con ?sinintro o «reducir movimiento» no aparece)
  const [bienvenida, setBienvenida] = useState(visible);
  // La intro termina cuando se cierran el video y la bienvenida
  useEffect(() => { marcarIntro(visible || bienvenida); }, [visible, bienvenida]);
  const [saliendo, setSaliendo] = useState(false);
  const [necesitaToque, setNecesitaToque] = useState(false);
  const [vertical] = useState(esVertical);

  const video = useRef<HTMLVideoElement>(null);
  const cerrando = useRef(false);
  const temporizadorCierre = useRef<number | undefined>(undefined);
  const temporizadorSeguridad = useRef<number | undefined>(undefined);

  const cerrar = () => {
    if (cerrando.current) return;
    cerrando.current = true;
    window.clearTimeout(temporizadorSeguridad.current);
    setSaliendo(true);
    temporizadorCierre.current = window.setTimeout(() => {
      setVisible(false);
    }, 500);
  };

  const reproducirConSonido = async () => {
    const v = video.current;
    if (!v || cerrando.current) return;
    v.muted = false;
    v.volume = 1;
    try {
      await v.play();
      setNecesitaToque(false);
    } catch {
      // Si el navegador aún exige interacción del usuario para reproducir con audio, esperamos el clic.
      setNecesitaToque(true);
    }
  };

  useEffect(() => {
    if (!visible) return;

    void reproducirConSonido();

    // Respaldo por si el navegador/archivo no dispara onEnded.
    temporizadorSeguridad.current = window.setTimeout(() => {
      const v = video.current;
      // Si el video tiene duración conocida y aún le falta tiempo, reprogramamos un margen.
      if (v && Number.isFinite(v.duration) && v.duration > 0 && v.currentTime < v.duration - 0.5) {
        const restanteMs = Math.ceil((v.duration - v.currentTime + 2) * 1000);
        temporizadorSeguridad.current = window.setTimeout(cerrar, restanteMs);
        return;
      }
      cerrar();
    }, 15000);

    return () => {
      window.clearTimeout(temporizadorCierre.current);
      window.clearTimeout(temporizadorSeguridad.current);
    };
  }, [visible]);

  const manejarClic = () => {
    if (cerrando.current) return;
    const v = video.current;
    if (!v) return;

    // Si estaba pausado o esperando interacción para tener sonido, lo reproducimos con audio sin cerrar.
    if (v.paused || v.muted || necesitaToque) {
      void reproducirConSonido();
    }
  };

  // WCAG 1.4.2 y 2.2.2: el audio y el movimiento se pueden detener. Escape o el botón «Saltar» cierran la intro.
  const saltar = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!visible) return;
    saltar.current?.focus();
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      video.current?.pause();
      cerrar();
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const base = vertical ? "/neurobridge-intro-vertical" : "/neurobridge-intro";

  return (
    <>
      {visible && (
        <div
          className={`intro ${saliendo ? "intro-sale" : ""}`}
          onClick={manejarClic}
          role="presentation"
          data-testid="intro"
        >
          <video
            ref={video}
            className="intro-video"
            playsInline
            autoPlay
            preload="auto"
            onPlay={() => setNecesitaToque(false)}
            onEnded={cerrar}
            aria-label="Presentación de NeuroBridge"
          >
            <source src={`${base}.webm`} type="video/webm" />
            <source
              src={`${base}.mp4`}
              type="video/mp4"
              onError={() => {
                // Solo cerramos si el último source falla y el video no puede reproducirse.
                if (video.current && video.current.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
                  cerrar();
                }
              }}
            />
          </video>

          <button
            ref={saltar}
            type="button"
            className="intro-omitir"
            data-testid="saltar-intro"
            onClick={(e) => {
              e.stopPropagation();
              video.current?.pause();
              cerrar();
            }}
          >
            Saltar intro
          </button>

          {necesitaToque && (
            <span className="intro-saltar">Toca para reproducir con sonido</span>
          )}
        </div>
      )}
      {(saliendo || !visible) && bienvenida && <Bienvenida onCerrar={() => setBienvenida(false)} />}
      {children}
    </>
  );
}