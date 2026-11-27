import { useEffect, useState } from "react";
import { ApiError, api } from "../api/cliente";
import { Icono } from "../marca/Iconos";
import { expresion } from "../supervision/etiquetas";
import LineaSesion from "./LineaSesion";
import type { ResumenEmociones } from "./resumen";
import { mmss, pct } from "./util";
import Cargando from "../marca/Cargando";

const APOYO = ["Normal", "Con pistas", "Con ejemplo resuelto"];

/** Fase C: cómo estuvo en una sesión, minuto a minuto y ejercicio por ejercicio. */
export default function DetalleSesion({ sesionId, base = "/emociones", zona = true }: { sesionId: string; base?: string; zona?: boolean }) {
  const [r, setR] = useState<ResumenEmociones | null>(null);
  const [estado, setEstado] = useState<"cargando" | "ok" | "nada">("cargando");
  useEffect(() => {
    setEstado("cargando");
    api<ResumenEmociones>(`${base}/sesiones/${sesionId}`, { zona }).then(
      (x) => { setR(x); setEstado("ok"); },
      (e) => setEstado(e instanceof ApiError && e.status === 404 ? "nada" : "nada"),
    );
  }, [sesionId, base, zona]);

  if (estado === "cargando") return <Cargando variante="tarjetas" cuantas={3} />;
  if (!r) return <p className="suave">Esta sesión es anterior al registro de emociones por ejercicio.</p>;
  const principal = Object.entries(r.emociones).sort((a, b) => b[1] - a[1])[0];
  const totalEmo = Object.values(r.emociones).reduce((a, b) => a + b, 0) || 1;

  return (
    <div className="ds" data-testid="detalle-sesion">
      <div className="ds-tiles">
        <div className="ds-tile"><Icono nombre="ojo" tam={18} /><strong>{pct(r.atencion_media)}</strong><span>atención media</span></div>
        <div className="ds-tile"><Icono nombre="corazon" tam={18} /><strong>{principal ? expresion(principal[0]) : "—"}</strong><span>{principal ? `expresión más vista (${Math.round((principal[1] / totalEmo) * 100)} %)` : "expresión"}</span></div>
        <div className="ds-tile"><Icono nombre="historial" tam={18} /><strong>{mmss(r.duracion_s)}</strong><span>minutos jugando</span></div>
        <div className="ds-tile"><Icono nombre="capas" tam={18} /><strong>{APOYO[r.apoyo_max] ?? "Normal"}</strong><span>apoyo que necesitó</span></div>
      </div>
      <LineaSesion r={r} />
      {r.ejercicios.length > 0 && (
        <>
          <h4 className="ds-sub">Ejercicio por ejercicio</h4>
          <ol className="ds-ejs">
            {r.ejercicios.map((e) => (
              <li key={e.n} className={e.acerto ? "ok" : "no"}>
                <span className="ds-n">{e.n + 1}</span>
                <div className="ds-ej-cuerpo">
                  <div className="ds-ej-fila">
                    <span className={`etiqueta ${e.acerto ? "ok" : "pendiente"}`}>{e.acerto ? (e.intentos === 1 ? "Al primer intento" : `Acertó en ${e.intentos} intentos`) : "No acertó"}</span>
                    {e.pistas > 0 && <span className="ds-chip"><Icono nombre="chispa" tam={13} /> {e.pistas} {e.pistas === 1 ? "pista" : "pistas"}</span>}
                    {e.distracciones > 0 && <span className="ds-chip"><Icono nombre="ojo" tam={13} /> {e.distracciones} {e.distracciones === 1 ? "distracción" : "distracciones"}</span>}
                    {e.emocion && <span className="ds-chip">{expresion(e.emocion)}</span>}
                    <span className="ds-tiempo">{mmss(Math.max(0, e.fin_s - e.inicio_s))}</span>
                  </div>
                  {e.atencion !== null && (
                    <div className="ds-barra" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(e.atencion * 100)} aria-label={`Atención en el ejercicio ${e.n + 1}`}>
                      <span style={{ width: `${Math.round(e.atencion * 100)}%` }} /><b>{pct(e.atencion)}</b>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
      <p className="suave ds-nota">Estimaciones de la cámara (dirección de la mirada y expresión). No son un diagnóstico y no cambian la nota.</p>
    </div>
  );
}
