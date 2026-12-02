import { useCallback, useEffect, useState } from "react";
import { api } from "../api/cliente";
import type { Nino } from "../api/tipos";
import { usePreferenciasAvisos, AJUSTE_NINO_INICIAL } from "../avisos/preferencias";
import { Patito, Palma } from "../aprendizaje/Dibujos";
import { ESTILOS, type Estilo } from "../aprendizaje/escenas";
import { MODOS } from "../aprendizaje/niveles";
import ExperienciaNino from "./ExperienciaNino";
import Metas, { PlanesFamilia } from "./Metas";
import InformeColegio from "./InformeColegio";
import VistaAprendizaje, { type Historial } from "../aprendizaje/VistaAprendizaje";
import { Icono } from "../marca/Iconos";
import Cargando from "../marca/Cargando";
import ElegirNino from "./ElegirNino";

const PERIODOS = [
  { dias: 30, texto: "30 días" },
  { dias: 90, texto: "90 días" },
  { dias: 365, texto: "Un año" },
];

const preguntasPorEdad = (edad: number) => (edad <= 4 ? 5 : edad <= 6 ? 6 : edad === 7 ? 8 : 10);

function FiguraEstilo({ k }: { k: Estilo }) {
  if (k === "visual") return <Patito tam={30} />;
  if (k === "movimiento") return <Palma tam={30} />;
  return <Icono nombre={k === "auditivo" ? "audio" : k === "lectoescritura" ? "documento" : "capas"} tam={20} />;
}

