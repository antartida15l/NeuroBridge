import { useEffect, useState } from "react";
import { api } from "../api/cliente";
import { Icono } from "../marca/Iconos";
import { expresion, porcentaje } from "../supervision/etiquetas";
import VisorRemoto from "../supervision/VisorRemoto";

type Tarjeta = {
  nino_id: string;
  nombre: string;
  jugando: boolean;
  habilidad: string | null;
  hace_s: number | null;
  estado: { atencion: number | null; emocion: string | null; rostro: boolean | null; puntos: number; hechos: number | null; total: number | null; camara: boolean } | null;
  avisos_recientes: number;
  ultimo_aviso: string | null;
};
const HABILIDAD: Record<string, string> = { matematica_suma: "Sumas", matematica_resta: "Restas", lectura_silabas: "Sílabas", lectura_comprension: "Lectura" };

/**
 * Modo aula: todos los niños cuyo monitoreo en vivo activó su familia, en un solo panel.
 * Primero los que necesitan atención. Desde cada tarjeta se abre la cámara para ayudarle.
 */
export default function ModoAula() {
  const [lista, setLista] = useState<Tarjeta[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viendo, setViendo] = useState<Tarjeta | null>(null);

  useEffect(() => {
    let activo = true;
    const cargar = () => api<Tarjeta[]>("/especialista/monitoreo/aula").then(
      (l) => activo && (setLista(l), setError(null)),
      () => activo && setError("No se pudo actualizar. Se reintenta solo."),
    );
    void cargar();
    const h = window.setInterval(cargar, 5000);
    return () => {
      activo = false;
      window.clearInterval(h);
    };
  }, []);

  const jugando = lista?.filter((t) => t.jugando).length ?? 0;
  return (
    <section className="aula" data-testid="modo-aula">
      <div className="pagina-cab">
        <h2>Modo aula</h2>
        <p>{lista ? `${jugando} de ${lista.length} jugando ahora.` : "Cargando…"} Solo aparecen los niños cuya familia activó el monitoreo en vivo. Se actualiza cada 5 segundos.</p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {lista && lista.length === 0 && (
        <div className="tarjeta"><p className="suave">Ninguna familia activó todavía el monitoreo en vivo para ti.</p></div>
      )}
      <ul className="aula-rejilla">
        {lista?.map((t) => {
          const e = t.estado;
          const atencion = e?.rostro ? e.atencion : null;
          return (
            <li key={t.nino_id} className={`aula-tarjeta ${t.avisos_recientes > 0 ? "atender" : ""} ${t.jugando ? "" : "inactivo"}`} data-testid="aula-tarjeta">
              <div className="aula-cab">
                <strong>{t.nombre}</strong>
                <span className={`etiqueta ${t.jugando ? "si" : ""}`}>{t.jugando ? "Jugando" : "Sin jugar"}</span>
              </div>
              {t.jugando && (
                <>
                  <small>{HABILIDAD[t.habilidad ?? ""] ?? "—"} · {e?.total ? `${Math.min((e.hechos ?? 0) + 1, e.total)} de ${e.total}` : "—"}</small>
                  <div className="aula-medidor">
                    <meter min={0} max={1} low={0.45} high={0.7} optimum={1} value={atencion ?? 0} aria-label={`Atención de ${t.nombre}`} />
                    <span>{atencion === null ? "—" : porcentaje(atencion)}</span>
                  </div>
                  <small>Expresión: {e?.rostro ? expresion(e.emocion) : "—"}</small>
                </>
              )}
              {t.ultimo_aviso && <p className="aula-aviso" role="status"><Icono nombre="campana" tam={14} /> {t.ultimo_aviso}</p>}
              <button className="boton pequeno" disabled={!t.jugando || !e?.camara} onClick={() => setViendo(t)}>
                <Icono nombre="video" tam={15} /> Ver y ayudar
              </button>
            </li>
          );
        })}
      </ul>
      {viendo && <VisorRemoto ninoId={viendo.nino_id} nombre={viendo.nombre} quien="especialista" onCerrar={() => setViendo(null)} />}
    </section>
  );
}
