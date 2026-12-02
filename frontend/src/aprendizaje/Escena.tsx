import { useEffect, useState } from "react";
import { Icono } from "../marca/Iconos";
import { Dibujo, Estallido, Figura, Palma, Patito } from "./Dibujos";
import { COLORES, LIMITE_PATITOS, numeroEnPalabra, TEMAS, type Escena as TEscena, type Tema } from "./escenas";
import { urlFoto, type ItemFoto } from "./mundos";
import "./aprendizaje.css";

type Props = {
  escena: TEscena;
  /** Invita a tocar para contar (estilo «movimiento» o «mixto», o cuando el sistema lo decide). */
  invitar: boolean;
  /** Voz del equipo (no sale del navegador). */
  decir: (texto: string) => void;
  /** Cada vez que toca un patito, un objeto o da una palmada. */
  onToque: () => void;
  /** Foto real del mundo que eligió el niño (si no hay, se usan los dibujos clásicos). */
  foto?: ItemFoto | null;
};

/** Escena que acompaña a la pregunta: se ve, se escucha y se toca. */
export default function Escena({ escena, invitar, decir, onToque, foto }: Props) {
  switch (escena.tipo) {
    case "suma":
    case "resta":
      return <Patitos escena={escena} invitar={invitar} decir={decir} onToque={onToque} foto={foto} />;
    case "palabra":
      return <Palabra escena={escena} invitar={invitar} decir={decir} onToque={onToque} />;
    case "pasos":
      return (
        <ol className="esc esc-pasos" aria-label="Los pasos de la historia">
          {escena.pasos.map((p, i) => (
            <li key={i} style={{ animationDelay: `${i * 120}ms` }}>
              <span className="esc-paso-n" aria-hidden="true">{i + 1}</span>
              <span className="esc-paso-t"><strong>{["Primero", "Luego", "Después"][i]}</strong> {p}</span>
            </li>
          ))}
        </ol>
      );
    case "objetos":
      return (
        <div className="esc esc-objetos" role="img" aria-label={escena.items.map((i) => `${i.quien} tiene ${i.nombre}${i.color ? ` ${i.color}` : ""}`).join(". ")}>
          {escena.items.map((it, i) => (
            <button key={i} type="button" className="esc-objeto" onClick={() => { onToque(); decir(`${it.quien} tiene ${it.nombre}${it.color ? ` ${it.color}` : ""}.`); }}>
              {it.objeto ? <Dibujo objeto={it.objeto} color={it.color ? COLORES[it.color] : null} tam={88} /> : <Icono nombre="chispa" tam={40} />}
              <span>{it.quien}</span>
            </button>
          ))}
        </div>
      );
    case "medio":
      return (
        <figure className="esc esc-medio">
          {escena.medio.tipo === "imagen"
            ? <img src={escena.medio.src} alt={escena.medio.alt} loading="lazy" />
            : <video src={escena.medio.src} controls playsInline preload="metadata" aria-label={escena.medio.alt} />}
        </figure>
      );
  }
}

/* ---------------- Juegos para contar (sumas y restas) ---------------- */

