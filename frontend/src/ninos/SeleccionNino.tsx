import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api/cliente";
import type { Consentimiento, Nino } from "../api/tipos";
import { camaraPreparada } from "../ia/camara";
import { Icono } from "../marca/Iconos";
import AvisoPin from "../padres/AvisoPin";
import { avatarDe } from "./avatar";
import Cielo from "./Cielo";
import PrepararCamara from "./PrepararCamara";

export default function SeleccionNino() {
  const [ninos, setNinos] = useState<Nino[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pideCamara, setPideCamara] = useState(false);
  const [lista, setLista] = useState(camaraPreparada());
  const [sinCamara, setSinCamara] = useState(false);
  const navegar = useNavigate();

  useEffect(() => {
    api<Nino[]>("/ninos").then(setNinos, (e) => setError(e instanceof Error ? e.message : "Error"));
    api<Consentimiento[]>("/consentimientos").then(
      (c) => setPideCamara(!!c.find((x) => x.tipo === "camara")?.aceptado),
      () => undefined,
    );
  }, []);

  const falta = pideCamara && !lista && !sinCamara;

  return (
    <main className="contenedor inicio-nino">
      <Cielo />
      <AvisoPin />
      <h1>¿Quién va a jugar hoy?</h1>
      <p className="sub">Toca tu nombre para empezar.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {ninos === null && !error && <p>Cargando…</p>}
      {ninos?.length === 0 && (
        <div className="tarjeta" style={{ maxWidth: 560, margin: "0 auto" }}>
          <h2 style={{ marginTop: 0 }}>Todavía no hay perfiles</h2>
          <p className="suave">Un adulto puede crear el primero en la Zona de padres. Toma un minuto.</p>
          <Link className="boton" to="/padres">Ir a la Zona de padres</Link>
        </div>
      )}
      {falta && <PrepararCamara onLista={() => setLista(true)} onSinCamara={() => setSinCamara(true)} />}
      <div className="rejilla-ninos" style={falta ? { opacity: 0.5, pointerEvents: "none" } : undefined} aria-disabled={falta}>
        {ninos?.map((n, i) => {
          const a = avatarDe(n.id);
          return (
            <button key={n.id} className="nino" style={{ animationDelay: `${i * 70}ms`, ["--nino-tinta" as string]: a.tinta }} onClick={() => navegar(`/jugar/${n.id}`)}>
              <span className="avatar" aria-hidden="true" style={{ background: a.fondo }}>
                <Icono nombre={a.ico} tam={46} grosor={2} />
              </span>
              <span className="nino-nombre">{n.nombre}</span>
              <span className="nino-jugar" aria-hidden="true"><Icono nombre="jugar" tam={14} relleno /> Jugar</span>
            </button>
          );
        })}
      </div>
      {ninos && ninos.length > 0 && (
        <p className="suave" style={{ marginTop: 48, fontSize: "0.95rem" }}>¿Eres mamá, papá o tutor? <Link to="/padres">Entra a la Zona de padres</Link></p>
      )}
    </main>
  );
}
