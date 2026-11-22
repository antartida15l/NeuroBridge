import { useEffect, useState } from "react";
import { api } from "../api/cliente";
import { Icono } from "../marca/Iconos";
import { nombreHabilidad } from "../reportes/etiquetas";
import { expresion } from "../supervision/etiquetas";
import { pct } from "./util";

interface Agregado {
  sesiones: number;
  con_camara: number;
  atencion_media: number | null;
  emociones: { emocion: string; segundos: number; pct: number }[];
  por_minuto: { minuto: number; atencion: number; muestras: number }[];
  por_habilidad: { habilidad: string; sesiones: number; atencion: number | null; pistas: number; distracciones: number }[];
  pistas: number;
  ejercicios_con_pista: number;
  sesiones_apoyo_explicito: number;
}

/** Cuándo empieza a bajar su atención: el primer minuto (desde el 3.º) claramente por debajo del inicio. */
function minutoDeBajada(m: Agregado["por_minuto"]): number | null {
  if (m.length < 4) return null;
  const inicio = (m[0].atencion + m[1].atencion) / 2;
  const x = m.slice(2).find((v) => v.atencion < inicio - 0.12);
  return x ? x.minuto : null;
}

/** Fase C en el reporte: emociones y atención de todas las sesiones del período. */
export default function EmocionesNino({ ninoId, dias, base = "/emociones", zona = true }: { ninoId: string; dias: number; base?: string; zona?: boolean }) {
  const [a, setA] = useState<Agregado | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    setA(null);
    api<Agregado>(`${base}/ninos/${ninoId}?dias=${dias}`, { zona }).then(setA, () => undefined);
  }, [ninoId, dias, base, zona]);
  if (!a || a.sesiones === 0) return null;
  const bajada = minutoDeBajada(a.por_minuto);
  const maxMin = Math.max(...a.por_minuto.map((m) => m.minuto), 0);

  return (
    <section className="rep-sec em" data-testid="emociones-nino">
      <h3>Emociones, atención y apoyo</h3>
      <p className="suave em-sub">De {a.sesiones} {a.sesiones === 1 ? "sesión" : "sesiones"}{a.con_camara < a.sesiones ? ` (${a.con_camara} con cámara)` : ""}. Son estimaciones, no diagnósticos.</p>

      {(bajada !== null || a.pistas > 0) && (
        <ul className="em-ideas">
          {bajada !== null && (
            <li><Icono nombre="historial" tam={18} /><span>Su atención empieza a bajar cerca del <b>minuto {bajada}</b>. Prueben sesiones de unos {Math.max(5, bajada)} minutos o una pausa en ese momento.</span></li>
          )}
          {a.pistas > 0 && (
            <li><Icono nombre="chispa" tam={18} /><span>Usó <b>{a.pistas} {a.pistas === 1 ? "pista" : "pistas"}</b> en {a.ejercicios_con_pista} {a.ejercicios_con_pista === 1 ? "ejercicio" : "ejercicios"}{a.sesiones_apoyo_explicito > 0 ? ` y necesitó ver ejemplos resueltos en ${a.sesiones_apoyo_explicito} ${a.sesiones_apoyo_explicito === 1 ? "sesión" : "sesiones"}` : ""}.</span></li>
          )}
        </ul>
      )}

      <div className="em-rejilla">
        {a.emociones.length > 0 && (
          <div className="em-caja">
            <h4>Expresiones más vistas</h4>
            <ul className="em-barras">
              {a.emociones.slice(0, 6).map((e) => (
                <li key={e.emocion}>
                  <span className="em-et">{expresion(e.emocion)}</span>
                  <span className="em-pista"><span style={{ width: `${Math.max(2, e.pct * 100)}%` }} /></span>
                  <b>{Math.round(e.pct * 100)} %</b>
                </li>
              ))}
            </ul>
          </div>
        )}

        {a.por_minuto.length > 1 && (
          <div className="em-caja">
            <h4>Atención según el minuto de la sesión</h4>
            <div className="em-columnas" role="img" aria-label="Atención promedio en cada minuto de las sesiones" onPointerLeave={() => setHover(null)}>
              {a.por_minuto.map((m) => (
                <button key={m.minuto} type="button" className={`em-col ${bajada !== null && m.minuto >= bajada ? "baja" : ""}`}
                  onPointerEnter={() => setHover(m.minuto)} onFocus={() => setHover(m.minuto)} onBlur={() => setHover(null)}
                  aria-label={`Minuto ${m.minuto}: atención ${pct(m.atencion)}`}>
                  <span style={{ height: `${Math.max(3, m.atencion * 100)}%` }} />
                </button>
              ))}
            </div>
            <div className="em-eje"><span>min 0</span><span>min {maxMin}</span></div>
            <p className="em-lectura" aria-live="polite">
              {hover !== null ? <>Minuto {hover}: <b>{pct(a.por_minuto.find((m) => m.minuto === hover)?.atencion)}</b> de atención</> : <>Atención media: <b>{pct(a.atencion_media)}</b>. Pasa el dedo o el mouse por las barras.</>}
            </p>
          </div>
        )}

        {a.por_habilidad.length > 0 && (
          <div className="em-caja">
            <h4>Por actividad</h4>
            <ul className="em-hab">
              {a.por_habilidad.map((h) => (
                <li key={h.habilidad}>
                  <div className="em-hab-cab"><strong>{nombreHabilidad(h.habilidad)}</strong><span>{h.sesiones} {h.sesiones === 1 ? "sesión" : "sesiones"}</span></div>
                  {h.atencion !== null && <div className="em-pista"><span style={{ width: `${h.atencion * 100}%` }} /></div>}
                  <div className="em-hab-datos">
                    <span>Atención <b>{pct(h.atencion)}</b></span>
                    <span><Icono nombre="chispa" tam={13} /> {h.pistas} pistas</span>
                    <span><Icono nombre="ojo" tam={13} /> {h.distracciones} distracciones</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
