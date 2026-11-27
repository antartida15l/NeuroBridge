import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Outlet } from "react-router-dom";
import { api } from "../api/cliente";
import type { Consentimiento } from "../api/tipos";
import { Icono } from "../marca/Iconos";
import Logo from "../marca/Logo";
import TarjetaPermiso from "./TarjetaPermiso";
import { PERMISOS } from "./permisosInfo";
import Cargando from "../marca/Cargando";

const INICIALES = PERMISOS.filter((p) => p.decisionInicial);

/** Antes de usar NeuroBridge, el adulto decide (sí o no) cada permiso opcional, uno por uno. Queda registrado con fecha y versión. */
export default function ExigirPermisos({ children }: { children?: ReactNode }) {
  const [lista, setLista] = useState<Consentimiento[] | null>(null);
  const [elegidas, setElegidas] = useState<Record<string, boolean>>({});
  const [paso, setPaso] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(() => {
    api<Consentimiento[]>("/consentimientos").then(setLista, () => setLista([]));
  }, []);
  useEffect(cargar, [cargar]);

  if (lista === null) return <Cargando variante="pantalla" />;
  const pendientes = INICIALES.filter((p) => {
    const c = lista.find((x) => x.tipo === p.tipo);
    return c !== undefined && (c.fecha === null || c.requiere_reaceptacion);
  });
  if (pendientes.length === 0) return <>{children ?? <Outlet />}</>;

  const actual = pendientes[Math.min(paso, pendientes.length - 1)];
  const elegido = typeof elegidas[actual.tipo] === "boolean";
  const ultimo = paso >= pendientes.length - 1;

  async function guardar() {
    setError(null);
    setOcupado(true);
    try {
      for (const p of pendientes) {
        await api(`/consentimientos/${p.tipo}`, { metodo: "PUT", cuerpo: { aceptado: elegidas[p.tipo] === true } });
      }
      cargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar. Inténtalo de nuevo.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <main className="pasos" data-testid="pantalla-permisos">
      <div className="pasos-caja">
        <div className="pasos-cab">
          <Logo tam={34} />
          <span className="suave" style={{ fontWeight: 600 }}>Paso {paso + 1} de {pendientes.length}</span>
        </div>
        <h1>Antes de empezar, tú decides</h1>
        <p className="suave" style={{ fontSize: "1.05rem" }}>
          Lee cada permiso y elige <strong>Sí</strong> o <strong>No</strong>. Tu decisión queda registrada con la fecha y puedes cambiarla cuando quieras.
          Respondas lo que respondas, NeuroBridge funciona.
        </p>
        <ol className="pasos-iconos" aria-label="Permisos por decidir">
          {pendientes.map((p, i) => {
            const decidido = typeof elegidas[p.tipo] === "boolean";
            const estado = i === paso ? "actual" : decidido ? "hecho" : "pendiente";
            const alcanzable = i <= paso || pendientes.slice(0, i).every((q) => typeof elegidas[q.tipo] === "boolean");
            return (
              <li key={p.tipo} className={`pi pi-${estado} pi-${p.color}`}>
                <button type="button" onClick={() => alcanzable && setPaso(i)} disabled={!alcanzable || ocupado}
                  aria-current={i === paso ? "step" : undefined} aria-label={`${p.corto}: ${decidido ? (elegidas[p.tipo] ? "aceptado" : "no aceptado") : "por decidir"}`}>
                  <span className="pi-circulo"><Icono nombre={estado === "hecho" ? (elegidas[p.tipo] ? "check" : "x") : p.icono} tam={18} grosor={2.2} /></span>
                  <span className="pi-nombre">{p.corto}</span>
                </button>
              </li>
            );
          })}
        </ol>

        <TarjetaPermiso key={actual.tipo} info={actual} guardado={lista.find((x) => x.tipo === actual.tipo)} abierto
          eleccion={elegido ? elegidas[actual.tipo] : null} ocupado={ocupado}
          onElegir={(v) => setElegidas((e) => ({ ...e, [actual.tipo]: v }))} />

        {error && <p className="error" role="alert">{error}</p>}
        <div className="pasos-nav">
          <button className="boton fantasma" onClick={() => setPaso((p) => Math.max(0, p - 1))} disabled={paso === 0 || ocupado}>
            <Icono nombre="atras" tam={18} /> Anterior
          </button>
          {ultimo ? (
            <button className="boton" disabled={!elegido || ocupado} onClick={guardar} data-testid="continuar-permisos">
              {ocupado ? "Guardando…" : "Guardar y empezar"} <Icono nombre="check" tam={18} />
            </button>
          ) : (
            <button className="boton" disabled={!elegido} onClick={() => setPaso((p) => p + 1)} data-testid="siguiente-permiso">
              Siguiente <Icono nombre="adelante" tam={18} />
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
