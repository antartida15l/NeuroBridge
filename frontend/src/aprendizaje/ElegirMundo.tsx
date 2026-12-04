import { useState, type CSSProperties, type FormEvent } from "react";
import DecoMundo from "./DecoMundo";
import { COLOR_CASA } from "./EntradaMundo";
import Mascota, { ANIMALES, NOMBRE_ANIMAL } from "./Mascota";
import { MUNDO_INFO, portada, urlFoto, useCatalogo, type ItemFoto, type MundoId } from "./mundos";
import "./aprendizaje.css";

/**
 * Pantalla de inicio del niño: la primera vez elige su compañero (mascotas animadas) y le pone nombre;
 * después elige a qué mundo va hoy (de los que su familia permite). Cada mundo es un «portal» con su
 * foto, su color y sus decoraciones. Textos grandes y botones de 44 px o más.
 */
export default function ElegirMundo({ permitidos, pedirCompanero, onListo, decir, casa = [], companero }: {
  permitidos: MundoId[];
  pedirCompanero: boolean;
  onListo: (r: { mundo: MundoId | "casa"; companero?: { animal: string; nombre: string } }) => void;
  /** Fotos propias de la familia (solo en este dispositivo) */
  casa?: ItemFoto[];
  decir: (t: string) => void;
  /** Compañero que ya tiene (para que lo acompañe al elegir el mundo) */
  companero?: { animal: string; nombre: string | null; etapa: number } | null;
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
  const elegido = animal ? { animal, nombre: nombre.trim() } : undefined;
  const guia = animal ? { animal, nombre: nombre.trim(), etapa: 0 } : companero ?? null;

  if (paso === "companero") {
    return (
      <section className="elegir" data-testid="elegir-companero" aria-labelledby="el-t">
        <h1 id="el-t">Elige a tu compañero</h1>
        <p className="elegir-sub">Te acompaña en cada mundo y crece contigo cada vez que practicas.</p>
        <div className="elegir-rejilla companeros">
          {ANIMALES.map((a, i) => (
            <button key={a} type="button" className="elegir-tarjeta comp" style={{ animationDelay: `${i * 50}ms` }}
              onClick={() => { setAnimal(a); setPaso("nombre"); decir(`${NOMBRE_ANIMAL[a]}. ¿Cómo se va a llamar?`); }} data-testid={`comp-${a}`}>
              <span className="elegir-masc"><Mascota animal={a} tam={104} /></span>
              <span>{NOMBRE_ANIMAL[a]}</span>
            </button>
          ))}
        </div>
      </section>
    );
  }

  if (paso === "nombre" && animal) {
    return (
      <section className="elegir elegir-nombrar" aria-labelledby="el-n">
        <div className="elegir-protagonista">
          <span className="comp-globo feliz estatico">¿Cómo me llamo?</span>
          <Mascota animal={animal} estado="celebra" tam={170} />
        </div>
        <h1 id="el-n">Ponle un nombre</h1>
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
      <div className="elegir-cab">
        {guia && <Mascota animal={guia.animal} etapa={guia.etapa} estado="feliz" tam={84} />}
        <div>
          <h1 id="el-m">¿A qué mundo vamos hoy?</h1>
          {guia?.nombre && <p className="elegir-sub">{guia.nombre} te acompaña en la aventura.</p>}
        </div>
      </div>
      <div className="elegir-rejilla mundos">
        {casa.length > 0 && (
          <button type="button" className="elegir-tarjeta mundo" style={{ "--mundo": COLOR_CASA } as CSSProperties}
            onClick={() => { decir("¡Vamos a jugar con las cosas de tu casa!"); onListo({ mundo: "casa", companero: elegido }); }}
            data-testid="mundo-casa">
            <DecoMundo mundo="casa" n={5} className="mundo-deco" />
            <span className="mundo-portal"><img src={casa[0].src} alt="" /></span>
            <span className="mundo-nombre">Mi casa</span>
            <small>Con tus propias cosas</small>
          </button>
        )}
        {permitidos.map((m, i) => {
          const p = portada(cat, m);
          return (
            <button key={m} type="button" className="elegir-tarjeta mundo" style={{ "--mundo": MUNDO_INFO[m].color, animationDelay: `${i * 60}ms` } as CSSProperties}
              onClick={() => { decir(`¡Vamos al mundo ${MUNDO_INFO[m].nombre}!`); onListo({ mundo: m, companero: elegido }); }}
              data-testid={`mundo-${m}`}>
              <DecoMundo mundo={m} n={5} className="mundo-deco" />
              <span className="mundo-portal">{p ? <img src={urlFoto(p.src)} alt="" loading="lazy" /> : <span className="elegir-sinfoto" />}</span>
              <span className="mundo-nombre">{MUNDO_INFO[m].nombre}</span>
              <small>{MUNDO_INFO[m].frase}</small>
            </button>
          );
        })}
      </div>
    </section>
  );
}
