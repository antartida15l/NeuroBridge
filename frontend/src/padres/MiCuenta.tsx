import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError, fijarToken, salirDeZona } from "../api/cliente";
import { useAuth } from "../auth/AuthContext";

export default function MiCuenta() {
  const { salir } = useAuth();
  const navegar = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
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
      <h2>Mis datos</h2>
      <p>Puedes descargar una copia de todo lo que NeuroBridge guarda de tu familia.</p>
      <button className="boton secundario" disabled={ocupado} onClick={descargar}>
        Descargar mis datos (JSON)
      </button>

      <h2 style={{ marginTop: "2rem" }}>Eliminar mi cuenta</h2>
      <p>
        Se borrarán de forma <strong>definitiva</strong> tu cuenta, los perfiles de tus hijos, sus sesiones,
        reportes, consentimientos y los accesos de especialistas. No se puede deshacer.
      </p>
      <label>
        Escribe <strong>ELIMINAR</strong> para confirmar
        <input value={confirmacion} onChange={(e) => setConfirmacion(e.target.value)} autoComplete="off" />
      </label>
      <p>
        <button className="boton" disabled={ocupado || confirmacion !== "ELIMINAR"} onClick={eliminar}>
          Eliminar mi cuenta para siempre
        </button>
      </p>
      {error && <p role="alert" className="error">{error}</p>}
    </section>
  );
}