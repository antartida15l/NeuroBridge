import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api/cliente";
import type { Nino } from "../api/tipos";
import { leerAjustes } from "../audio/ajustes";
import { ajusteNino, cargarPreferencias } from "../avisos/preferencias";
import { callarVoz, decir, precargarVoz } from "../audio/voz";
import { HABILIDADES } from "../config";
import { Icono, type NombreIcono } from "../marca/Iconos";
import { avatarDe } from "./avatar";
import Cielo from "./Cielo";
import CineMundos from "../aprendizaje/CineMundos";
import Mascota from "../aprendizaje/Mascota";
import { MUNDO_IDS, type MundoId } from "../aprendizaje/mundosDatos";
import type { EstadoCompanero } from "../aprendizaje/mundos";

const ESTILO: Record<string, { ico: NombreIcono; color: string; pista: string }> = {
  matematica_suma: { ico: "suma", color: "linear-gradient(150deg,#4d7bff 0%,#2f5bea 100%)", pista: "Juntar números" },
  matematica_resta: { ico: "resta", color: "linear-gradient(150deg,#a993ff 0%,#7254f5 100%)", pista: "Quitar y ver cuánto queda" },
  lectura_silabas: { ico: "letras", color: "linear-gradient(150deg,#33d1bf 0%,#0d9c8e 100%)", pista: "Armar palabras" },
  lectura_comprension: { ico: "libro", color: "linear-gradient(150deg,#ffc24f 0%,#f58a1f 100%)", pista: "Leer y entender" },
};

type Dominio = Record<string, { nivel?: number } | undefined>;

/** El niño elige qué practicar. Grande, claro y con su nivel visible (sin notas). */
export default function ElegirActividad() {
  const { ninoId } = useParams();
  const navegar = useNavigate();
  const [nino, setNino] = useState<Nino | null>(null);
  const [mundos, setMundos] = useState<MundoId[]>([]);
  const [companero, setCompanero] = useState<EstadoCompanero | null>(null);

  // La voz natural se prepara mientras el niño elige (así la primera frase de la sesión sale enseguida)
  useEffect(() => { void precargarVoz(); }, []);

  // Mundos que la familia permite (para el cine) y el compañero del niño (para saludarlo)
  useEffect(() => {
    if (!ninoId) return;
    let vivo = true;
    void cargarPreferencias().then((p) => {
      const permitidos = (ajusteNino(p, ninoId).mundos ?? []) as MundoId[];
      if (vivo) setMundos(permitidos.length ? MUNDO_IDS.filter((m) => permitidos.includes(m)) : MUNDO_IDS);
    }).catch(() => vivo && setMundos(MUNDO_IDS));
    api<EstadoCompanero>(`/aprendizaje/ninos/${ninoId}/companero`).then((c) => vivo && setCompanero(c.permitido && c.animal ? c : null), () => undefined);
    return () => { vivo = false; };
  }, [ninoId]);

  useEffect(() => {
    api<Nino[]>("/ninos").then((l) => setNino(l.find((n) => n.id === ninoId) ?? null), () => undefined);
  }, [ninoId]);

  // Saludo en voz alta: si el adulto lo activó en Audio o marcó «Aún no lee» para este niño en Avisos.
  // Si aún no lee, también le dice qué puede elegir.
  useEffect(() => {
    if (!nino) return;
    let t: number | undefined;
    let vivo = true;
    void cargarPreferencias().then((p) => {
      const noLee = ajusteNino(p, nino.id).leer_en_voz;
      if (!vivo || !(leerAjustes().leerAutomatico || noLee)) return;
      const textos = [`Hola, ${nino.nombre}.`, "¿Qué quieres practicar hoy?"];
      if (noLee) textos.push(`Puedes elegir: ${HABILIDADES.map((h) => h.nombre).join(", ")}. Toca el dibujo que quieras.`);
      t = window.setTimeout(() => void decir(textos), 300);
    });
    return () => {
      vivo = false;
      window.clearTimeout(t);
      callarVoz();
    };
  }, [nino]);

  const dominio = (nino?.dominio ?? {}) as Dominio;
  const avatar = ninoId ? avatarDe(ninoId) : null;
  return (
    <main className="contenedor actividades">
      <Cielo />
      <Link to="/" className="volver"><Icono nombre="atras" tam={18} /> Cambiar de jugador</Link>
      <div className="actividades-cab">
        {companero?.animal ? (
          <span className="actividades-masc" data-testid="saludo-companero">
            <Mascota animal={companero.animal} etapa={companero.etapa} estado="feliz" tam={104} />
            <span className="comp-globo feliz estatico">¡Hola! Soy {companero.nombre}</span>
          </span>
        ) : avatar && (
          <span className="actividades-avatar" aria-hidden="true" style={{ background: avatar.fondo }}>
            <Icono nombre={avatar.ico} tam={34} />
          </span>
        )}
        <h1>{nino ? `¡Hola, ${nino.nombre}!` : "¡Hola!"}</h1>
        <p>¿Qué quieres practicar hoy?</p>
        <Link to={`/album/${ninoId}`} className="boton secundario album-boton" data-testid="ir-album"><Icono nombre="estrella" tam={18} relleno /> Mi álbum</Link>
      </div>
      <div className="rejilla-act">
        {HABILIDADES.map((h, i) => {
          const e = ESTILO[h.id] ?? { ico: "estrella" as NombreIcono, color: "linear-gradient(150deg,#4d7bff,#2f5bea)", pista: "" };
          const nivel = Math.max(1, Math.min(3, dominio[h.id]?.nivel ?? 1));
          return (
            <button key={h.id} className="actividad" style={{ animationDelay: `${i * 70}ms`, background: e.color }} onClick={() => navegar(`/sesion/${ninoId}?h=${h.id}`)}>
              <span className="act-fondo" aria-hidden="true"><Icono nombre={e.ico} tam={180} grosor={1.4} /></span>
              <span className="act-ico" aria-hidden="true"><Icono nombre={e.ico} tam={36} grosor={2.4} /></span>
              <span className="act-texto">
                <span className="act-nombre">{h.nombre}</span>
                {e.pista && <span className="act-pista">{e.pista}</span>}
              </span>
              <span className="act-pie">
                <span className="act-estrellas" role="img" aria-label={`Nivel ${nivel} de 3`}>
                  {[1, 2, 3].map((n) => <Icono key={n} nombre="estrella" tam={20} relleno={n <= nivel} grosor={2} className={n <= nivel ? "llena" : ""} />)}
                </span>
                <span className="act-play" aria-hidden="true"><Icono nombre="jugar" tam={20} relleno /></span>
              </span>
            </button>
          );
        })}
      </div>
      <CineMundos mundos={mundos} decir={(t) => void decir(t, true)} />
    </main>
  );
}
