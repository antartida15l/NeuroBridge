import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, hayZona, salirDeZona, zonaExpiraEn } from "../api/cliente";
import Guia from "../asistente/Guia";
import { useAuth } from "../auth/AuthContext";
import ErrorBoundary from "../ErrorBoundary";
import { liberarCamara } from "../ia/camara";
import { Icono, type NombreIcono } from "../marca/Iconos";
import EnVivo, { type Vivo } from "../supervision/EnVivo";
import AudioPadres from "./Audio";
import Aprendizaje from "./Aprendizaje";
import Avisos from "./Avisos";
import Consentimientos from "./Consentimientos";
import Especialistas from "./Especialistas";
import Historial from "./Historial";
import ListaNinos from "./ListaNinos";
import MiCuenta from "./MiCuenta";
import PuertaPin from "./PuertaPin";
import ReportePadre from "./ReportePadre";
import Resumen, { type SeccionZona } from "./Resumen";
import { useDialogo } from "../accesibilidad/useDialogo";
import { desplazamiento } from "../accesibilidad/movimiento";
import FondoVivo from "../marca/FondoVivo";
import { confirmar } from "../marca/Confirmar";

const MENU: { id: SeccionZona; ico: NombreIcono; texto: string }[] = [
  { id: "resumen", ico: "inicio", texto: "Resumen" },
  { id: "ninos", ico: "ninos", texto: "Perfiles" },
  { id: "vivo", ico: "vivo", texto: "En vivo" },
  { id: "avisos", ico: "campana", texto: "Avisos" },
  { id: "aprendizaje", ico: "libro", texto: "Aprendizaje" },
  { id: "reporte", ico: "reporte", texto: "Reporte" },
  { id: "audio", ico: "audio", texto: "Audio" },
  { id: "guia", ico: "ayuda", texto: "Ayuda" },
  { id: "especialistas", ico: "especialista", texto: "Especialistas" },
  { id: "consentimientos", ico: "permisos", texto: "Permisos" },
  { id: "historial", ico: "historial", texto: "Historial" },
  { id: "cuenta", ico: "ajustes", texto: "Mi cuenta" },
];

