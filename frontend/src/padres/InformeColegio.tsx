import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Historial } from "../aprendizaje/VistaAprendizaje";
import { ESTILOS } from "../aprendizaje/escenas";
import { Icono } from "../marca/Iconos";
import { fechaCorta, nombreHabilidad } from "../reportes/etiquetas";
import { useDialogo } from "../accesibilidad/useDialogo";

const pct = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${Math.round(v * 100)} %`);
const EMOCION: Record<string, string> = { neutral: "tranquilidad", feliz: "alegría", triste: "tristeza", enojo: "enojo", miedo: "miedo", sorpresa: "sorpresa", asco: "desagrado", desprecio: "desagrado" };

/**
 * Informe para el colegio o el especialista, listo para imprimir o guardar como PDF.
 * La familia elige qué incluir. Nunca incluye la condición declarada ni imágenes.
 */
export default function InformeColegio({ h, nombre, edad, onCerrar }: { h: Historial; nombre: string; edad: number; onCerrar: () => void }) {
  const caja = useDialogo<HTMLDivElement>(true, onCerrar);
  const [incluir, setIncluir] = useState({ emociones: true, atencion: true, notas: true, cambios: true });
  const [paraQuien, setParaQuien] = useState("");

  useEffect(() => {
    const fin = () => document.body.classList.remove("imprimiendo-informe");
    window.addEventListener("afterprint", fin);
    return () => {
      window.removeEventListener("afterprint", fin);
      fin();
    };
  }, []);

  const imprimir = () => {
    document.body.classList.add("imprimiendo-informe");
    window.setTimeout(() => window.print(), 50);
  };

  const mejorEstilo = [...h.por_estilo].filter((e) => e.sesiones >= 2 && e.precision !== null).sort((a, b) => (b.precision ?? 0) - (a.precision ?? 0))[0];
  const notasEsp = h.notas.filter((n) => n.autor_rol === "especialista");
  const cambiosCierre = (h.cambios_nivel ?? []).filter((c) => c.momento === "cierre");

  return createPortal(
    <div className="modal-fondo informe-fondo" role="dialog" aria-modal="true" aria-labelledby="inf-t" ref={caja} tabIndex={-1} data-testid="informe-colegio">
      <div className="modal informe-modal">
        <div className="informe-opciones no-imprimir">
          <h2 id="inf-t" style={{ margin: 0 }}>Informe para el colegio</h2>
          <p className="suave" style={{ margin: 0 }}>Elige qué incluir. Nunca aparece la condición declarada ni imágenes.</p>
          <label>Para quién (opcional)
            <input value={paraQuien} maxLength={60} placeholder="Ej.: Profesora de 2.º grado" onChange={(e) => setParaQuien(e.target.value)} />
          </label>
          <div className="informe-checks">
            {([["atencion", "Atención y distracciones"], ["emociones", "Emociones"], ["cambios", "Cambios de nivel"], ["notas", "Notas del especialista"]] as const).map(([k, t]) => (
              <label key={k}><input type="checkbox" checked={incluir[k]} onChange={(e) => setIncluir({ ...incluir, [k]: e.target.checked })} /> {t}</label>
            ))}
          </div>
          <div className="fila" style={{ gap: 8 }}>
            <button className="boton" onClick={imprimir} data-testid="informe-imprimir"><Icono nombre="documento" tam={17} /> Imprimir o guardar PDF</button>
            <button className="boton secundario" onClick={onCerrar}>Cerrar</button>
          </div>
        </div>

        <article className="informe-hoja">
          <header>
            <h1>Informe de aprendizaje</h1>
            <p><strong>{nombre}</strong>, {edad} años · últimos {h.dias} días · generado el {fechaCorta(new Date().toISOString())}{paraQuien && <> · para {paraQuien}</>}</p>
          </header>

          <section>
            <h2>Resumen</h2>
            <ul className="informe-datos">
              <li><strong>{h.resumen.sesiones}</strong> sesiones · <strong>{h.resumen.minutos}</strong> minutos</li>
              <li><strong>{h.resumen.correctas}/{h.resumen.respondidas}</strong> respuestas acertadas ({pct(h.resumen.precision)})</li>
              {incluir.atencion && <li>Atención media estimada: <strong>{pct(h.resumen.atencion)}</strong>{h.resumen.sesiones ? ` · ${(Math.round(((h.resumen.distracciones ?? 0) / h.resumen.sesiones) * 10) / 10).toLocaleString("es")} distracciones por sesión` : ""}</li>}
            </ul>
          </section>

          <section>
            <h2>Cómo aprende mejor</h2>
            <p>{mejorEstilo ? <>Con el estilo <strong>{ESTILOS.find((e) => e.k === mejorEstilo.estilo)?.t ?? mejorEstilo.estilo}</strong> logra {pct(mejorEstilo.precision)} de aciertos. </> : "Aún hay pocas sesiones para comparar estilos. "}
              {h.momento_oro && <>{h.momento_oro.texto}</>}</p>
          </section>

          <section>
            <h2>Por actividad</h2>
            <table>
              <thead><tr><th>Actividad</th><th>Sesiones</th><th>Aciertos</th><th>Tendencia</th></tr></thead>
              <tbody>
                {h.por_habilidad.map((g) => (
                  <tr key={g.habilidad}><td>{nombreHabilidad(g.habilidad ?? "")}</td><td>{g.sesiones}</td><td>{pct(g.precision)}</td>
                    <td>{g.tendencia === "sube" ? "Mejora" : g.tendencia === "baja" ? "Baja" : g.tendencia === "estable" ? "Estable" : "—"}</td></tr>
                ))}
              </tbody>
            </table>
          </section>

          {incluir.cambios && cambiosCierre.length > 0 && (
            <section>
              <h2>Cambios de nivel</h2>
              <ul>{cambiosCierre.slice(0, 8).map((c) => <li key={c.id}>{fechaCorta(c.creado_en)}: {c.texto}</li>)}</ul>
            </section>
          )}

          {incluir.emociones && h.emociones.length > 0 && (
            <section>
              <h2>Emociones observadas (estimación por cámara)</h2>
              <p>{h.emociones.slice(0, 4).map((e) => `${EMOCION[e.emocion] ?? e.emocion} ${Math.round(e.pct * 100)} %`).join(" · ")}</p>
            </section>
          )}

          <section>
            <h2>Conclusiones</h2>
            <ul>{h.conclusiones.map((c, i) => <li key={i}>{c.texto}</li>)}</ul>
          </section>

          {incluir.notas && notasEsp.length > 0 && (
            <section>
              <h2>Notas del especialista</h2>
              <ul>{notasEsp.slice(0, 6).map((n) => <li key={n.id}>{fechaCorta(n.creado_en)}: {n.texto}</li>)}</ul>
            </section>
          )}

          <footer>Generado por NeuroBridge. La atención y las emociones son estimaciones automáticas, no diagnósticos. Las imágenes de la cámara nunca se guardan.</footer>
        </article>
      </div>
    </div>,
    document.body,
  );
}
