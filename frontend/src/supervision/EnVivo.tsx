import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/cliente";
import { Icono, type NombreIcono } from "../marca/Iconos";
import { fechaHora, nombreHabilidad } from "../reportes/etiquetas";
import { pitido } from "./aviso";
import { expresion, porcentaje } from "./etiquetas";

export interface Vivo {
  nino_id: string;
  nombre: string;
  jugando: boolean;
  habilidad: string | null;
  hace_s: number | null;
  estado: { atencion: number | null; emocion: string | null; rostro: boolean | null; camara?: boolean; puntos: number; hechos: number | null; total: number | null } | null;
  sin_leer: number;
}
export interface Alerta {
  id: number;
  nino_id: string;
  nombre: string;
  motivo: string;
  accion: string;
  texto: string;
  creado_en: string;
  leida: boolean;
}

const ICONO: Record<string, NombreIcono> = { atencion_baja: "ojo", ausente: "usuario", malestar: "corazon", concentracion: "estrella" };
const CADA_MS = 4000;

/** Cómo van los niños ahora mismo y los avisos recientes. Solo etiquetas y números: nunca imágenes. */
export default function EnVivo() {
  const [vivos, setVivos] = useState<Vivo[] | null>(null);
  const [alertas, setAlertas] = useState<Alerta[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sonidoActivo, setSonidoActivo] = useState(false);
  const [nueva, setNueva] = useState<Alerta | null>(null);
  const mayorId = useRef<number | null>(null);
  const sonidoRef = useRef(sonidoActivo);
  sonidoRef.current = sonidoActivo;

  const cargar = useCallback(async () => {
    try {
      const [v, a] = await Promise.all([api<Vivo[]>("/supervision/vivo", { zona: true }), api<Alerta[]>("/supervision/alertas?limite=30", { zona: true })]);
      setVivos(v);
      setAlertas(a);
      setError(null);
      const maximo = a.reduce((m, x) => Math.max(m, x.id), 0);
      if (mayorId.current !== null) {
        const frescas = a.filter((x) => x.id > (mayorId.current ?? 0) && !x.leida);
        if (frescas.length > 0) {
          setNueva(frescas[0]);
          if (sonidoRef.current) pitido();
          window.setTimeout(() => setNueva(null), 8000);
        }
      }
      mayorId.current = maximo;
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo actualizar");
    }
  }, []);

  useEffect(() => {
    void cargar();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void cargar();
    }, CADA_MS);
    return () => window.clearInterval(id);
  }, [cargar]);

  async function marcarLeidas() {
    await api("/supervision/alertas/leer", { cuerpo: {}, zona: true });
    await cargar();
  }

  const sinLeer = alertas.filter((a) => !a.leida).length;
  return (
    <section>
      <div className="pagina-cab">
        <h2>En vivo</h2>
        <p>Se actualiza solo. El avance se ve siempre; la atención, la expresión y los avisos solo existen si la cámara está activada en Permisos.</p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {nueva && (
        <div className="tarjeta aviso-nuevo" role="status" data-testid="alerta-nueva">
          <strong>Nuevo aviso · {nueva.nombre}</strong>
          <p style={{ margin: "4px 0 0" }}>{nueva.texto}</p>
        </div>
      )}
      {vivos === null && !error && <p className="suave">Cargando…</p>}
      {vivos?.length === 0 && <p className="suave">Primero crea un perfil.</p>}
      {vivos?.map((v) => (
        <div key={v.nino_id} className="vivo-tarjeta" data-testid="tarjeta-vivo" data-jugando={v.jugando}>
          <div className="vivo-cab">
            <h3 style={{ margin: 0 }}>{v.nombre}</h3>
            <span className={`estado-punto ${v.jugando ? "vivo" : ""}`} data-testid="estado-vivo">
              {v.jugando ? `Jugando ahora · ${nombreHabilidad(v.habilidad ?? "")}` : "No está jugando"}
            </span>
          </div>
          {v.jugando && v.estado && v.estado.camara === false && (
            <p className="suave" style={{ margin: "10px 0 0", fontSize: "0.9rem" }} data-testid="sin-camara">
              Sesión sin cámara: solo se ve el avance. Para recibir avisos, activa la cámara en Permisos y empieza una sesión nueva.
            </p>
          )}
          {v.jugando && v.estado && (
            <div className="vivo-datos">
              <div className="vivo-dato"><small>Ejercicios</small><strong>{v.estado.hechos !== null && v.estado.total ? `${v.estado.hechos} de ${v.estado.total}` : "—"}</strong></div>
              <div className="vivo-dato">
                <small>Atención</small>
                <strong>{v.estado.atencion === null ? (v.estado.camara === false ? "Sin cámara" : "Sin lecturas") : porcentaje(v.estado.atencion)}</strong>
              </div>
              <div className="vivo-dato"><small>Expresión</small><strong>{v.estado.rostro === false ? "No se ve el rostro" : expresion(v.estado.emocion)}</strong></div>
              <div className="vivo-dato"><small>Estrellas</small><strong>{v.estado.puntos}</strong></div>
              <div className="vivo-dato"><small>Última señal</small><strong>hace {v.hace_s ?? 0} s</strong></div>
            </div>
          )}
        </div>
      ))}

      <div className="fila" style={{ justifyContent: "space-between", margin: "28px 0 12px" }}>
        <div className="seccion-titulo" style={{ margin: 0 }}>Avisos recientes {sinLeer > 0 && <span className="insignia" data-testid="sin-leer">{sinLeer}</span>}</div>
        <label className="fila" style={{ margin: 0 }}>
          <input type="checkbox" checked={sonidoActivo} onChange={(e) => setSonidoActivo(e.target.checked)} />
          <span>Sonido al llegar un aviso</span>
        </label>
      </div>
      {alertas.length === 0 ? (
        <p className="suave">Todavía no hay avisos. Aparecerán aquí cuando el sistema acompañe a tu hijo o hija.</p>
      ) : (
        <>
          <ul className="lista-alertas" data-testid="lista-alertas">
            {alertas.map((a) => (
              <li key={a.id} className={a.leida ? "" : "no-leida"}>
                <span className={`alerta-ico ${a.motivo}`}><Icono nombre={ICONO[a.motivo] ?? "info"} tam={16} /></span>
                <div style={{ flex: 1 }}>
                  <div>{a.texto}</div>
                  <small className="suave">{fechaHora(a.creado_en)}</small>
                </div>
                {!a.leida && <span className="etiqueta info">Nuevo</span>}
              </li>
            ))}
          </ul>
          {sinLeer > 0 && <p style={{ marginTop: 12 }}><button className="boton secundario pequeno" onClick={marcarLeidas}>Marcar todos como leídos</button></p>}
        </>
      )}
    </section>
  );
}
