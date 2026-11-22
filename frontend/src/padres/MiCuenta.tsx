import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError, fijarToken, salirDeZona } from "../api/cliente";
import { useAuth } from "../auth/AuthContext";
import { Icono } from "../marca/Iconos";

export default function MiCuenta() {
  const { salir, usuario } = useAuth();
  const navegar = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [descargado, setDescargado] = useState(false);
  const [confirmacion, setConfirmacion] = useState("");

  async function descargar() {
    setError(null);
    setOcupado(true);
    try {
      const datos = await api<unknown>("/cuenta/exportar", { zona: true });
      const blob = new Blob([JSON.stringify(datos, null, 2)], { type: "application/json" });
      const enlace = Object.assign(document.createElement("a"), {
        href: URL.createObjectURL(blob),
        download: "neurobridge-mis-datos.json",
      });
      enlace.click();
      URL.revokeObjectURL(enlace.href);
      setDescargado(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo descargar");
    } finally {
      setOcupado(false);
    }
  }

  async function eliminar() {
    setError(null);
    setOcupado(true);
    try {
      await api("/cuenta", { metodo: "DELETE", cuerpo: { confirmacion }, zona: true });
      salirDeZona();
      fijarToken(null);
      await salir();
      navegar("/entrar");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo eliminar");
      setOcupado(false);
    }
  }

  return (
    <section>
      <div className="pagina-cab">
        <h2>Mi cuenta</h2>
        <p>Tus datos son tuyos: puedes llevártelos o borrarlos cuando quieras.</p>
      </div>

      {usuario?.email && (
        <div className="cuenta-quien">
          <span className="cab-ini" aria-hidden="true">{usuario.email.slice(0, 1).toUpperCase()}</span>
          <div><small>Cuenta de la familia</small><strong>{usuario.email}</strong></div>
        </div>
      )}

      <div className="tarjeta cuenta-bloque">
        <span className="cuenta-ico azul" aria-hidden="true"><Icono nombre="descargar" tam={22} /></span>
        <div>
          <h3>Descargar mis datos</h3>
          <p className="suave">Una copia de todo lo que NeuroBridge guarda de tu familia, en un archivo (JSON).</p>
          <button className="boton secundario" disabled={ocupado} onClick={descargar}>
            <Icono nombre="descargar" tam={16} /> {ocupado ? "Preparando…" : "Descargar mis datos"}
          </button>
          {descargado && <p className="msg-auth ok" role="status" style={{ marginTop: 12 }}><Icono nombre="check" tam={16} /> Listo: revisa tu carpeta de descargas.</p>}
        </div>
      </div>

      <div className="tarjeta cuenta-bloque peligro">
        <span className="cuenta-ico rojo" aria-hidden="true"><Icono nombre="basura" tam={22} /></span>
        <div>
          <h3>Eliminar mi cuenta</h3>
          <p>
            Se borrarán de forma <strong>definitiva</strong> tu cuenta, los perfiles de tus hijos, sus sesiones,
            reportes, consentimientos y los accesos de especialistas. No se puede deshacer.
          </p>
          <label htmlFor="confirmar-borrar">Escribe <strong>ELIMINAR</strong> para confirmar</label>
          <input id="confirmar-borrar" value={confirmacion} onChange={(e) => setConfirmacion(e.target.value)} autoComplete="off" placeholder="ELIMINAR" />
          <p style={{ marginTop: 14, marginBottom: 0 }}>
            <button className="boton peligro" disabled={ocupado || confirmacion !== "ELIMINAR"} onClick={eliminar}>
              <Icono nombre="basura" tam={16} /> Eliminar mi cuenta para siempre
            </button>
          </p>
        </div>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
    </section>
  );
}
