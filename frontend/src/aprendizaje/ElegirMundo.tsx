import { useState, type FormEvent } from "react";
import { COMPANEROS, fotoCompanero, MUNDO_INFO, portada, urlFoto, useCatalogo, type ItemFoto, type MundoId } from "./mundos";
import "./aprendizaje.css";

/**
 * Pantalla de inicio del niño: elige a qué mundo va hoy (de los que su familia permite)
 * y, la primera vez, elige su compañero y le pone nombre. Todo con fotos y textos grandes.
 */
export default function ElegirMundo({ permitidos, pedirCompanero, onListo, decir, casa = [] }: {
  permitidos: MundoId[];
  pedirCompanero: boolean;
  onListo: (r: { mundo: MundoId | "casa"; companero?: { animal: string; nombre: string } }) => void;
  /** Fotos propias de la familia (solo en este dispositivo) */
  casa?: ItemFoto[];
  decir: (t: string) => void;
}) {
  const cat = useCatalogo();
  const [paso, setPaso] = useState<"companero" | "nombre" | "mundo">(pedirCompanero ? "companero" : "mundo");
  const [animal, setAnimal] = useState<string | null>(null);
  const [nombre, setNombre] = useState("");

  const confirmarNombre = (e: FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;
    decir(`¡Hola, ${nombre.trim()}! Ahora elige un mundo.`);
    setPaso("mundo");
  };

  if (paso === "companero") {
    return (
      <section className="elegir" data-testid="elegir-companero" aria-labelledby="el-t">
        <h1 id="el-t">Elige a tu compañero</h1>
        <p className="elegir-sub">Te va a acompañar y crecerá contigo cada vez que practiques.</p>
        <div className="elegir-rejilla">
          {COMPANEROS.map((c) => (
            <button key={c.clave} type="button" className="elegir-tarjeta" onClick={() => { setAnimal(c.clave); setPaso("nombre"); decir(`${c.nombre}. ¿Cómo se va a llamar?`); }} data-testid={`comp-${c.clave}`}>
              <img src={fotoCompanero(c.clave)} alt="" loading="lazy" />
              <span>{c.nombre}</span>
            </button>
          ))}
        </div>
      </section>
    );
  }

  if (paso === "nombre" && animal) {
    return (
      <section className="elegir" aria-labelledby="el-n">
        <img className="elegir-grande" src={fotoCompanero(animal)} alt="" />
        <h1 id="el-n">¿Cómo se llama?</h1>
        <form className="elegir-nombre" onSubmit={confirmarNombre}>
          <label className="sr-only" htmlFor="el-nombre">Nombre de tu compañero</label>
          <input id="el-nombre" value={nombre} maxLength={20} autoFocus autoComplete="off"
            onChange={(e) => setNombre(e.target.value.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]/g, ""))} placeholder="Escribe un nombre" />
          <button className="boton" type="submit" disabled={!nombre.trim()}>¡Listo!</button>
        </form>
        <button type="button" className="esc-otra" onClick={() => setPaso("companero")}>Elegir otro</button>
      </section>
    );
  }

  return (
    <section className="elegir" data-testid="elegir-mundo" aria-labelledby="el-m">
      <h1 id="el-m">¿A qué mundo vamos hoy?</h1>
      <div className="elegir-rejilla mundos">
        {casa.length > 0 && (
          <button type="button" className="elegir-tarjeta mundo" style={{ ["--mundo" as string]: "#8a4fd1" }}
            onClick={() => { decir("¡Vamos a jugar con las cosas de tu casa!"); onListo({ mundo: "casa", companero: animal ? { animal, nombre: nombre.trim() } : undefined }); }}
            data-testid="mundo-casa">
            <img src={casa[0].src} alt="" />
            <span>Mi casa</span>
            <small>Con tus propias cosas</small>
          </button>
        )}
        {permitidos.map((m) => {
          const p = portada(cat, m);
          return (
            <button key={m} type="button" className="elegir-tarjeta mundo" style={{ ["--mundo" as string]: MUNDO_INFO[m].color }}
              onClick={() => { decir(`¡Vamos al mundo ${MUNDO_INFO[m].nombre}!`); onListo({ mundo: m, companero: animal ? { animal, nombre: nombre.trim() } : undefined }); }}
              data-testid={`mundo-${m}`}>
              {p ? <img src={urlFoto(p.src)} alt="" loading="lazy" /> : <span className="elegir-sinfoto" />}
              <span>{MUNDO_INFO[m].nombre}</span>
              <small>{MUNDO_INFO[m].frase}</small>
            </button>
          );
        })}
      </div>
    </section>
  );
}
