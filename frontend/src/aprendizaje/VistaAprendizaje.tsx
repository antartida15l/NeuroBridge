import { useState, type FormEvent } from "react";
import { Icono, type NombreIcono } from "../marca/Iconos";
import { fechaCorta, nombreHabilidad } from "../reportes/etiquetas";
import { ESTILOS, type Estilo } from "./escenas";
import { MUNDO_INFO, type MundoId } from "./mundos";
import "./aprendizaje.css";
const MUNDO_NIVEL = ["", "Jardín", "Montaña", "Espacio"];

export type Grupo = { sesiones: number; respondidas: number; correctas: number; precision: number | null; atencion: number | null; malestar: number | null; tendencia: "sube" | "baja" | "estable" | null; habilidad?: string; estilo?: string };
export type Nota = { id: string; autor_rol: "padre" | "especialista"; autor: string | null; tipo: string; estilo_sugerido: string | null; texto: string; creado_en: string };
export type SesionApr = { id: string; fecha: string; habilidad: string; estilo: string; objetivo: number; respondidas: number; correctas: number; precision: number | null; duracion_s: number; atencion: number | null; emocion_principal: string | null; malestar_pct: number | null; adaptaciones: string[]; toques_conteo: number; pistas: number; frustracion: number; cansancio: number; distracciones?: number; pausas?: number; franja?: "manana" | "tarde" | "noche" | null };
export type Historial = {
  dias: number;
  resumen: { sesiones: number; respondidas: number; correctas: number; precision: number | null; minutos: number; atencion: number | null; distracciones?: number; pausas?: number };
  sesiones: SesionApr[];
  por_habilidad: Grupo[];
  por_estilo: Grupo[];
  por_franja?: (Grupo & { franja?: string })[];
  emociones: { emocion: string; segundos: number; pct: number }[];
  por_minuto: { minuto: number; atencion: number | null }[];
  conclusiones: { tipo: "fortaleza" | "atencion" | "cuidado" | "sugerencia" | "info"; texto: string }[];
  notas: Nota[];
  ficha?: { estilo: string | null; estilo_precision: number | null; momento: string | null; mundo_favorito: string | null; niveles: Record<string, number>; le_ayuda: string[]; distracciones_por_sesion: number | null; sesiones: number } | null;
  momento_oro?: { franja: "manana" | "tarde" | "noche" | null; minutos: number | null; confianza: "baja" | "media" | "alta"; sesiones: number; texto: string } | null;
  cambios_nivel?: { id: number; habilidad: string; de_nivel: number; a_nivel: number; momento: "sesion" | "cierre"; texto: string; creado_en: string }[];
  proxima?: { estilo: Estilo; estilo_origen: "familia" | "automatico"; recomendacion: { estilo: Estilo; explorando: boolean; motivo: string }; preguntas: number; motivo: string } | null;
};