/** Zona de padres: cómo aprende mejor cada niño y su historial de aprendizaje, con conclusiones. */
export default function Aprendizaje() {
  const [ninos, setNinos] = useState<Nino[] | null>(null);
  const [ninoId, setNinoId] = useState("");
  const [dias, setDias] = useState(90);
  const [h, setH] = useState<Historial | null>(null);
  const [informe, setInforme] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [estado, setEstado] = useState("");
  const { pref, listo, guardar } = usePreferenciasAvisos();

  useEffect(() => {
    api<Nino[]>("/ninos").then((n) => {
      setNinos(n);
      if (n[0]) setNinoId(n[0].id);
    }, (e) => setError(e.message));
  }, []);

  const cargar = useCallback(() => {
    if (!ninoId) return;
    setError(null);
    setCargando(true);
    api<Historial>(`/aprendizaje/ninos/${ninoId}?dias=${dias}`, { zona: true })
      .then(setH, (e) => setError(e.message))
      .finally(() => setCargando(false));
  }, [ninoId, dias]);
  useEffect(cargar, [cargar]);

  const nino = ninos?.find((n) => n.id === ninoId);
  const actual = { ...AJUSTE_NINO_INICIAL, ...(pref.ninos?.[ninoId] ?? {}) };
  const estilo: Estilo = actual.estilo;

  const guardarNino = async (cambio: Partial<typeof actual>, ok: string) => {
    if (!ninoId) return;
    setEstado("Guardando…");
    try {
      await guardar({ ...pref, ninos: { ...pref.ninos, [ninoId]: { ...actual, ...cambio } } });
      setEstado(ok);
      cargar();
    } catch (e) {
      setEstado(e instanceof Error ? `No se pudo guardar: ${e.message}` : "No se pudo guardar.");
    }
  };
  const elegirEstilo = (k: Estilo) => {
    if (k === estilo && !actual.estilo_auto) return;
    void guardarNino({ estilo: k, estilo_auto: false }, `Listo: la próxima sesión será con el estilo ${ESTILOS.find((e) => e.k === k)?.t.toLowerCase()}.`);
  };

  return (
    <section data-testid="aprendizaje">
      <div className="pagina-cab no-imprimir">
        <h2>Aprendizaje</h2>
        <p>Elige cómo aprende mejor cada niño y mira su historial: qué estilo le funciona, cómo se sintió y las conclusiones del especialista.</p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {ninos?.length === 0 && <p className="suave">Primero crea un perfil.</p>}

      {ninos && ninos.length > 0 && (
        <>
          <div className="filtros-rep no-imprimir">
            <ElegirNino ninos={ninos} valor={ninoId} cambiar={setNinoId} />
            <div className="segmento" role="radiogroup" aria-label="Período">
              {PERIODOS.map((p) => (
                <button key={p.dias} type="button" role="radio" aria-checked={dias === p.dias} className={dias === p.dias ? "activo" : ""} onClick={() => setDias(p.dias)}>{p.texto}</button>
              ))}
            </div>
            <button className="boton translucido icono-solo" aria-label="Imprimir o guardar como PDF" title="Imprimir o guardar como PDF" onClick={() => window.print()}>
              <Icono nombre="documento" tam={18} />
            </button>
            <button className="boton secundario pequeno" disabled={!h || !nino} onClick={() => setInforme(true)} data-testid="abrir-informe">
              <Icono nombre="reporte" tam={16} /> Informe para el colegio
            </button>
          </div>
          {informe && h && nino && <InformeColegio h={h} nombre={nino.nombre} edad={nino.edad} onCerrar={() => setInforme(false)} />}

          {nino && (
            <div className="no-imprimir">
              <PlanesFamilia ninoId={nino.id} />
              <h3 className="av-titulo">¿Cómo aprende mejor {nino.nombre}?</h3>
              <p className="suave" style={{ marginTop: -6 }}>
                Con {nino.edad} años, cada sesión tiene hasta {preguntasPorEdad(nino.edad)} preguntas. Si le cuesta, se frustra o se distrae, el sistema se adapta solo (dibujos, voz, pistas o pausas) y lo verás en el historial.
              </p>
              <label className="estilo-auto" style={{ margin: "4px 0 10px" }}>
                <input type="checkbox" checked={actual.estilo_auto} disabled={!listo} data-testid="estilo-auto"
                  onChange={(e) => void guardarNino({ estilo_auto: e.target.checked }, e.target.checked ? "Listo: el sistema elegirá el estilo según cómo le va." : "Listo: se usará el estilo que elijas.")} />
                <span><strong>Que el sistema elija el estilo.</strong> Prueba los estilos que suelen ayudar a niños como {nino.nombre}, compara sus aciertos, atención y cómo se siente, y se queda con el que mejor le funciona. Lo revisa en cada sesión.</span>
              </label>
              <div className="apr-estilos" role="radiogroup" aria-label={`Estilo de aprendizaje de ${nino.nombre}`}>
                {ESTILOS.map((e) => (
                  <button key={e.k} type="button" role="radio" aria-checked={!actual.estilo_auto && estilo === e.k} className="apr-estilo" disabled={!listo} onClick={() => void elegirEstilo(e.k)} data-testid={`estilo-${e.k}`}>
                    <strong><span className="apr-estilo-fig" aria-hidden="true"><FiguraEstilo k={e.k} /></span>{e.t}</strong>
                    <span>{e.d}</span>
                    <span className="apr-modo"><Icono nombre={MODOS[e.k].icono} tam={14} /> {nino.nombre} lo verá como «{MODOS[e.k].titulo}»</span>
                  </button>
                ))}
              </div>
              <details className="apr-detalle">
                <summary>Qué cambia en la sesión con cada estilo</summary>
                <dl>
                  {ESTILOS.map((e) => (
                    <div key={e.k}>
                      <dt>{e.t}</dt>
                      <dd><ul>{e.incluye.map((x) => <li key={x}>{x}</li>)}</ul></dd>
                    </div>
                  ))}
                </dl>
              </details>
              <ExperienciaNino ninoId={nino.id} nombre={nino.nombre} actual={actual} listo={listo} guardar={(c, ok) => void guardarNino(c, ok)} />
              <Metas ninoId={nino.id} nombre={nino.nombre} />
              <p className="apr-estado suave" role="status">{estado}</p>
              {h?.proxima && (
                <div className="apr-proxima" data-testid="proxima-sesion">
                  <strong><Icono nombre="chispa" tam={16} /> Próxima sesión: estilo {ESTILOS.find((e) => e.k === h.proxima?.estilo)?.t.toLowerCase()}, {h.proxima.preguntas} preguntas</strong>
                  <span>{h.proxima.estilo_origen === "automatico" ? h.proxima.recomendacion.motivo : `Lo elegiste tú. ${h.proxima.recomendacion.estilo !== h.proxima.estilo ? `Según sus sesiones, el sistema sugiere el estilo ${ESTILOS.find((e) => e.k === h.proxima?.recomendacion.estilo)?.t.toLowerCase()}. ${h.proxima.recomendacion.motivo}` : ""}`}</span>
                  <span>{h.proxima.motivo} El nivel de cada actividad sube o baja solo según sus aciertos.</span>
                </div>
              )}
            </div>
          )}

          <h3 className="av-titulo">Historial de aprendizaje{nino ? ` de ${nino.nombre}` : ""}</h3>
          {cargando && !h && <Cargando variante="tarjetas" cuantas={4} texto="Preparando el historial…" />}
          <div className={cargando ? "cargando-suave" : undefined} aria-busy={cargando}>
            {h && (
              <VistaAprendizaje
                h={h}
                rol="padre"
                idPropio={(n) => n.autor_rol === "padre"}
                onNota={async (n) => {
                  await api(`/aprendizaje/ninos/${ninoId}/notas`, { cuerpo: n, zona: true });
                  cargar();
                }}
                onBorrar={async (id) => {
                  await api(`/aprendizaje/ninos/${ninoId}/notas/${id}`, { metodo: "DELETE", zona: true });
                  cargar();
                }}
              />
            )}
          </div>
        </>
      )}
    </section>
  );
}
