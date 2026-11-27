import { useEffect, useRef } from "react";

const ENFOCABLES =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function enfocables(nodo: HTMLElement): HTMLElement[] {
  return Array.from(nodo.querySelectorAll<HTMLElement>(ENFOCABLES)).filter((el) => !el.hidden && el.getClientRects().length > 0);
}

/**
 * Comportamiento de teclado de un diálogo modal (WCAG 2.1.1, 2.1.2, 2.4.3):
 * - al abrir, el foco entra (respeta un `autoFocus` que ya esté dentro; si no, el primer control o el propio diálogo);
 * - Tab y Shift+Tab no se escapan del diálogo;
 * - Escape cierra, solo si se pasa `onCerrar` (una pausa obligatoria, por ejemplo, no se cierra con Escape);
 * - al cerrar, el foco vuelve a donde estaba.
 * El elemento con la ref debe tener `tabIndex={-1}` para poder recibir el foco si no tiene controles activos.
 */
export function useDialogo<T extends HTMLElement = HTMLDivElement>(abierto: boolean, onCerrar?: () => void) {
  const ref = useRef<T>(null);
  const cerrar = useRef(onCerrar);
  cerrar.current = onCerrar;

  useEffect(() => {
    if (!abierto) return;
    const previo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const nodo = ref.current;
    if (nodo && !nodo.contains(document.activeElement)) (enfocables(nodo)[0] ?? nodo).focus();

    const tecla = (e: KeyboardEvent) => {
      if (!nodo) return;
      if (e.key === "Escape" && cerrar.current) {
        e.stopPropagation();
        cerrar.current();
        return;
      }
      if (e.key !== "Tab") return;
      const lista = enfocables(nodo);
      if (lista.length === 0) {
        e.preventDefault();
        nodo.focus();
        return;
      }
      const primero = lista[0];
      const ultimo = lista[lista.length - 1];
      const activo = document.activeElement;
      if (!nodo.contains(activo)) {
        e.preventDefault();
        primero.focus();
      } else if (e.shiftKey && (activo === primero || activo === nodo)) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && activo === ultimo) {
        e.preventDefault();
        primero.focus();
      }
    };
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("keydown", tecla);
      if (previo && document.contains(previo)) previo.focus();
    };
  }, [abierto]);

  return ref;
}
