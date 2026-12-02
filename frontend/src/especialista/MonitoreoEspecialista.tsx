import { useEffect, useState } from "react";
import { ApiError, api } from "../api/cliente";
import { Icono } from "../marca/Iconos";
import { expresion, porcentaje } from "../supervision/etiquetas";
import VisorRemoto from "../supervision/VisorRemoto";

type Vivo = {
  nino_id: string;
  nombre: string;
  jugando: boolean;
  habilidad: string | null;
  hace_s: number | null;
  estado: { atencion: number | null; emocion: string | null; rostro: boolean | null; puntos: number; hechos: number | null; total: number | null; camara: boolean } | null;
  alertas: { motivo: string; accion: string; texto: string; hace_s: number }[];
};

const HABILIDAD: Record<string, string> = { matematica_suma: "Sumas", matematica_resta: "Restas", lectura_silabas: "Sílabas", lectura_comprension: "Lectura" };
const hace = (s: number) => (s < 60 ? `hace ${s} s` : `hace ${Math.round(s / 60)} min`);

/** Monitoreo en vivo: lo mismo que ve la familia, solo si ella lo activó para este acceso. */
export default function MonitoreoEspecialista({ ninoId, nombre, permitido }: { ninoId: string; nombre: string; permitido: boolean }) {
  const [vivo, setVivo] = useState<Vivo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viendo, setViendo] = useState(false);

  useEffect(() => {
    if (!permitido) return;
    let activo = true;
    const cargar = () =>
      api<Vivo>(`/especialista/monitoreo/ninos/${ninoId}`).then(
        (v) => activo && (setVivo(v), setError(null)),
        (e) => activo && setError(e instanceof ApiError && e.status === 404 ? "La familia apagó el monitoreo en vivo o el acceso terminó." : "No se pudo consultar el estado. Se reintenta solo."),
      );
    void cargar();
    const h = window.setInterval(cargar, 5000);
    return () => {
      activo = false;
      window.clearInterval(h);
    };
  }, [ninoId, permitido]);

  if (!permitido) {
    return (
      <div className="tarjeta" data-testid="monitoreo-sin-permiso">
        <h3><Icono nombre="candado" tam={18} /> Monitoreo en vivo desactivado</h3>
        <p className="suave">La familia de {nombre} no activó el monitoreo en vivo para tu acceso. Puedes pedírselo desde la conversación; ella decide y lo puede apagar cuando quiera.</p>
      </div>
    );
  }

  const e = vivo?.estado;
  const atencion = e?.rostro ? e.atencion : null;
  return (
    <div className="mon" data-testid="monitoreo">
      {error && <p className="error" role="alert">{error}</p>}
      <div className="tarjeta">
        <div className="fila" style={{ justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
          <h3 style={{ margin: 0 }}>
            {vivo?.jugando ? <><span className="rv-punto" aria-hidden="true" /> Jugando ahora</> : <><Icono nombre="pausa" tam={18} /> No está jugando</>}
          </h3>
          <button className="boton" disabled={!vivo?.jugando || !e?.camara} onClick={() => setViendo(true)} data-testid="mon-ver-camara"
            title={!e?.camara ? "Solo con la cámara activada y los permisos de la familia" : undefined}>
            <Icono nombre="video" tam={18} /> Ver cámara y ayudar
          </button>
        </div>
        {vivo?.jugando && (
          <dl className="mon-datos">
            <div><dt>Actividad</dt><dd>{HABILIDAD[vivo.habilidad ?? ""] ?? "—"}</dd></div>
            <div><dt>Ejercicio</dt><dd>{e?.total ? `${Math.min((e.hechos ?? 0) + 1, e.total)} de ${e.total}` : "—"}</dd></div>
            <div><dt>Atención</dt><dd>{atencion === null ? "—" : porcentaje(atencion)}</dd></div>
            <div><dt>Expresión</dt><dd>{e?.rostro ? expresion(e.emocion) : "—"}</dd></div>
            <div><dt>Estrellas</dt><dd>{e?.puntos ?? 0}</dd></div>
            <div><dt>Actualizado</dt><dd>{vivo.hace_s === null ? "—" : hace(vivo.hace_s)}</dd></div>
          </dl>
        )}
        <p className="suave" style={{ fontSize: "0.85rem", marginBottom: 0 }}>
          <Icono nombre="candado" tam={14} /> La familia ve en su registro cuándo miraste y qué ayudas enviaste. Atención y expresión son estimaciones, no diagnósticos.
        </p>
      </div>
      {vivo?.jugando && (
        <div className="tarjeta">
          <h3>Avisos de esta sesión</h3>
          {vivo.alertas.length === 0 ? <p className="suave">Sin avisos por ahora.</p> : (
            <ul className="mon-alertas">
              {vivo.alertas.map((a, i) => <li key={i}><span>{a.texto}</span><small className="suave">{hace(a.hace_s)}</small></li>)}
            </ul>
          )}
        </div>
      )}
      {viendo && <VisorRemoto ninoId={ninoId} nombre={nombre} quien="especialista" onCerrar={() => setViendo(false)} />}
    </div>
  );
}