function Patitos({ escena, invitar, decir, onToque, foto }: { escena: Extract<TEscena, { tipo: "suma" | "resta" }> } & Omit<Props, "escena">) {
  const { a, b } = escena;
  const tema: Tema = escena.tema ?? "patos";
  // Con foto, los nombres salen del mundo elegido («delfín», «delfines»)
  const T = foto
    ? { ...TEMAS[tema], singular: foto.singular, plural: foto.plural, seVan: "Se van",
        tocar: `Toca cada ${foto.singular} para contar` }
    : TEMAS[tema];
  const resta = escena.tipo === "resta";
  const grande = resta ? a > LIMITE_PATITOS : a + b > LIMITE_PATITOS;
  // Con globos, el niño revienta los que se van; con lo demás, se ven alejarse
  const reventar = resta && tema === "globos" && !foto;
  const contables = resta ? a - b : a + b;
  const [tocados, setTocados] = useState<number[]>([]);
  const [reventados, setReventados] = useState<number[]>([]);
  useEffect(() => {
    setTocados([]);
    setReventados([]);
  }, [a, b, escena.tipo, tema]);
  const faltaReventar = reventar && reventados.length < b;

  const tocar = (i: number) => {
    if (faltaReventar) {
      if (reventados.includes(i)) return;
      const n = reventados.length + 1;
      setReventados([...reventados, i]);
      onToque();
      decir(n === b ? "¡Pum! Ahora cuenta los que quedan." : "¡Pum!");
      return;
    }
    if (tocados.includes(i) || reventados.includes(i)) return;
    const n = tocados.length + 1;
    setTocados([...tocados, i]);
    onToque();
    decir(n === contables && n > 1 ? `${numeroEnPalabra(n)}. ¡Contaste todos!` : numeroEnPalabra(n));
  };

  if (grande) return <Decenas a={a} b={b} resta={resta} foto={foto} />;

  const figura = (i: number, grupo: "a" | "b", seVa = false) => {
    const orden = tocados.indexOf(i);
    const roto = reventados.includes(i);
    const nombre = T.singular;
    return (
      <button
        key={i}
        type="button"
        className={`esc-pato ${grupo} ${seVa ? "se-va" : ""} ${orden >= 0 ? "contado" : ""} ${roto ? "roto" : ""}`}
        style={{ animationDelay: `${(i % 10) * 60}ms` }}
        disabled={seVa || roto}
        onClick={() => tocar(i)}
        aria-label={roto ? `${nombre} reventado` : seVa ? `${nombre} que se va` : orden >= 0 ? `${nombre} número ${orden + 1}` : faltaReventar ? `Reventar ${nombre}` : `${nombre} sin contar`}
      >
        {roto ? <Estallido tam={48} i={i} /> : foto ? <img className="esc-foto" src={urlFoto(foto.src)} alt="" draggable={false} /> : <Figura tema={tema} i={i} tam={50} mirando={seVa ? "izquierda" : "derecha"} />}
        {orden >= 0 && <span className="esc-cuenta" aria-hidden="true">{orden + 1}</span>}
      </button>
    );
  };

  const instruccion = reventar
    ? faltaReventar ? `Revienta ${b - reventados.length} ${b - reventados.length === 1 ? "globo" : "globos"}` : "Ahora cuenta los globos que quedan"
    : T.tocar;

  return (
    <div className={`esc esc-patos tema-${tema} ${foto ? "con-foto" : ""}`} data-testid="escena-patitos" data-tema={foto ? `foto-${foto.clave}` : tema}>
      {(invitar || reventar) && (
        <p className="esc-invita"><Icono nombre="chispa" tam={16} /> {instruccion}</p>
      )}
      {resta ? (
        <div className="esc-estanque">
          <div className="esc-grupo" role="group" aria-label={`${a} ${T.plural}; ${reventar ? "revienta" : "se van"} ${b}`}>
            {Array.from({ length: a }, (_, i) => figura(i, "a", !reventar && i >= a - b))}
          </div>
          {b > 0 && !reventar && <p className="esc-nota"><Icono nombre="atras" tam={16} /> {T.seVan} {b} {b === 1 ? T.singular : T.plural}</p>}
        </div>
      ) : (
        <div className="esc-estanques">
          <div className="esc-estanque">
            <div className="esc-grupo" role="group" aria-label={`Grupo de ${a} ${T.plural}`}>{Array.from({ length: a }, (_, i) => figura(i, "a"))}</div>
            <span className="esc-etiqueta">{a}</span>
          </div>
          <span className="esc-signo" aria-hidden="true"><Icono nombre="mas" tam={30} grosor={3} /></span>
          <div className="esc-estanque">
            <div className="esc-grupo" role="group" aria-label={`Grupo de ${b} ${T.plural}`}>{Array.from({ length: b }, (_, i) => figura(a + i, "b"))}</div>
            <span className="esc-etiqueta">{b}</span>
          </div>
        </div>
      )}
      <p className="esc-contador" aria-live="polite">
        {tocados.length === 0 ? "" : tocados.length === contables ? `¡Contaste ${contables}!` : `Llevas ${tocados.length}`}
      </p>
      {(tocados.length > 0 || reventados.length > 0) && (
        <button type="button" className="esc-otra" onClick={() => { setTocados([]); setReventados([]); }}><Icono nombre="repetir" tam={15} /> Jugar otra vez</button>
      )}
    </div>
  );
}

