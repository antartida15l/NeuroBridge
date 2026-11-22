import { useEffect, useRef, useState, type ReactNode } from "react";

const CLAVE = "nb-intro-vista";

function debeMostrarse(): boolean {
  try {
    if (new URLSearchParams(window.location.search).has("intro")) return true;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
    return sessionStorage.getItem(CLAVE) !== "1";
  } catch {
    return false;
  }
}

/**
 * Video del logo al entrar a NeuroBridge (una vez por pestaña). Se salta con un clic o una tecla.
 * El video está en public/ (webm y mp4, para que funcione en cualquier navegador). Los navegadores solo permiten reproducir solo si va sin sonido.
 * Sirve de las dos formas:  <Intro />  o  <Intro><App /></Intro>.
 */
export default function Intro({ children }: { children?: ReactNode }) {
  const [visible, setVisible] = useState(debeMostrarse);
  const [saliendo, setSaliendo] = useState(false);
  const video = useRef<HTMLVideoElement>(null);

  const cerrar = () => {
    setSaliendo(true);
    window.setTimeout(() => setVisible(false), 500);
  };

  useEffect(() => {
    if (!visible) return;
    try {
      sessionStorage.setItem(CLAVE, "1");
    } catch {
      /* sin almacenamiento */
    }
    const tecla = () => cerrar();
    window.addEventListener("keydown", tecla, { once: true });
    const seguro = window.setTimeout(cerrar, 8000); // por si el video no avisa que terminó
    void video.current?.play().catch(() => cerrar());
    return () => {
      window.removeEventListener("keydown", tecla);
      window.clearTimeout(seguro);
    };
  }, [visible]);

  return (
    <>
      {visible && (
        <div className={`intro ${saliendo ? "intro-sale" : ""}`} onClick={cerrar} role="presentation" data-testid="intro">
          <video ref={video} className="intro-video" muted playsInline autoPlay preload="auto" onEnded={cerrar} aria-label="NeuroBridge">
            <source src="/neurobridge-intro.webm" type="video/webm" />
            <source src="/neurobridge-intro.mp4" type="video/mp4" onError={cerrar} />
          </video>
          <span className="intro-saltar">Toca para saltar</span>
        </div>
      )}
      {children}
    </>
  );
}
