import { useEffect, useRef } from "react";
import { GOOGLE_CLIENT_ID } from "../config";

interface GoogleId {
  initialize(cfg: { client_id: string; callback: (r: { credential: string }) => void }): void;
  renderButton(el: HTMLElement, opciones: Record<string, unknown>): void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

const SCRIPT = "https://accounts.google.com/gsi/client";

function cargarScript(): Promise<void> {
  return new Promise((ok, fallo) => {
    if (window.google?.accounts?.id) return ok();
    const existente = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`);
    const s = existente ?? Object.assign(document.createElement("script"), { src: SCRIPT, async: true, defer: true });
    s.addEventListener("load", () => ok());
    s.addEventListener("error", () => fallo(new Error("No se pudo cargar el script de Google")));
    if (!existente) document.head.appendChild(s);
  });
}

/** Botón oficial "Continuar con Google". Entrega un ID token que el servidor verifica. */
export default function BotonGoogle({ onCredential }: { onCredential: (credential: string) => void }) {
  const caja = useRef<HTMLDivElement>(null);
  const alRecibir = useRef(onCredential);
  alRecibir.current = onCredential; // siempre la versión más reciente (por ejemplo, con la casilla de términos)

  useEffect(() => {
    let vivo = true;
    cargarScript()
      .then(() => {
        if (!vivo || !caja.current || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (r) => alRecibir.current(r.credential),
        });
        window.google.accounts.id.renderButton(caja.current, {
          theme: "outline",
          size: "large",
          text: "continue_with",
          locale: "es",
          // Se ajusta al ancho disponible (en celulares de 320–375 px no cabe uno fijo de 320)
          width: Math.round(Math.max(200, Math.min(320, caja.current.parentElement?.clientWidth ?? 320))),
        });
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, []);

  return <div ref={caja} style={{ display: "flex", justifyContent: "center", minHeight: 44 }} data-testid="boton-google" />;
}