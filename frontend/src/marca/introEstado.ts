import { useEffect, useState } from "react";

/**
 * ¿Sigue en pantalla la intro (video + bienvenida)?
 * La intro y la app se montan a la vez (main.tsx): con esto, lo que deba esperar a que
 * termine (por ejemplo, el aviso «Antes de empezar») no aparece encima del video.
 */
const EVENTO = "nb-intro";
let activa = false;

export function marcarIntro(valor: boolean, avisar = true) {
  activa = valor;
  if (avisar) window.dispatchEvent(new Event(EVENTO));
}

export function useIntroActiva(): boolean {
  const [valor, setValor] = useState(activa);
  useEffect(() => {
    const actualizar = () => setValor(activa);
    actualizar();
    window.addEventListener(EVENTO, actualizar);
    return () => window.removeEventListener(EVENTO, actualizar);
  }, []);
  return valor;
}
