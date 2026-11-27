import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Icono } from "../marca/Iconos";
import type { Ejemplo } from "./apoyo";
import { useDialogo } from "../accesibilidad/useDialogo";

/** Instrucción explícita: un ejemplo PARECIDO resuelto paso a paso, con puntitos para contar. */
export default function EjemploResuelto({ ejemplo, hablar, onCerrar }: { ejemplo: Ejemplo; hablar: (t: string[]) => void; onCerrar: () => void }) {
  const caja = useDialogo(true); // Escape ya lo maneja el efecto de abajo
  useEffect(() => {
    hablar([ejemplo.titulo, ...ejemplo.pasos]);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ejemplo]);

  const { a, b, op } = ejemplo;
  return createPortal(
    <div className="modal-fondo" role="dialog" aria-modal="true" aria-labelledby="ej-titulo" data-testid="ejemplo" ref={caja} tabIndex={-1}>
      <div className="modal ej-modal">
        <span className="ej-etiqueta"><Icono nombre="libro" tam={16} /> Mira cómo se hace</span>
        <h2 id="ej-titulo">{ejemplo.titulo}</h2>
        {a !== undefined && b !== undefined && (
          <div className="ej-puntos" aria-hidden="true">
            <div className="ej-grupo">
              {Array.from({ length: a }, (_, i) => <span key={i} className={`ej-punto ${op === "-" && i >= a - b ? "tachado" : ""}`} style={{ animationDelay: `${i * 90}ms` }} />)}
            </div>
            {op === "+" && (
              <>
                <span className="ej-signo">+</span>
                <div className="ej-grupo">
                  {Array.from({ length: b }, (_, i) => <span key={i} className="ej-punto otro" style={{ animationDelay: `${(a + i) * 90}ms` }} />)}
                </div>
              </>
            )}
          </div>
        )}
        <ol className="ej-pasos">
          {ejemplo.pasos.map((p, i) => <li key={i} style={{ animationDelay: `${300 + i * 400}ms` }}>{p}</li>)}
        </ol>
        <p className="suave" style={{ margin: "0 0 4px" }}>Ahora inténtalo tú con tu pregunta.</p>
        <div className="modal-acciones">
          <button className="boton secundario" onClick={() => hablar([ejemplo.titulo, ...ejemplo.pasos])}><Icono nombre="audio" tam={16} /> Escuchar</button>
          <button className="boton" onClick={onCerrar} autoFocus data-testid="entendi"><Icono nombre="check" tam={16} /> ¡Entendí!</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
