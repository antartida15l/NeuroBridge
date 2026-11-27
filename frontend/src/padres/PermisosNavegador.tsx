import { useCallback, useEffect, useState } from "react";
import { Icono, type NombreIcono } from "../marca/Iconos";

type Estado = "concedido" | "pendiente" | "bloqueado" | "no-disponible" | "revisando";

interface Recurso {
  id: "camera" | "microphone" | "notifications";
  ico: NombreIcono;
  titulo: string;
  para: string;
}

const RECURSOS: Recurso[] = [
  { id: "camera", ico: "camara", titulo: "Cámara", para: "Para medir la atención durante el juego. La imagen no se ve, no se guarda y no sale del equipo." },
  { id: "microphone", ico: "audio", titulo: "Micrófono", para: "Solo para las llamadas con un especialista, si las activas. El juego nunca usa el micrófono." },
  { id: "notifications", ico: "campana", titulo: "Notificaciones", para: "Para avisarte en esta pantalla si tu hijo o hija necesita ayuda mientras juega." },
];

const ETIQUETA: Record<Estado, string> = {
  concedido: "Permitido",
  pendiente: "Se pedirá al usarlo",
  bloqueado: "Bloqueado en el navegador",
  "no-disponible": "No disponible aquí",
  revisando: "Revisando…",
};

/** Lee el estado real del permiso en el navegador (sin pedirlo). */
async function leer(id: Recurso["id"]): Promise<Estado> {
  if (id === "notifications") {
    if (!("Notification" in window)) return "no-disponible";
    return Notification.permission === "granted" ? "concedido" : Notification.permission === "denied" ? "bloqueado" : "pendiente";
  }
  if (!navigator.mediaDevices?.getUserMedia) return "no-disponible";
  try {
    const p = await navigator.permissions.query({ name: id as PermissionName });
    return p.state === "granted" ? "concedido" : p.state === "denied" ? "bloqueado" : "pendiente";
  } catch {
    return "pendiente"; // Firefox/Safari no siempre dejan consultar: se sabrá al pedirlo
  }
}

/** Pide el permiso (solo cuando el adulto pulsa el botón) y suelta el dispositivo enseguida. */
async function pedir(id: Recurso["id"]): Promise<void> {
  if (id === "notifications") {
    await Notification.requestPermission();
    return;
  }
  const s = await navigator.mediaDevices.getUserMedia(id === "camera" ? { video: true } : { audio: true });
  s.getTracks().forEach((t) => t.stop());
}

/**
 * Permisos del NAVEGADOR (distintos de los consentimientos de NeuroBridge):
 * muestra si están permitidos, pendientes o bloqueados, y cómo desbloquearlos paso a paso.
 */
export default function PermisosNavegador() {
  const [estados, setEstados] = useState<Record<string, Estado>>({ camera: "revisando", microphone: "revisando", notifications: "revisando" });
  const [error, setError] = useState<string | null>(null);

  const refrescar = useCallback(async () => {
    const pares = await Promise.all(RECURSOS.map(async (r) => [r.id, await leer(r.id)] as const));
    setEstados(Object.fromEntries(pares));
  }, []);

  useEffect(() => {
    void refrescar();
    // Si la persona cambia el permiso desde el candado del navegador, la pantalla se actualiza sola
    const quitar: (() => void)[] = [];
    for (const r of RECURSOS) {
      if (r.id === "notifications") continue;
      navigator.permissions?.query({ name: r.id as PermissionName }).then((p) => {
        const f = () => void refrescar();
        p.addEventListener("change", f);
        quitar.push(() => p.removeEventListener("change", f));
      }, () => undefined);
    }
    window.addEventListener("focus", refrescar);
    return () => { quitar.forEach((q) => q()); window.removeEventListener("focus", refrescar); };
  }, [refrescar]);

  async function probar(r: Recurso) {
    setError(null);
    try {
      await pedir(r.id);
    } catch (e) {
      const n = e instanceof DOMException ? e.name : "";
      setError(n === "NotFoundError" ? `No se encontró ${r.titulo.toLowerCase()} en este equipo.`
        : n === "NotReadableError" ? `Otra aplicación está usando ${r.titulo.toLowerCase()}. Ciérrala y vuelve a probar.`
        : `El navegador no dio permiso para ${r.titulo.toLowerCase()}.`);
    }
    await refrescar();
  }

  const bloqueados = RECURSOS.filter((r) => estados[r.id] === "bloqueado");

  return (
    <section className="pn" aria-labelledby="pn-titulo" data-testid="permisos-navegador">
      <div className="pn-cab">
        <h3 id="pn-titulo">Permisos de este navegador</h3>
        <button className="boton fantasma pequeno" onClick={() => void refrescar()}><Icono nombre="repetir" tam={15} /> Revisar de nuevo</button>
      </div>
      <p className="suave pn-sub">Son distintos de los permisos de arriba: los da el navegador de este equipo. Solo se piden cuando pulsas «Probar».</p>
      {error && <p className="error" role="alert">{error}</p>}
      <ul className="pn-lista">
        {RECURSOS.map((r) => {
          const e = estados[r.id];
          return (
            <li key={r.id} className={`pn-item pn-${e}`}>
              <span className="pn-ico" aria-hidden="true"><Icono nombre={r.ico} tam={20} /></span>
              <div className="pn-texto">
                <strong>{r.titulo}</strong>
                <small>{r.para}</small>
              </div>
              <span className={`etiqueta pn-estado ${e === "concedido" ? "si" : e === "bloqueado" ? "no" : e === "pendiente" ? "pendiente" : ""}`} role="status">
                {e === "concedido" && <Icono nombre="check" tam={12} grosor={3} />} {ETIQUETA[e]}
              </span>
              {e === "pendiente" && <button className="boton secundario pequeno" onClick={() => void probar(r)}>Probar</button>}
            </li>
          );
        })}
      </ul>
      {bloqueados.length > 0 && (
        <div className="pn-ayuda" role="alert">
          <strong><Icono nombre="info" tam={16} /> Cómo desbloquear {bloqueados.map((b) => b.titulo.toLowerCase()).join(" y ")}</strong>
          <ol>
            <li>Pulsa el <b>candado</b> (o el ícono de ajustes) a la izquierda de la dirección de la página.</li>
            <li>Busca {bloqueados.map((b) => `«${b.titulo}»`).join(" y ")} y elige <b>Permitir</b>.</li>
            <li>Recarga la página. Esta lista se actualiza sola.</li>
          </ol>
          <small>En Windows, revisa también Configuración → Privacidad → Cámara / Micrófono → «Permitir que las aplicaciones de escritorio accedan».</small>
        </div>
      )}
    </section>
  );
}