/** Números grandes: filas de 10 y figuras sueltas. */
function Decenas({ a, b, resta, foto }: { a: number; b: number; resta: boolean; foto?: ItemFoto | null }) {
  const unidad = (k: string | number, tam: number) =>
    foto ? <img key={k} className="esc-foto mini" src={urlFoto(foto.src)} alt="" style={{ width: tam, height: tam }} /> : <Patito key={k} tam={tam} />;
  const grupo = (n: number, etiqueta: string) => (
    <div className="esc-estanque" role="img" aria-label={`${etiqueta}: ${Math.floor(n / 10)} filas de diez y ${n % 10} sueltos`}>
      <div className="esc-decenas">
        {Array.from({ length: Math.floor(n / 10) }, (_, i) => (
          <span key={i} className="esc-bandada" title={`10 ${foto ? foto.plural : "patitos"}`}>
            {Array.from({ length: 10 }, (_, j) => unidad(j, foto ? 18 : 14))}
          </span>
        ))}
        {Array.from({ length: n % 10 }, (_, i) => unidad(`u${i}`, 26))}
      </div>
      <span className="esc-etiqueta">{n}</span>
    </div>
  );
  return (
    <div className="esc esc-patos esc-grandes" data-testid="escena-decenas">
      <p className="esc-invita">Cada fila tiene 10 {foto ? foto.plural : "patitos"}</p>
      <div className="esc-estanques">
        {grupo(a, resta ? "Hay" : "Primer grupo")}
        <span className="esc-signo" aria-hidden="true">{resta ? <Icono nombre="resta" tam={30} grosor={3} /> : <Icono nombre="mas" tam={30} grosor={3} />}</span>
        {grupo(b, resta ? "Se van" : "Segundo grupo")}
      </div>
    </div>
  );
}

/* ---------------- Palabras y sílabas ---------------- */

function Palabra({ escena, invitar, decir, onToque }: { escena: Extract<TEscena, { tipo: "palabra" }> } & Omit<Props, "escena">) {
  const [palmadas, setPalmadas] = useState(0);
  const [golpe, setGolpe] = useState(0);
  useEffect(() => setPalmadas(0), [escena.palabra]);
  return (
    <div className="esc esc-palabra">
      {escena.objeto && <Dibujo objeto={escena.objeto} tam={96} className="esc-dibujo" />}
      <button type="button" className="esc-palabra-txt" onClick={() => { onToque(); decir(escena.palabra); }} aria-label={`Escuchar la palabra ${escena.palabra}`}>
        <Icono nombre="audio" tam={20} /> {escena.palabra}
      </button>
      {escena.palmadas && (
        <div className="esc-palmas">
          {invitar && <p className="esc-invita">Di la palabra despacio y da una palmada por cada parte</p>}
          <button
            type="button"
            key={golpe}
            className="esc-palma"
            onClick={() => { setPalmadas((n) => Math.min(9, n + 1)); setGolpe((g) => g + 1); onToque(); decir(numeroEnPalabra(palmadas + 1)); }}
            aria-label={`Dar una palmada. Llevas ${palmadas}`}
          >
            <Palma tam={60} />
          </button>
          <p className="esc-contador" aria-live="polite">{palmadas > 0 ? `${palmadas} ${palmadas === 1 ? "palmada" : "palmadas"}` : ""}</p>
          {palmadas > 0 && <button type="button" className="esc-otra" onClick={() => setPalmadas(0)}><Icono nombre="repetir" tam={15} /> Otra vez</button>}
        </div>
      )}
    </div>
  );
}
