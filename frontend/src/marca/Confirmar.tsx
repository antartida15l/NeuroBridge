import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { useDialogo } from "../accesibilidad/useDialogo";
import { Icono } from "./Iconos";

/**
 * Confirmaciones con una ventana propia en lugar de window.confirm
 * (el nativo congela la página, no se puede estilizar y en tableta se ve diminuto).
 *
 *   if (!(await confirmar({ titulo: "¿Eliminar el perfil?", aceptar: "Eliminar perfil", peligro: true }))) return;
 *
 * <Confirmaciones /> se monta una sola vez en App.
 */
export interface OpcionesConfirmar {
  titulo: string;
  texto?: string;
  /** Verbo de la acción (nunca «Aceptar» u «OK»). */
  aceptar?: string;
  cancelar?: string;
  /** Acción que borra o quita algo: botón rojo. */
  peligro?: boolean;
}

type Pendiente = { o: OpcionesConfirmar; responder: (v: boolean) => void };
let abrir: ((p: Pendiente) => void) | null = null;

export function confirmar(o: OpcionesConfirmar): Promise<boolean> {
  // Por si aún no se montó el componente (no debería pasar): se usa el nativo para no perder la confirmación
  if (!abrir) return Promise.resolve(window.confirm(o.texto ? `${o.titulo}\n\n${o.texto}` : o.titulo));
  return new Promise((responder) => abrir?.({ o, responder }));
}

export function Confirmaciones() {
  const [actual, setActual] = useState<Pendiente | null>(null);
  const id = useId();

  useEffect(() => {
    abrir = (p) => setActual((previa) => {
      previa?.responder(false); // si había otra abierta, se cancela
      return p;
    });
    return () => { abrir = null; };
  }, []);

  const cerrar = (v: boolean) => {
    actual?.responder(v);
    setActual(null);
  };
  const ref = useDialogo<HTMLDivElement>(actual !== null, () => cerrar(false));
  if (!actual) return null;
  const { o } = actual;

  return createPortal(
    <div className="modal-fondo conf-fondo">
      <div className="modal conf" role="alertdialog" aria-modal="true" aria-labelledby={`${id}-t`} aria-describedby={o.texto ? `${id}-d` : undefined} tabIndex={-1} ref={ref}>
        <span className={`conf-ico ${o.peligro ? "peligro" : ""}`} aria-hidden="true"><Icono nombre={o.peligro ? "basura" : "info"} tam={22} /></span>
        <h2 id={`${id}-t`}>{o.titulo}</h2>
        {o.texto && <p id={`${id}-d`} className="suave">{o.texto}</p>}
        <div className="modal-acciones">
          <button className="boton secundario" autoFocus onClick={() => cerrar(false)}>{o.cancelar ?? "Volver"}</button>
          <button className={`boton ${o.peligro ? "peligro" : ""}`} onClick={() => cerrar(true)}>{o.aceptar ?? "Continuar"}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
