import { Suspense, useEffect, useRef, useState } from "react";
import { Link, Outlet, useNavigate } from "react-router-dom";
import PanelAccesibilidad from "./accesibilidad/PanelAccesibilidad";
import { salirDeZona } from "./api/cliente";
import { useAuth } from "./auth/AuthContext";
import { liberarCamara } from "./ia/camara";
import { Icono } from "./marca/Iconos";
import Logo from "./marca/Logo";
import { useDialogo } from "./accesibilidad/useDialogo";
import Cargando from "./marca/Cargando";

/** Barra superior de la familia: marca, accesibilidad, Zona de padres y menú de la cuenta. */
export default function Cabecera() {
  const { usuario, salir } = useAuth();
  const navegar = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const modalSalir = useDialogo(confirmando, () => setConfirmando(false));

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => !caja.current?.contains(e.target as Node) && setAbierto(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", esc);
    };
  }, [abierto]);

  async function cerrarSesion() {
    salirDeZona();
    liberarCamara();
    await salir();
    navegar("/entrar", { replace: true });
  }

  return (
    <>
      <header className="cab">
        <div className="cab-in">
          <Link to="/" className="logo" aria-label="NeuroBridge: ir al inicio"><Logo tam={36} /></Link>
          <div className="cab-espacio" />
          <PanelAccesibilidad />
          <Link to="/padres" className="boton secundario pequeno cab-zona" data-testid="ir-zona-padres" aria-label="Zona de padres">
            <Icono nombre="candado" tam={16} /> <span className="cab-zona-txt">Zona de padres</span>
          </Link>
          <div className="cab-menu" ref={caja}>
            <button className="cab-usuario" onClick={() => setAbierto((a) => !a)} aria-expanded={abierto} aria-controls="menu-cuenta" aria-label="Menú de la cuenta" data-testid="menu-cuenta">
              <span className="cab-ini">{(usuario?.email ?? "?").slice(0, 1).toUpperCase()}</span>
              <span className="cab-correo">{usuario?.email}</span>
            </button>
            {abierto && (
              <div className="cab-panel" id="menu-cuenta">
                <div className="cab-panel-cab">Cuenta de la familia<strong>{usuario?.email}</strong></div>
                <Link className="cab-item" to="/" onClick={() => setAbierto(false)}><Icono nombre="inicio" tam={18} /> Inicio</Link>
                <Link className="cab-item" to="/padres" onClick={() => setAbierto(false)}><Icono nombre="candado" tam={18} /> Zona de padres</Link>
                <button className="cab-item salir" onClick={() => { setAbierto(false); setConfirmando(true); }} data-testid="cerrar-sesion">
                  <Icono nombre="salir" tam={18} /> Cerrar sesión
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {confirmando && (
        <div className="modal-fondo" role="dialog" aria-modal="true" aria-labelledby="t-salir" ref={modalSalir} tabIndex={-1} onClick={(e) => e.target === e.currentTarget && setConfirmando(false)}>
          <div className="modal">
            <h2 id="t-salir">¿Cerrar la sesión?</h2>
            <p className="suave">Para volver a entrar necesitarás tu correo y tu contraseña. Los datos de tu familia quedan guardados.</p>
            <div className="modal-acciones">
              <button className="boton secundario" onClick={() => setConfirmando(false)}>Cancelar</button>
              <button className="boton peligro" onClick={() => void cerrarSesion()} data-testid="confirmar-salir">Cerrar sesión</button>
            </div>
          </div>
        </div>
      )}
      {/* La cabecera queda fija mientras se descarga la vista (no se ve un salto en blanco) */}
      <Suspense fallback={<main className="contenedor"><Cargando variante="tarjetas" cuantas={3} /></main>}>
        <Outlet />
      </Suspense>
    </>
  );
}
