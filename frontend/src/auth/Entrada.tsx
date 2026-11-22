import { Icono, type NombreIcono } from "../marca/Iconos";
import Logo from "../marca/Logo";
import PantallaAuth from "./PantallaAuth";

const PUNTOS: { ico: NombreIcono; t: string; d: string }[] = [
  { ico: "capas", t: "Ejercicios que se adaptan", d: "Suben o bajan de nivel según cómo le va a cada niño." },
  { ico: "permisos", t: "Tú tienes el control", d: "Un PIN protege la zona de padres y cada permiso lo decides tú." },
  { ico: "camara", t: "Cámara opcional y privada", d: "La imagen nunca sale de tu equipo." },
];

/** Entrada: a la izquierda, qué es NeuroBridge; a la derecha, iniciar sesión o crear la cuenta. */
export default function Entrada() {
  return (
    <div className="entrada">
      <aside className="entrada-hero">
        <div>
          <Logo tono="claro" tam={44} />
          <div style={{ marginTop: 48 }}>
            <h1>Aprender a tu ritmo,<br />con apoyo.</h1>
            <p>Una plataforma para que los niños que necesitan apoyo aprendan tranquilos, y sus familias sepan cómo van.</p>
          </div>
          <ul className="entrada-puntos">
            {PUNTOS.map((p) => (
              <li key={p.t}>
                <span className="ico"><Icono nombre={p.ico} tam={20} /></span>
                <div><strong>{p.t}</strong><span className="t">{p.d}</span></div>
              </li>
            ))}
          </ul>
        </div>
        <div className="entrada-pie">NeuroBridge no diagnostica ni reemplaza a un profesional de la salud o la educación.</div>
      </aside>
      <section className="entrada-form" aria-label="Acceso a NeuroBridge">
        <div className="entrada-caja">
          <h2>Te damos la bienvenida</h2>
          <p className="sub">Entra con tu cuenta o crea una nueva para tu familia.</p>
          <PantallaAuth />
        </div>
      </section>
    </div>
  );
}
