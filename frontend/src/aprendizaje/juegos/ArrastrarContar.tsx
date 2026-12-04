import { useRef, useState } from "react";
import { Icono } from "../../marca/Iconos";
import { urlFoto, type ItemFoto } from "../mundos";
import Arrastrable, { dentroDe } from "./Arrastrable";
import type { Cuenta } from "./modoJuego";
import "./juegos.css";

/**
 * «Arrastra y cuenta»: objetos del mundo (delfines, cohetes…) que el niño pone en la canasta.
 * - Suma: la canasta empieza vacía; pone a y luego b.
 * - Resta: la canasta empieza con a; saca b y cuenta lo que queda.
 * Con «¡Son N!» se responde la opción que vale N (la valida el servidor, como siempre).
 */
export default function ArrastrarContar({ cuenta, opciones, intentos, acertada, bloqueado, onElegir, foto, decir }: {
  cuenta: Cuenta;
  opciones: string[];
  intentos: number[];
  acertada: number | null;
  bloqueado: boolean;
  onElegir: (i: number) => void;
  foto: ItemFoto | null;
  decir: (t: string) => void;
}) {
  const total = cuenta.op === "suma" ? 10 : cuenta.a;
  const [dentro, setDentro] = useState<boolean[]>(() => Array.from({ length: total }, () => cuenta.op === "resta"));
  const [aviso, setAviso] = useState<string | null>(null);
  const canasta = useRef<HTMLDivElement>(null);
  const monton = useRef<HTMLDivElement>(null);
  const n = dentro.filter(Boolean).length;
  const plural = foto?.plural ?? "estrellas";
  const singular = foto?.singular ?? "estrella";
  const listo = acertada !== null;

  const mover = (k: number, aCanasta: boolean) => {
    if (bloqueado || listo || dentro[k] === aCanasta) return;
    const nuevo = dentro.map((d, j) => (j === k ? aCanasta : d));
    setDentro(nuevo);
    setAviso(null);
    const c = nuevo.filter(Boolean).length;
    decir(String(c));
  };

  const responder = () => {
    const i = opciones.findIndex((o, k) => Number(o) === n && !intentos.includes(k));
    if (i >= 0) return onElegir(i);
    const ya = opciones.some((o) => Number(o) === n);
    const t = ya ? `Ya probaste con ${n}. Cuenta otra vez, despacio.` : `${n} no está entre las respuestas. Cuenta otra vez.`;
    setAviso(t);
    decir(t);
  };

  const ficha = (k: number) => (
    <Arrastrable key={k} className={`ac-ficha ${listo && dentro[k] ? "salta" : ""}`} deshabilitado={bloqueado || listo}
      etiqueta={dentro[k] ? `Sacar ${singular} de la canasta` : `Poner ${singular} en la canasta`} testid={`ficha-${k}`}
      onToque={() => mover(k, !dentro[k])}
      onSoltar={(x, y) => {
        if (!dentro[k] && dentroDe(canasta.current, x, y)) { mover(k, true); return true; }
        if (dentro[k] && dentroDe(monton.current, x, y)) { mover(k, false); return true; }
        return false;
      }}>
      {foto ? <img src={urlFoto(foto.src)} alt="" draggable={false} /> : <Icono nombre="estrella" tam={30} relleno />}
    </Arrastrable>
  );

  const indices = dentro.map((_, k) => k);
  return (
    <div className={`juego ac ${listo ? "ganado" : ""}`} data-testid="juego-arrastrar">
      <p className="juego-orden">
        {cuenta.op === "suma"
          ? <>Pon <strong>{cuenta.a}</strong> en la canasta y luego <strong>{cuenta.b}</strong> más.</>
          : <>Hay <strong>{cuenta.a}</strong> en la canasta. Saca <strong>{cuenta.b}</strong>.</>}
      </p>
      <div className="ac-zonas">
        <div className="ac-monton" ref={monton} aria-label={`Fuera de la canasta: ${total - n} ${plural}`} role="group">
          {indices.filter((k) => !dentro[k]).map(ficha)}
          {n === total && <span className="ac-vacio">Aquí van los que sacas</span>}
        </div>
        <div className="ac-canasta" ref={canasta} role="group" aria-label={`En la canasta: ${n} ${plural}`}>
          <span className="ac-asa" aria-hidden="true" />
          <div className="ac-dentro">{indices.filter((k) => dentro[k]).map(ficha)}</div>
          <span className="ac-numero" aria-live="polite" data-testid="cuenta-canasta">{n}</span>
        </div>
      </div>
      <p className="juego-aviso" role="status">{aviso ?? ""}</p>
      {!listo && (
        <button type="button" className="boton juego-listo" disabled={bloqueado || n === 0} onClick={responder} data-testid="responder-cuenta">
          <Icono nombre="check" tam={20} grosor={3} /> ¡Son {n}!
        </button>
      )}
    </div>
  );
}
