import type { ReactNode } from "react";
import type { Reporte } from "../api/tipos";
import { Icono, type NombreIcono } from "../marca/Iconos";
import { avatarDe } from "../ninos/avatar";
import { AVISO_REPORTE, fechaCorta, fechaHora, nombreHabilidad, porcentaje, textoTendencia } from "./etiquetas";

const HAB: Record<string, { ico: NombreIcono; color: string }> = {
  matematica_suma: { ico: "suma", color: "#2f5bea" },
  matematica_resta: { ico: "resta", color: "#7c5cfa" },
  lectura_silabas: { ico: "letras", color: "#0b8a7e" },
  lectura_comprension: { ico: "libro", color: "#d97706" },
};

function icoTendencia(texto: string): NombreIcono {
  if (/mejor|sube|subi|arriba|progres/i.test(texto)) return "sube";
  if (/baj|empeor|menos/i.test(texto)) return "baja";
  return "igual";
}

/**
 * Reporte de un niño. Lo usan el padre y el especialista (solo lectura).
 * `ninoId` hace que el avatar sea el mismo que en el resto de la app (el reporte no trae el id).
 */
export default function VistaReporte({ r, ninoId }: { r: Reporte; ninoId?: string }) {
  const { resumen } = r;
  const av = avatarDe(ninoId ?? String((r.nino as unknown as { id?: string }).id ?? r.nino.nombre));
  const tendencia = String(textoTendencia(resumen.tendencia));
  const tiles: { ico: NombreIcono; valor: ReactNode; texto: string; c: string; id?: string }[] = [
    { ico: "historial", valor: resumen.sesiones, texto: "sesiones", c: "azul", id: "rep-sesiones" },
    { ico: "reporte", valor: resumen.minutos, texto: "minutos", c: "turquesa" },
    { ico: "estrella", valor: resumen.nota_media ?? "—", texto: "nota media (0–20)", c: "sol", id: "rep-nota" },
    { ico: "check", valor: porcentaje(resumen.aciertos_pct), texto: "aciertos", c: "violeta" },
    { ico: icoTendencia(tendencia), valor: tendencia, texto: "tendencia", c: "coral" },
  ];
  const media = Math.max(0, Math.min(1, Number(r.atencion?.atencion_media) || 0));

  return (
    <article className="rep" data-testid="reporte">
      <header className="rep-cab">
        <span className="rep-avatar" style={{ background: av.fondo }} aria-hidden="true"><Icono nombre={av.ico} tam={30} /></span>
        <div>
          <h2>{r.nino.nombre} · {r.nino.edad} años</h2>
          <p className="suave">
            Últimos {r.periodo_dias} días · generado el {fechaCorta(r.generado_en)}
            {r.alcance === "resumen" && " · vista resumida"}
          </p>
        </div>
      </header>

      <div className="rep-tiles">
        {tiles.map((t) => (
          <div key={t.texto} className={`rep-tile c-${t.c}`}>
            <span className="rep-tile-ico" aria-hidden="true"><Icono nombre={t.ico} tam={18} /></span>
            <strong data-testid={t.id} className={typeof t.valor === "string" && /[a-z]{4}/i.test(t.valor) ? "texto" : undefined}>{t.valor}</strong>
            <span>{t.texto}</span>
          </div>
        ))}
      </div>

      {r.habilidades.length > 0 && (
        <section className="rep-sec">
          <h3>Por habilidad</h3>
          <div className="rep-habs">
            {r.habilidades.map((h) => {
              const e = HAB[h.habilidad] ?? { ico: "estrella" as NombreIcono, color: "#2f5bea" };
              const dom = Math.round(Math.max(0, Math.min(1, Number(h.dominio) || 0)) * 100);
              return (
                <div key={h.habilidad} className="rep-hab" style={{ ["--hab" as string]: e.color }}>
                  <div className="rep-hab-cab">
                    <span className="rep-hab-ico" aria-hidden="true"><Icono nombre={e.ico} tam={20} grosor={2.4} /></span>
                    <strong>{nombreHabilidad(h.habilidad)}</strong>
                    <span className="rep-estrellas" role="img" aria-label={`Nivel ${h.nivel} de 3`}>
                      {[1, 2, 3].map((n) => <Icono key={n} nombre="estrella" tam={16} relleno={n <= h.nivel} className={n <= h.nivel ? "llena" : ""} />)}
                    </span>
                  </div>
                  <div className="rep-barra" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={dom} aria-label={`Dominio de ${nombreHabilidad(h.habilidad)}`}>
                    <span style={{ width: `${dom}%` }} />
                  </div>
                  <div className="rep-hab-datos">
                    <span>Dominio <b>{porcentaje(h.dominio)}</b></span>
                    <span>Nota <b>{h.nota_media ?? "—"}</b></span>
                    <span><b>{h.sesiones}</b> {h.sesiones === 1 ? "sesión" : "sesiones"}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {r.atencion && (
        <section className="rep-sec">
          <h3>Atención (con permiso de cámara)</h3>
          <div className="rep-aten">
            <div className="rep-aten-medidor">
              <svg viewBox="0 0 120 70" aria-hidden="true">
                <path d="M10 62 A50 50 0 0 1 110 62" className="rep-arco-fondo" />
                <path d="M10 62 A50 50 0 0 1 110 62" className="rep-arco" pathLength={100} strokeDasharray={`${Math.round(media * 100)} 100`} />
              </svg>
              <strong>{r.atencion.atencion_media == null ? "—" : `${Math.round(media * 100)} %`}</strong>
              <span>atención media</span>
            </div>
            <ul className="rep-aten-datos">
              <li><Icono nombre="camara" tam={16} /> <span><b>{r.atencion.sesiones_con_camara}</b> {r.atencion.sesiones_con_camara === 1 ? "sesión" : "sesiones"} con cámara</span></li>
              <li><Icono nombre="corazon" tam={16} /> <span>Expresiones de malestar: <b>{porcentaje(r.atencion.pct_malestar)}</b></span></li>
              <li><Icono nombre="ojo" tam={16} /> <span><b>{r.atencion.avisos}</b> avisos de atención</span></li>
              <li><Icono nombre="pausa" tam={16} /> <span><b>{r.atencion.pausas_sugeridas}</b> pausas sugeridas</span></li>
            </ul>
          </div>
          <p className="suave rep-nota">Señales aproximadas: se basan en la orientación de la cabeza y la expresión facial. No cambian la nota ni son un diagnóstico.</p>
        </section>
      )}

      {r.recomendaciones && (
        <section className="rep-sec">
          <h3>Observaciones y sugerencias</h3>
          <ul className="rep-recs" data-testid="recomendaciones">
            {r.recomendaciones.map((x, i) => (
              <li key={i} className={x.nivel === "sugerencia" ? "sugerencia" : "suave"}>
                <Icono nombre={x.nivel === "sugerencia" ? "chispa" : "info"} tam={18} />
                <span>{x.texto}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {r.sesiones.length > 0 && (
        <section className="rep-sec">
          <h3>Sesiones</h3>
          <div className="tabla-scroll">
            <table className="tabla-bonita">
              <thead><tr><th>Fecha</th><th>Actividad</th><th>Aciertos</th><th>Nota</th></tr></thead>
              <tbody>
                {r.sesiones.map((s) => (
                  <tr key={s.id}>
                    <td>{fechaHora(s.inicio)}</td>
                    <td>{nombreHabilidad(s.habilidad)}</td>
                    <td><span className="aciertos">{s.correctas}/{s.respondidas}</span></td>
                    <td><b>{s.nota ?? "—"}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {!r.recomendaciones && <p className="suave">{AVISO_REPORTE}</p>}
      <p className="no-imprimir">
        <button className="boton secundario pequeno" onClick={() => window.print()}><Icono nombre="descargar" tam={16} /> Imprimir o guardar como PDF</button>
      </p>
    </article>
  );
}
