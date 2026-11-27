import { useCallback, useEffect, useState } from "react";
import { api } from "../api/cliente";
import type { Consentimiento } from "../api/tipos";
import { fechaHora } from "../reportes/etiquetas";
import TarjetaPermiso from "./TarjetaPermiso";
import { PERMISOS, infoDe } from "./permisosInfo";
import Cargando from "../marca/Cargando";
import PermisosNavegador from "./PermisosNavegador";
import { confirmar } from "../marca/Confirmar";

interface Fila { tipo: string; version: string; aceptado: boolean; fecha: string }

function Historial({ tipo }: { tipo: string }) {
  const [filas, setFilas] = useState<Fila[] | null>(null);
  return (
    <details className="perm-meta" onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open && filas === null && api<Fila[]>(`/consentimientos/${tipo}/historial`).then(setFilas, () => setFilas([]))}>
      <summary style={{ cursor: "pointer", fontWeight: 700 }}>Ver historial de decisiones</summary>
      {filas === null ? <Cargando variante="filas" /> : filas.length === 0 ? <p>Aún no hay decisiones registradas.</p> : (
        <ul>{filas.map((f, i) => <li key={i}>{fechaHora(f.fecha)} · {f.aceptado ? "Aceptado" : "No aceptado"} · versión {f.version}</li>)}</ul>
      )}
    </details>
  );
}

/** Pestaña «Permisos»: cada decisión se explica, se confirma con un clic y deja registro. */
export default function Consentimientos() {
  const [lista, setLista] = useState<Consentimiento[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const cargar = useCallback(() => {
    api<Consentimiento[]>("/consentimientos").then(setLista, (e) => setError(e instanceof Error ? e.message : "No se pudo cargar"));
  }, []);
  useEffect(cargar, [cargar]);

  async function elegir(tipo: string, aceptado: boolean) {
    const info = infoDe(tipo);
    if (!aceptado && tipo === "especialista" && !(await confirmar({ titulo: "¿Desactivar el acceso de especialistas?", texto: "Se quitarán todos los accesos de especialistas ahora mismo.", aceptar: "Desactivar", peligro: true }))) return;
    setError(null);
    setAviso(null);
    setOcupado(tipo);
    try {
      setLista(await api<Consentimiento[]>(`/consentimientos/${tipo}`, { metodo: "PUT", cuerpo: { aceptado } }));
      setAviso(`Guardado: «${info?.titulo ?? tipo}» → ${aceptado ? "aceptado" : "no aceptado"}. Quedó registrado con fecha y hora.${tipo === "camara" ? " Se aplica desde la próxima sesión de juego." : ""}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setOcupado(null);
    }
  }

  const conocidos = new Set<string>(PERMISOS.map((p) => p.tipo));
  return (
    <section data-testid="consentimientos">
      <div className="pagina-cab">
        <h2>Permisos y privacidad</h2>
        <p>Tú decides qué se activa. Cada cambio queda registrado con fecha y versión, para que siempre haya constancia de lo que aceptaste.</p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {aviso && <p className="exito" role="status">{aviso}</p>}
      {lista === null && !error && <Cargando variante="filas" />}
      <div className="perm-lista">
        {lista && PERMISOS.map((p) => {
          const c = lista.find((x) => x.tipo === p.tipo);
          return (
            <TarjetaPermiso key={p.tipo} info={p} guardado={c} eleccion={p.obligatorio ? true : c && c.fecha ? c.aceptado : null}
              ocupado={ocupado === p.tipo} onElegir={(v) => void elegir(p.tipo, v)}>
              {p.obligatorio ? null : <Historial tipo={p.tipo} />}
            </TarjetaPermiso>
          );
        })}
        {/* Un tipo que esta pantalla aún no conoce no debe romperla */}
        {lista?.filter((c) => !conocidos.has(c.tipo)).map((c) => (
          <div key={c.tipo} className="tarjeta"><strong>{c.tipo.replace(/_/g, " ")}</strong> · {c.aceptado ? "aceptado" : "no aceptado"}</div>
        ))}
      </div>
      <PermisosNavegador />
    </section>
  );
}
