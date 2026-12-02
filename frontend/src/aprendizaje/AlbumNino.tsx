import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api/cliente";
import { Icono } from "../marca/Iconos";
import Cielo from "../ninos/Cielo";
import { MUNDO_IDS, MUNDO_INFO, urlFoto, useCatalogo } from "./mundos";
import "./aprendizaje.css";

type Carta = { carta: string; rareza: "normal" | "dorada" | "brillante"; veces: number };
const RAREZA = { normal: "", dorada: "Dorada", brillante: "Brillante" } as const;

/** Álbum permanente: las cartas que ganó acertando. Las que faltan se ven como sombras con «?». */
export default function AlbumNino() {
  const { ninoId } = useParams();
  const navegar = useNavigate();
  const cat = useCatalogo();
  const [album, setAlbum] = useState<{ total: number; conseguidas: number; cartas: Carta[] } | null>(null);

  useEffect(() => {
    if (ninoId) void api<{ total: number; conseguidas: number; cartas: Carta[] }>(`/aprendizaje/ninos/${ninoId}/album`).then(setAlbum, () => setAlbum({ total: 0, conseguidas: 0, cartas: [] }));
  }, [ninoId]);

  const tengo = new Map((album?.cartas ?? []).map((c) => [c.carta, c]));
  return (
    <main className="ss" data-testid="album">
      <Cielo red={false} />
      <div className="album">
        <header className="album-cab">
          <button className="boton secundario" onClick={() => navegar(`/jugar/${ninoId}`)}><Icono nombre="atras" tam={18} /> Volver</button>
          <h1>Mi álbum</h1>
          {album && <p className="album-cuenta" role="status">{album.conseguidas} de {album.total} cartas</p>}
        </header>
        {MUNDO_IDS.map((m) => {
          const items = cat?.temas[m]?.items ?? [];
          const del = items.filter((i) => tengo.has(`${m}/${i.clave}`)).length;
          return (
            <section key={m} className="album-mundo" aria-labelledby={`al-${m}`}>
              <h2 id={`al-${m}`} style={{ color: MUNDO_INFO[m].color }}>{MUNDO_INFO[m].nombre} <small>{del} de {items.length}</small></h2>
              <ul className="album-cartas">
                {items.map((i) => {
                  const c = tengo.get(`${m}/${i.clave}`);
                  return (
                    <li key={i.clave} className={`album-carta ${c ? `si ${c.rareza}` : "no"}`}>
                      {c ? <img src={urlFoto(i.src)} alt={i.singular} /> : <span className="album-sombra" aria-label="Carta por descubrir">?</span>}
                      <span className="album-nombre">{c ? i.singular : "¿?"}</span>
                      {c && c.rareza !== "normal" && <span className="album-rareza">{RAREZA[c.rareza]}</span>}
                      {c && c.veces > 1 && <span className="album-veces">×{c.veces}</span>}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        <p className="suave album-pie">Gana cartas acertando en cada mundo. Las <strong>doradas</strong> salen en rachas de 5 y las <strong>brillantes</strong> cuando te concentras mucho.</p>
      </div>
    </main>
  );
}
