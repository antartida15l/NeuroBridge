import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api/cliente";
import type { Nino } from "../api/tipos";
import { leerAjustes } from "../audio/ajustes";
import { callarVoz, decir } from "../audio/voz";
import { HABILIDADES } from "../config";
import { Icono, type NombreIcono } from "../marca/Iconos";

const ESTILO: Record<string, { ico: NombreIcono; color: string }> = {
  matematica_suma: { ico: "suma", color: "linear-gradient(145deg,#3d6cf2,#2f5bea)" },
  matematica_resta: { ico: "resta", color: "linear-gradient(145deg,#9a80ff,#7c5cfa)" },
  lectura_silabas: { ico: "letras", color: "linear-gradient(145deg,#2ccab9,#12b5a6)" },
  lectura_comprension: { ico: "libro", color: "linear-gradient(145deg,#ffbe4d,#ff9a2e)" },
};

type Dominio = Record<string, { nivel?: number } | undefined>;

/** El niño elige qué practicar. Grande, claro y con su nivel visible (sin notas). */
export default function ElegirActividad() {
  const { ninoId } = useParams();
  const navegar = useNavigate();
  const [nino, setNino] = useState<Nino | null>(null);

  useEffect(() => {
    api<Nino[]>("/ninos").then((l) => setNino(l.find((n) => n.id === ninoId) ?? null), () => undefined);
  }, [ninoId]);

  // Saludo en voz alta (lo controla el adulto en Zona de padres → Audio)
  useEffect(() => {
    if (!nino || !leerAjustes().leerAutomatico) return;
    const t = window.setTimeout(() => void decir([`Hola, ${nino.nombre}.`, "¿Qué quieres practicar hoy?"]), 300);
    return () => {
      window.clearTimeout(t);
      callarVoz();
    };
  }, [nino]);

  const dominio = (nino?.dominio ?? {}) as Dominio;
  return (
    <main className="contenedor actividades">
      <Link to="/" className="volver"><Icono nombre="atras" tam={18} /> Cambiar de jugador</Link>
      <div className="actividades-cab">
        <h1>{nino ? `¡Hola, ${nino.nombre}!` : "¡Hola!"}</h1>
        <p>¿Qué quieres practicar hoy?</p>
      </div>
      <div className="rejilla-act">
        {HABILIDADES.map((h, i) => {
          const e = ESTILO[h.id] ?? { ico: "estrella" as NombreIcono, color: "var(--primario)" };
          const nivel = Math.max(1, Math.min(3, dominio[h.id]?.nivel ?? 1));
          return (
            <button key={h.id} className="actividad" style={{ animationDelay: `${i * 70}ms` }} onClick={() => navegar(`/sesion/${ninoId}?h=${h.id}`)}>
              <span className="act-ico" style={{ background: e.color }}><Icono nombre={e.ico} tam={34} grosor={2.4} /></span>
              {h.nombre}
              <span style={{ display: "grid", gap: 6 }}>
                <span className="act-niveles" aria-hidden="true">{[1, 2, 3].map((n) => <i key={n} className={n <= nivel ? "lleno" : ""} />)}</span>
                <span className="act-nivel-texto">Nivel {nivel}</span>
              </span>
            </button>
          );
        })}
      </div>
    </main>
  );
}
