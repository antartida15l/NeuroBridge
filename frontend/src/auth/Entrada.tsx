import { Icono, type NombreIcono } from "../marca/Iconos";
import Logo from "../marca/Logo";
import Particulas from "../marca/Particulas";
import { BotonAviso } from "../marca/AvisoDemo";
import PantallaAuth from "./PantallaAuth";

const PUNTOS: { ico: NombreIcono; t: string; d: string; c: string }[] = [
  { ico: "capas", t: "Ejercicios que se adaptan", d: "Suben o bajan de nivel según cómo le va.", c: "turquesa" },
  { ico: "ojo", t: "Atención que se cuida", d: "Si se distrae, lo invita con calma a volver.", c: "sol" },
  { ico: "permisos", t: "Tú decides todo", d: "PIN para la zona de padres y permisos claros.", c: "violeta" },
];

/** Entrada: a un lado, qué es NeuroBridge (con la red de partículas); al otro, entrar o crear la cuenta. */
export default function Entrada() {
  return (
    <div className="entrada">
      <aside className="entrada-hero">
        <Particulas />
        <div className="entrada-hero-cont">
          <div className="entrada-marca">
            <Logo tono="claro" tam={44} />
            <a className="entrada-video" href="?intro" aria-label="Ver el video de presentación">
              <Icono nombre="jugar" tam={14} relleno /> Ver video
            </a>
          </div>
          <div className="entrada-titulo">
            <h1>Aprender a tu ritmo, con apoyo.</h1>
            <p>Ejercicios para niños que necesitan apoyo, y una zona para que su familia acompañe cada paso.</p>
          </div>
          <ul className="entrada-puntos">
            {PUNTOS.map((p) => (
              <li key={p.t}>
                <span className={`ico ico-${p.c}`}><Icono nombre={p.ico} tam={20} /></span>
                <div><strong>{p.t}</strong><span className="t">{p.d}</span></div>
              </li>
            ))}
          </ul>
          <p className="entrada-pie">NeuroBridge no diagnostica ni reemplaza a un profesional de la salud o la educación.</p>
        </div>
      </aside>
      <section className="entrada-form" aria-label="Acceso a NeuroBridge">
        <div className="entrada-caja">
          <h2>Te damos la bienvenida</h2>
          <p className="sub">Entra con tu cuenta o crea una para tu familia.</p>
          <PantallaAuth />
          <p className="entrada-seguro"><Icono nombre="candado" tam={14} /> Tus datos y los de tu hijo o hija se guardan protegidos.</p>
          <BotonAviso />
        </div>
      </section>
    </div>
  );
}