function Reloj() {
  const [ms, setMs] = useState(zonaExpiraEn());
  useEffect(() => {
    const id = window.setInterval(() => setMs(zonaExpiraEn()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const s = Math.ceil(ms / 1000);
  return (
    <div className="zona-reloj" title="La zona se bloquea sola para proteger a tu familia">
      <Icono nombre="candado" tam={15} /> Se bloquea en {Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}
    </div>
  );
}

const PRINCIPALES: SeccionZona[] = ["resumen", "vivo", "aprendizaje", "reporte"];

export default function ZonaPadres() {
  const [abierta, setAbierta] = useState(hayZona());
  const [mas, setMas] = useState(false);
  const hoja = useDialogo(mas, () => setMas(false));
  const [seccion, setSeccion] = useState<SeccionZona>("resumen");
  const { salir, salirDeTodo } = useAuth();
  const navegar = useNavigate();
  const [sinLeer, setSinLeer] = useState(0);
  const [mensajes, setMensajes] = useState(0);
  useEffect(() => liberarCamara(), []);

  // La zona se bloquea sola cuando vence el token
  useEffect(() => {
    if (!abierta) return;
    const id = window.setInterval(() => {
      if (!hayZona()) setAbierta(false);
    }, 1000);
    return () => window.clearInterval(id);
  }, [abierta]);

  // Avisos sin leer, para mostrarlo en «En vivo» aunque el adulto esté en otra sección
  useEffect(() => {
    if (!abierta) return;
    let vivo = true;
    const cargar = () =>
      api<Vivo[]>("/supervision/vivo", { zona: true }).then(
        (v) => vivo && setSinLeer(v.reduce((s, x) => s + x.sin_leer, 0)),
        () => undefined,
      );
    const cargarMensajes = () =>
      api<{ mensajes: number; citas: number }>("/comunicacion/pendientes", { zona: true }).then(
        (p) => vivo && setMensajes(p.mensajes + p.citas),
        () => undefined,
      );
    void cargar();
    void cargarMensajes();
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void cargar();
      void cargarMensajes();
    }, 8000);
    return () => {
      vivo = false;
      window.clearInterval(id);
    };
  }, [abierta, seccion]);

  if (!abierta) return <><FondoVivo /><PuertaPin onAbierta={() => setAbierta(true)} /></>;

  const ir = (s: SeccionZona) => {
    setSeccion(s);
    setMas(false);
    window.scrollTo?.({ top: 0, behavior: desplazamiento() });
  };

  const insignia = (id: SeccionZona) =>
    id === "vivo" && sinLeer > 0 ? <span className="insignia">{sinLeer}</span> : id === "especialistas" && mensajes > 0 ? <span className="insignia">{mensajes}</span> : null;
  const acciones = (
    <>
          <button className="boton fantasma pequeno" onClick={() => { salirDeZona(); navegar("/"); }}>
            <Icono nombre="abierto" tam={16} /> Cerrar zona
          </button>
          <button
            className="boton fantasma pequeno"
            onClick={async () => {
              if (!(await confirmar({ titulo: "¿Cerrar la sesión en este dispositivo?", aceptar: "Cerrar sesión" }))) return;
              salirDeZona();
              liberarCamara();
              await salir();
              navegar("/entrar");
            }}
          >
            <Icono nombre="salir" tam={16} /> Cerrar sesión
          </button>
          <button
            className="boton fantasma pequeno"
            onClick={async () => {
              if (!(await confirmar({ titulo: "¿Cerrar la sesión en todos los dispositivos?", texto: "Habrá que volver a entrar en cada equipo.", aceptar: "Cerrar en todos" }))) return;
              salirDeZona();
              await salirDeTodo();
              navegar("/entrar");
            }}
          >
            <Icono nombre="salir" tam={16} /> Salir en todos los equipos
          </button>
    </>
  );
  const enMas = !PRINCIPALES.includes(seccion);

  return (
    <main className="contenedor con-tabbar" data-testid="zona-padres">
      <FondoVivo />
      <div className="zona">
        <aside className="zona-lado no-imprimir">
          <div className="zona-titulo">Zona de padres</div>
          <nav className="zona-nav" aria-label="Secciones de la Zona de padres">
            {MENU.map((m) => (
              <button key={m.id} aria-current={seccion === m.id ? "page" : undefined} onClick={() => ir(m.id)} data-testid={`nav-${m.id}`}>
                <Icono nombre={m.ico} tam={19} />
                {m.texto}
                {insignia(m.id)}
              </button>
            ))}
          </nav>
          <Reloj />
          {acciones}
        </aside>
        <section className="zona-contenido" key={seccion}>
          <ErrorBoundary clave={seccion}>
            {seccion === "resumen" && <Resumen irA={ir} />}
            {seccion === "ninos" && <ListaNinos />}
            {seccion === "vivo" && <EnVivo />}
            {seccion === "avisos" && <Avisos />}
            {seccion === "aprendizaje" && <Aprendizaje />}
            {seccion === "reporte" && <ReportePadre />}
            {seccion === "audio" && <AudioPadres />}
            {seccion === "guia" && <Guia />}
            {seccion === "especialistas" && <Especialistas />}
            {seccion === "consentimientos" && <Consentimientos />}
            {seccion === "historial" && <Historial />}
            {seccion === "cuenta" && <MiCuenta />}
          </ErrorBoundary>
        </section>
      </div>

      {/* Celular y tableta pequeña: barra inferior como en una app, y «Más» con el resto */}
      <nav className="tabbar no-imprimir" aria-label="Secciones principales">
        {PRINCIPALES.map((id) => {
          const m = MENU.find((x) => x.id === id)!;
          return (
            <button key={id} aria-current={seccion === id ? "page" : undefined} onClick={() => ir(id)} data-testid={`tab-${id}`}>
              <span className="tabbar-ico"><Icono nombre={m.ico} tam={22} />{insignia(id)}</span>
              <span>{id === "especialistas" ? "Especialistas" : m.texto}</span>
            </button>
          );
        })}
        <button aria-expanded={mas} aria-current={enMas ? "page" : undefined} onClick={() => setMas(true)} data-testid="tab-mas">
          <span className="tabbar-ico"><Icono nombre="ajustes" tam={22} /></span>
          <span>Más</span>
        </button>
      </nav>
      {mas && (
        <div className="hoja-fondo" role="dialog" aria-modal="true" aria-label="Más secciones" ref={hoja} tabIndex={-1} onClick={(e) => e.target === e.currentTarget && setMas(false)}>
          <div className="hoja">
            <div className="hoja-asa" aria-hidden="true" />
            <div className="hoja-rejilla">
              {MENU.filter((m) => !PRINCIPALES.includes(m.id)).map((m) => (
                <button key={m.id} className="hoja-item" aria-current={seccion === m.id ? "page" : undefined} onClick={() => ir(m.id)} autoFocus={m.id === "ninos"}>
                  <span className="hoja-ico"><Icono nombre={m.ico} tam={22} /></span>
                  {m.texto}
                </button>
              ))}
            </div>
            <Reloj />
            <div className="hoja-acciones">{acciones}</div>
          </div>
        </div>
      )}
    </main>
  );
}
