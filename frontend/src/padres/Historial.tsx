import { useEffect, useState } from "react";
import { api } from "../api/cliente";
import type { Nino, Observacion, Sesion } from "../api/tipos";
import { Icono } from "../marca/Iconos";
import { fechaHora, nombreHabilidad } from "../reportes/etiquetas";
import DetalleSesion from "../emociones/DetalleSesion";
import ElegirNino from "./ElegirNino";

interface Dominio {
  habilidades: Record<string, { nivel: number; dominio: number; racha: number; muestras: number }>;
}

export default function Historial() {
  const [ninos, setNinos] = useState<Nino[]>([]);
  const [ninoId, setNinoId] = useState("");
  const [sesiones, setSesiones] = useState<Sesion[]>([]);
  const [dominio, setDominio] = useState<Dominio | null>(null);
  const [obs, setObs] = useState<{ id: string; lista: Observacion[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Nino[]>("/ninos").then((n) => {
      setNinos(n);
      if (n[0]) setNinoId(n[0].id);
    }, (e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!ninoId) return;
    setObs(null);
    Promise.all([api<Sesion[]>(`/sesiones?nino_id=${ninoId}`), api<Dominio>(`/dominio/${ninoId}`)]).then(
      ([s, d]) => {
        setSesiones(s);
        setDominio(d);
      },
      (e) => setError(e.message),
    );
  }, [ninoId]);

  // Una sesión sin terminar y sin respuestas es una pestaña cerrada a medias: no aporta nada al historial.
  const DOS_HORAS = 2 * 60 * 60 * 1000;
  const visibles = sesiones.filter((s) =>
    s.fin ? Number(s.kpi.respondidas ?? 0) > 0 : Date.now() - new Date(s.inicio).getTime() < DOS_HORAS);
  const ocultas = sesiones.length - visibles.length;

  async function verObservaciones(id: string) {
    setObs({ id, lista: await api<Observacion[]>(`/sesiones/${id}/observaciones`) });
  }

  return (
    <section>
      <div className="pagina-cab">
        <h2>Historial</h2>
        <p>Todas sus sesiones, una por una, y lo que observó la cámara en cada una.</p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {ninos.length === 0 ? (
        <p className="suave">Primero crea un perfil.</p>
      ) : (
        <>
          <ElegirNino ninos={ninos} valor={ninoId} cambiar={setNinoId} />

          {dominio && Object.keys(dominio.habilidades).length > 0 && (
            <div className="hist-niveles">
              {Object.entries(dominio.habilidades).map(([h, d]) => (
                <div key={h} className="hist-nivel">
                  <strong>{nombreHabilidad(h)}</strong>
                  <span className="rep-estrellas" role="img" aria-label={`Nivel ${d.nivel} de 3`}>
                    {[1, 2, 3].map((n) => <Icono key={n} nombre="estrella" tam={15} relleno={n <= d.nivel} className={n <= d.nivel ? "llena" : ""} />)}
                  </span>
                  <div className="rep-barra" aria-hidden="true"><span style={{ width: `${Math.round(d.dominio * 100)}%` }} /></div>
                  <small>Dominio {Math.round(d.dominio * 100)} %</small>
                </div>
              ))}
            </div>
          )}

          {visibles.length === 0 ? (
            <div className="vacio">
              <Icono nombre="historial" tam={28} />
              <p>Todavía no hay sesiones.</p>
              <span>Aparecerán aquí cuando juegue la primera vez.</span>
            </div>
          ) : (
            <div className="tabla-scroll">
              <table className="tabla-historial tabla-bonita">
                <thead>
                  <tr><th>Fecha</th><th>Actividad</th><th>Aciertos</th><th>Nota</th><th><span className="solo-lectores">Detalle</span></th></tr>
                </thead>
                <tbody>
                  {visibles.map((s) => (
                    <tr key={s.id} className={obs?.id === s.id ? "seleccionada" : undefined}>
                      <td data-etq="Fecha">{fechaHora(s.inicio)}</td>
                      <td data-etq="Actividad">{nombreHabilidad(s.ajustes.habilidad)}</td>
                      <td data-etq="Aciertos">{s.fin ? (<span className="aciertos">{Number(s.kpi?.correctas ?? 0)}/{Number(s.kpi?.respondidas ?? 0)}</span>) : (<span className="etiqueta info">en curso</span>)}</td>
                     
                      <td data-etq="Nota"><b>{s.nota ?? "—"}</b></td>
                      <td className="celda-accion">{s.fin && <button className="boton secundario pequeno" aria-label={`Ver observaciones de la sesión del ${fechaHora(s.inicio)}`} onClick={() => verObservaciones(s.id)}><Icono nombre="ojo" tam={15} /> Ver</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {ocultas > 0 && (
            <p className="suave" style={{ fontSize: "0.88rem" }}>
              No se muestran {ocultas} {ocultas === 1 ? "sesión interrumpida" : "sesiones interrumpidas"} (se abrieron pero no se jugaron).
            </p>
          )}

          {obs && (
            <div className="tarjeta hist-obs" role="region" aria-label="Observaciones de la sesión">
              <div className="hist-obs-cab">
                <h3 style={{ margin: 0 }}>Cómo estuvo en esta sesión</h3>
                <button className="boton fantasma pequeno icono-solo" onClick={() => setObs(null)} aria-label="Cerrar observaciones"><Icono nombre="x" tam={18} /></button>
              </div>
              <DetalleSesion sesionId={obs.id} />
              {obs.lista.length > 0 && <h4 className="ds-sub">Lo que observó el sistema</h4>}
              {obs.lista.length === 0 ? null : (
                <ul className="rep-recs">
                  {obs.lista.map((o, i) => (
                    <li key={i} className={o.nivel === "atencion" ? "sugerencia" : "suave"}>
                      <Icono nombre={o.nivel === "atencion" ? "ojo" : "info"} tam={18} />
                      <span>{o.texto}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
