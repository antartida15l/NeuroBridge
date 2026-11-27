import { useEffect, useState } from "react";
import { api } from "../api/cliente";
import type { Nino, Reporte } from "../api/tipos";
import EmocionesNino from "../emociones/EmocionesNino";
import VistaReporte from "../reportes/VistaReporte";
import ElegirNino from "./ElegirNino";
import Cargando from "../marca/Cargando";

const PERIODOS = [
  { dias: 7, texto: "Semana" },
  { dias: 30, texto: "30 días" },
  { dias: 90, texto: "90 días" },
];

export default function ReportePadre() {
  const [ninos, setNinos] = useState<Nino[] | null>(null);
  const [ninoId, setNinoId] = useState("");
  const [dias, setDias] = useState(30);
  const [reporte, setReporte] = useState<Reporte | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Nino[]>("/ninos").then((n) => {
      setNinos(n);
      if (n[0]) setNinoId(n[0].id);
    }, (e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!ninoId) return;
    setError(null);
    setCargando(true);
    api<Reporte>(`/reportes/${ninoId}?dias=${dias}`).then(setReporte, (e) => setError(e.message)).finally(() => setCargando(false));
  }, [ninoId, dias]);

  return (
    <section>
      <div className="pagina-cab no-imprimir">
        <h2>Reporte</h2>
        <p>Cómo le va en cada habilidad y cómo estuvo su atención. Puedes imprimirlo o guardarlo como PDF.</p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {ninos?.length === 0 && <p className="suave">Primero crea un perfil.</p>}
      {ninos && ninos.length > 0 && (
        <div className="filtros-rep no-imprimir">
          <ElegirNino ninos={ninos} valor={ninoId} cambiar={setNinoId} />
          <div className="segmento" role="radiogroup" aria-label="Período">
            {PERIODOS.map((p) => (
              <button key={p.dias} type="button" role="radio" aria-checked={dias === p.dias} className={dias === p.dias ? "activo" : ""} onClick={() => setDias(p.dias)}>{p.texto}</button>
            ))}
          </div>
        </div>
      )}
      {cargando && !reporte && <Cargando variante="tarjetas" cuantas={5} texto="Preparando el reporte…" />}
      <div className={cargando ? "cargando-suave" : undefined} aria-busy={cargando}>{reporte && <VistaReporte r={reporte} ninoId={ninoId} />}</div>
      {reporte && ninoId && <EmocionesNino ninoId={ninoId} dias={dias} />}
    </section>
  );
}