const pct = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${Math.round(v * 100)} %`);
const nombreEstilo = (e: string) => ESTILOS.find((x) => x.k === e)?.t ?? e;
const EMOCION: Record<string, string> = { neutral: "Tranquilo", feliz: "Contento", triste: "Triste", enojo: "Enojado", miedo: "Con miedo", sorpresa: "Sorprendido", asco: "Desagrado", desprecio: "Desagrado" };
const COLOR_EMO: Record<string, string> = { neutral: "#8b95a7", feliz: "#12a150", sorpresa: "#2f5bea", triste: "#7c5cfa", enojo: "#d92d3a", miedo: "#d4513f", asco: "#9a6400", desprecio: "#9a6400" };
const ADAPT: Record<string, string> = { visual: "Dibujos", voz: "Aviso con voz", pausa: "Pausa", pista: "Pistas", escena_simple: "Escena simple", baja_nivel: "Preguntas más sencillas", sube_nivel: "Retos más difíciles" };
const CONCL: Record<string, { ico: NombreIcono; t: string }> = {
  fortaleza: { ico: "estrella", t: "Fortaleza" },
  atencion: { ico: "ojo", t: "Atención" },
  cuidado: { ico: "corazon", t: "Para cuidar" },
  sugerencia: { ico: "chispa", t: "Sugerencia" },
  info: { ico: "info", t: "Dato" },
};
const FRANJA: Record<string, string> = { manana: "mañana", tarde: "tarde", noche: "noche" };
const TIPO_NOTA: Record<string, string> = { conclusion: "Conclusión", recomendacion: "Recomendación", observacion: "Observación" };

function Barra({ valor, color = "var(--primario)", etiqueta }: { valor: number | null; color?: string; etiqueta: string }) {
  const v = Math.max(0, Math.min(1, valor ?? 0));
  return (
    <div className="apr-barra" role="img" aria-label={`${etiqueta}: ${pct(valor)}`}>
      <span style={{ width: `${Math.max(valor === null ? 0 : 3, v * 100)}%`, background: color }} />
    </div>
  );
}

/**
 * Historial de aprendizaje: estilos, actividades, emociones, conclusiones y notas.
 * Lo usan la familia (puede escribir observaciones) y el especialista (escribe conclusiones).
 */
export default function VistaAprendizaje({ h, rol, onNota, onBorrar, idPropio }: {
  h: Historial;
  rol: "padre" | "especialista";
  onNota?: (n: { tipo: string; estilo_sugerido: Estilo | null; texto: string }) => Promise<void>;
  onBorrar?: (id: string) => Promise<void>;
  /** Solo se ofrece borrar las notas propias: el especialista no ve su id, así que se compara por rol */
  idPropio?: (n: Nota) => boolean;
}) {
  const { resumen } = h;
  const tiles: { ico: NombreIcono; v: string | number; t: string; c: string }[] = [
    { ico: "historial", v: resumen.sesiones, t: "sesiones", c: "azul" },
    { ico: "check", v: `${resumen.correctas}/${resumen.respondidas}`, t: "preguntas acertadas", c: "turquesa" },
    { ico: "estrella", v: pct(resumen.precision), t: "aciertos", c: "sol" },
    { ico: "reporte", v: resumen.minutos, t: "minutos", c: "violeta" },
    { ico: "ojo", v: pct(resumen.atencion), t: "atención media", c: "coral" },
    // Igual que en la ficha: solo cuentan las sesiones con cámara (sin cámara no se pueden ver distracciones)
    { ico: "campana", v: h.ficha?.distracciones_por_sesion != null ? h.ficha.distracciones_por_sesion.toLocaleString("es") : "—", t: "distracciones por sesión (con cámara)", c: "sol" },
  ];
  const emoTotal = h.emociones.reduce((s, e) => s + e.segundos, 0);

  return (
    <article className="apr" data-testid="historial-aprendizaje">
      <div className="rep-tiles">
        {tiles.map((t) => (
          <div key={t.t} className={`rep-tile c-${t.c}`}>
            <span className="rep-tile-ico" aria-hidden="true"><Icono nombre={t.ico} tam={18} /></span>
            <strong>{t.v}</strong>
            <span>{t.t}</span>
          </div>
        ))}
      </div>

      {h.ficha && h.ficha.sesiones >= 2 && (
        <section className="tarjeta ficha" aria-labelledby="apr-ficha-t" data-testid="ficha">
          <h3 id="apr-ficha-t"><Icono nombre="usuario" tam={18} /> Así aprende</h3>
          <dl className="ficha-datos">
            <div><dt>Estilo que mejor le funciona</dt><dd>{h.ficha.estilo ? `${nombreEstilo(h.ficha.estilo)} (${pct(h.ficha.estilo_precision)})` : "Aún comparando"}</dd></div>
            <div><dt>Mejor momento</dt><dd>{h.ficha.momento ?? "Aún sin datos suficientes"}</dd></div>
            <div><dt>Mundo favorito</dt><dd>{h.ficha.mundo_favorito ? (MUNDO_INFO[h.ficha.mundo_favorito as MundoId]?.nombre ?? (h.ficha.mundo_favorito === "casa" ? "Mi casa" : h.ficha.mundo_favorito)) : "—"}</dd></div>
            <div><dt>Le ayuda</dt><dd>{h.ficha.le_ayuda.length ? h.ficha.le_ayuda.join(", ") : "Aún sin un patrón claro"}</dd></div>
            <div><dt>Distracciones por sesión</dt><dd>{h.ficha.distracciones_por_sesion != null ? h.ficha.distracciones_por_sesion.toLocaleString("es") : "—"}</dd></div>
            <div><dt>Nivel por actividad</dt><dd>{Object.entries(h.ficha.niveles).map(([k, n]) => `${nombreHabilidad(k)}: ${MUNDO_NIVEL[n] ?? n}`).join(" · ") || "—"}</dd></div>
          </dl>
        </section>
      )}

      {h.momento_oro && (
        <div className="apr-oro" data-testid="momento-oro" role="note">
          <span className="apr-c-ico" aria-hidden="true"><Icono nombre="sol" tam={18} /></span>
          <span><strong>Momento de oro.</strong> {h.momento_oro.texto}{" "}
            <small className="suave">Según {h.momento_oro.sesiones} sesiones (confianza {h.momento_oro.confianza}). Una sugerencia, no una regla.</small></span>
        </div>
      )}

      <section className="tarjeta apr-concl" aria-labelledby="apr-concl-t">
        <h3 id="apr-concl-t"><Icono nombre="chispa" tam={18} /> Conclusiones del sistema</h3>
        <p className="suave apr-nota-pie">Se calculan con reglas a partir de las sesiones (sin IA). Son orientativas: el especialista las confirma o corrige.</p>
        <ul>
          {h.conclusiones.map((c, i) => (
            <li key={i} className={`apr-c ${c.tipo}`}>
              <span className="apr-c-ico" aria-hidden="true"><Icono nombre={CONCL[c.tipo]?.ico ?? "info"} tam={16} /></span>
              <span><strong>{CONCL[c.tipo]?.t ?? "Dato"}.</strong> {c.texto}</span>
            </li>
          ))}
        </ul>
      </section>

      {(h.cambios_nivel?.length ?? 0) > 0 && (
        <section className="tarjeta" aria-labelledby="apr-niv-t" data-testid="cambios-nivel">
          <h3 id="apr-niv-t"><Icono nombre="sube" tam={18} /> Cambios de nivel</h3>
          <p className="suave apr-nota-pie">«En la sesión» es un ajuste solo para esa sesión; «Nivel que queda» es el que usarán las próximas. Al niño nunca se le dice que bajó.</p>
          <ul className="apr-niveles">
            {h.cambios_nivel!.map((c) => (
              <li key={c.id} className={c.a_nivel < c.de_nivel ? "baja" : "sube"}>
                <span className="apr-c-ico" aria-hidden="true"><Icono nombre={c.a_nivel < c.de_nivel ? "baja" : "sube"} tam={16} /></span>
                <span>
                  <span className={`etiqueta ${c.momento === "sesion" ? "info" : "pendiente"}`}>{c.momento === "sesion" ? "En la sesión" : "Nivel que queda"}</span>{" "}
                  {c.texto} <small className="suave">· {fechaCorta(c.creado_en)}</small>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="apr-rejilla">
        <section className="tarjeta" aria-labelledby="apr-estilo-t">
          <h3 id="apr-estilo-t"><Icono nombre="capas" tam={18} /> Por estilo de aprendizaje</h3>
          {h.por_estilo.length === 0 && <p className="suave">Aún no hay sesiones.</p>}
          {h.por_estilo.map((g) => (
            <div key={g.estilo} className="apr-fila">
              <div className="apr-fila-cab"><strong>{nombreEstilo(g.estilo ?? "")}</strong><span className="suave">{g.sesiones} {g.sesiones === 1 ? "sesión" : "sesiones"} · {pct(g.precision)} aciertos</span></div>
              <Barra valor={g.precision} etiqueta={`Aciertos con estilo ${nombreEstilo(g.estilo ?? "")}`} />
            </div>
          ))}
        </section>

        <section className="tarjeta" aria-labelledby="apr-hab-t">
          <h3 id="apr-hab-t"><Icono nombre="libro" tam={18} /> Por actividad</h3>
          {h.por_habilidad.length === 0 && <p className="suave">Aún no hay sesiones.</p>}
          {h.por_habilidad.map((g) => (
            <div key={g.habilidad} className="apr-fila">
              <div className="apr-fila-cab">
                <strong>{nombreHabilidad(g.habilidad ?? "")}</strong>
                <span className="suave">
                  {pct(g.precision)} aciertos
                  {g.tendencia && <> · <Icono nombre={g.tendencia === "sube" ? "sube" : g.tendencia === "baja" ? "baja" : "igual"} tam={14} /> {g.tendencia === "sube" ? "mejora" : g.tendencia === "baja" ? "baja" : "estable"}</>}
                </span>
              </div>
              <Barra valor={g.precision} color="var(--turquesa)" etiqueta={`Aciertos en ${nombreHabilidad(g.habilidad ?? "")}`} />
            </div>
          ))}
        </section>

        <section className="tarjeta" aria-labelledby="apr-emo-t">
          <h3 id="apr-emo-t"><Icono nombre="corazon" tam={18} /> Cómo se sintió</h3>
          {emoTotal === 0 ? (
            <p className="suave">Sin lecturas de la cámara en este período (la cámara es opcional y necesita tu permiso).</p>
          ) : (
            h.emociones.slice(0, 6).map((e) => (
              <div key={e.emocion} className="apr-fila">
                <div className="apr-fila-cab"><strong>{EMOCION[e.emocion] ?? e.emocion}</strong><span className="suave">{pct(e.pct)} del tiempo</span></div>
                <Barra valor={e.pct} color={COLOR_EMO[e.emocion] ?? "var(--suave)"} etiqueta={EMOCION[e.emocion] ?? e.emocion} />
              </div>
            ))
          )}
          <p className="suave apr-nota-pie">La expresión de la cara es una pista, no un diagnóstico. Nunca se guardan imágenes.</p>
        </section>
      </div>

      <Notas h={h} rol={rol} onNota={onNota} onBorrar={onBorrar} idPropio={idPropio} />

      {h.sesiones.length > 0 && (
        <section className="tarjeta" aria-labelledby="apr-ses-t">
          <h3 id="apr-ses-t"><Icono nombre="historial" tam={18} /> Sesión por sesión</h3>
          <div className="apr-tabla-envoltura">
            <table className="apr-tabla">
              <thead>
                <tr><th scope="col">Fecha</th><th scope="col">Actividad</th><th scope="col">Estilo</th><th scope="col">Aciertos</th><th scope="col">Atención</th><th scope="col">Distracciones</th><th scope="col">Emoción</th><th scope="col">El sistema ayudó con</th></tr>
              </thead>
              <tbody>
                {h.sesiones.map((s) => (
                  <tr key={s.id}>
                    <td>{fechaCorta(s.fecha)}{s.franja && <span className="suave"> · {FRANJA[s.franja]}</span>}</td>
                    <td>{nombreHabilidad(s.habilidad)}</td>
                    <td>{nombreEstilo(s.estilo)}</td>
                    <td>{s.correctas}/{s.respondidas}{s.objetivo ? <span className="suave"> de {s.objetivo}</span> : null}</td>
                    <td>{pct(s.atencion)}</td>
                    <td>{s.atencion === null ? "—" : `${s.distracciones ?? 0}${s.pausas ? ` · ${s.pausas} ${s.pausas === 1 ? "pausa" : "pausas"}` : ""}`}</td>
                    <td>{s.emocion_principal ? EMOCION[s.emocion_principal] ?? s.emocion_principal : "—"}</td>
                    <td>{s.adaptaciones.length ? s.adaptaciones.map((a) => ADAPT[a] ?? a).join(", ") : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </article>
  );
}

function Notas({ h, rol, onNota, onBorrar, idPropio }: { h: Historial; rol: "padre" | "especialista"; onNota?: (n: { tipo: string; estilo_sugerido: Estilo | null; texto: string }) => Promise<void>; onBorrar?: (id: string) => Promise<void>; idPropio?: (n: Nota) => boolean }) {
  const [texto, setTexto] = useState("");
  const [tipo, setTipo] = useState(rol === "padre" ? "observacion" : "conclusion");
  const [estilo, setEstilo] = useState<Estilo | "">("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!onNota || texto.trim().length < 3) {
      setError("Escribe al menos 3 letras.");
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      await onNota({ tipo, estilo_sugerido: estilo || null, texto: texto.trim() });
      setTexto("");
      setEstilo("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar. Inténtalo otra vez.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section className="tarjeta" aria-labelledby="apr-notas-t">
      <h3 id="apr-notas-t"><Icono nombre="especialista" tam={18} /> Conclusiones del especialista y de la familia</h3>
      {h.notas.length === 0 && (
        <p className="suave">{rol === "padre" ? "Aún no hay notas. Cuando compartas el reporte con un especialista, sus conclusiones aparecerán aquí." : "Aún no hay notas. Escribe la primera conclusión para la familia."}</p>
      )}
      <ul className="apr-notas">
        {h.notas.map((n) => (
          <li key={n.id} className={`apr-nota ${n.autor_rol}`}>
            <div className="apr-nota-cab">
              <span className={`etiqueta ${n.autor_rol === "especialista" ? "info" : "pendiente"}`}>{n.autor_rol === "especialista" ? "Especialista" : "Familia"}</span>
              <strong>{TIPO_NOTA[n.tipo] ?? n.tipo}</strong>
              {n.estilo_sugerido && <span className="etiqueta si">Sugiere estilo {nombreEstilo(n.estilo_sugerido)}</span>}
              <span className="suave apr-nota-fecha">{fechaCorta(n.creado_en)}{n.autor ? ` · ${n.autor}` : ""}</span>
            </div>
            <p>{n.texto}</p>
            {onBorrar && idPropio?.(n) && (
              <button type="button" className="boton fantasma pequeno" onClick={() => void onBorrar(n.id)}><Icono nombre="basura" tam={15} /> Borrar mi nota</button>
            )}
          </li>
        ))}
      </ul>

      {onNota && (
        <form className="apr-form no-imprimir" onSubmit={enviar} noValidate>
          <div className="apr-form-fila">
            <label>
              <span>Tipo</span>
              <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
                <option value="conclusion">Conclusión</option>
                <option value="recomendacion">Recomendación</option>
                <option value="observacion">Observación</option>
              </select>
            </label>
            <label>
              <span>Estilo que sugieres (opcional)</span>
              <select value={estilo} onChange={(e) => setEstilo(e.target.value as Estilo | "")}>
                <option value="">Ninguno</option>
                {ESTILOS.map((s) => <option key={s.k} value={s.k}>{s.t}</option>)}
              </select>
            </label>
          </div>
          <label className="apr-form-texto">
            <span>{rol === "padre" ? "Tu observación (lo que ves en casa)" : "Tu conclusión para la familia"}</span>
            <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} maxLength={1500} aria-invalid={!!error} aria-describedby={error ? "apr-form-error" : undefined} />
          </label>
          {error && <p className="error" id="apr-form-error" role="alert">{error}</p>}
          <button className="boton" type="submit" disabled={enviando}><Icono nombre="enviar" tam={16} /> {enviando ? "Guardando…" : "Guardar nota"}</button>
        </form>
      )}
    </section>
  );
}
