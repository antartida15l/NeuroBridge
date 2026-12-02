import { useState, type FormEvent } from "react";
import { ApiError, api, guardarZona } from "../api/cliente";
import type { LecturaVision } from "../ia/useVision";
import { Icono, type NombreIcono } from "../marca/Iconos";
import type { TipoAyuda } from "./webrtc";
import { expresion, porcentaje } from "./etiquetas";
import { useDialogo } from "../accesibilidad/useDialogo";

/** Botón discreto de la pantalla de juego: pide el PIN para que el adulto vea la cámara y cómo va el niño. */
export function BotonPadres({ onClick }: { onClick: () => void }) {
  return (
    <button className="boton secundario pequeno icono-solo" aria-label="Modo padres: pide el PIN" title="Modo padres" onClick={onClick} data-testid="modo-padres">
      <Icono nombre="candado" tam={18} />
    </button>
  );
}

/** Pide el PIN sin salir del juego. Si es correcto, abre la zona de padres por unos minutos. */
export function PedirPin({ onOk, onCancelar }: { onOk: () => void; onCancelar: () => void }) {
  const caja = useDialogo(true, onCancelar);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setOcupado(true);
    try {
      const r = await api<{ zona_token: string; expira_en_min: number }>("/auth/pin/verificar", { cuerpo: { pin } });
      guardarZona(r.zona_token, r.expira_en_min);
      onOk();
    } catch (err) {
      setPin("");
      if (err instanceof ApiError && err.status === 403) setError("PIN incorrecto.");
      else if (err instanceof ApiError && err.status === 423) setError("Demasiados intentos. Espera unos minutos.");
      else if (err instanceof ApiError && err.status === 409) setError("Aún no hay un PIN: créalo en la zona de padres.");
      else setError("No se pudo verificar el PIN.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="modal-fondo" role="dialog" aria-modal="true" aria-label="Modo padres" data-testid="pedir-pin" ref={caja} tabIndex={-1}>
      <form className="modal" onSubmit={enviar} style={{ maxWidth: 360 }}>
        <h2>Modo padres</h2>
        <p className="suave">Escribe tu PIN para ver cómo va y hablarle. Los niños no pueden entrar aquí.</p>
        <label htmlFor="pin-padres">PIN</label>
        <input id="pin-padres" type="password" inputMode="numeric" autoComplete="off" maxLength={6} autoFocus required
          value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
        {error && <p className="error" role="alert" style={{ marginTop: 12 }}>{error}</p>}
        <div className="modal-acciones">
          <button className="boton secundario" type="button" onClick={onCancelar}>Cancelar</button>
          <button className="boton" type="submit" disabled={ocupado || pin.length < 4}>Entrar</button>
        </div>
      </form>
    </div>
  );
}

interface PanelProps {
  sinCamara?: boolean;
  visionError?: string | null;
  onReintentar?: () => void;
  hechos?: number;
  total?: number;
  lectura: LecturaVision | null;
  visionEstado: string;
  calibrado: boolean;
  puntos: number;
  bitacora: string[];
  onOcultar: () => void;
  /** Audio controlado por el adulto desde aquí */
  onDecir?: (texto: string) => void;
  onRepetir?: () => void;
  silencio?: boolean;
  onSilencio?: (v: boolean) => void;
  /** Ayudas en la pantalla del niño, además de la voz */
  onAyuda?: (tipo: TipoAyuda) => void;
}

const AYUDAS_LOCAL: [TipoAyuda, string, NombreIcono][] = [
  ["pista", "Pista", "chispa"],
  ["dibujo", "Dibujo", "ojo"],
  ["respirar", "Respirar", "respirar"],
  ["pausa", "Pausa", "pausa"],
  ["estrella", "Estrella", "estrella"],
];

function ControlesAyuda({ onAyuda }: Pick<PanelProps, "onAyuda">) {
  if (!onAyuda) return null;
  return (
    <>
      <h3>Ayudarle</h3>
      <div className="rv-ayudas" data-testid="controles-ayuda">
        {AYUDAS_LOCAL.map(([tipo, texto, ico]) => (
          <button key={tipo} className="boton secundario pequeno" onClick={() => onAyuda(tipo)} data-testid={`ayuda-${tipo}`}><Icono nombre={ico} tam={15} /> {texto}</button>
        ))}
      </div>
    </>
  );
}

const FRASES: [string, string][] = [
  ["¡Tú puedes!", "¡Tú puedes!"],
  ["Respira", "Respira conmigo. Inhala… y exhala."],
  ["¡Muy bien!", "¡Muy bien, sigue así!"],
  ["Mira aquí", "Mira la pantalla, por favor."],
];

function ControlesAudio({ onDecir, onRepetir, silencio, onSilencio }: Pick<PanelProps, "onDecir" | "onRepetir" | "silencio" | "onSilencio">) {
  if (!onDecir) return null;
  return (
    <>
      <h3>Hablarle</h3>
      <div className="botones-audio" data-testid="controles-audio">
        {onRepetir && <button className="boton secundario pequeno" onClick={onRepetir}><Icono nombre="repetir" tam={15} /> Repetir</button>}
        {FRASES.map(([corto, frase]) => (
          <button key={corto} className="boton secundario pequeno" title={frase} onClick={() => onDecir(frase)}><Icono nombre="audio" tam={15} /> {corto}</button>
        ))}
      </div>
      {onSilencio && (
        <p style={{ margin: "10px 0 0" }}>
          <button className="boton fantasma pequeno" onClick={() => onSilencio(!silencio)}>
            <Icono nombre={silencio ? "silencio" : "audio"} tam={15} /> {silencio ? "Audio silenciado: activar" : "Silenciar audio"}
          </button>
        </p>
      )}
    </>
  );
}

/** Lo que ve el adulto mientras supervisa. El vídeo nunca sale del navegador. */
export function PanelSupervision({ sinCamara = false, visionError = null, onReintentar, hechos = 0, total = 0, lectura, visionEstado, calibrado, puntos, bitacora, onOcultar, onDecir, onRepetir, silencio, onSilencio, onAyuda }: PanelProps) {
  const atencion = lectura?.atencion ?? null;
  const cerrar = (
    <p style={{ margin: "12px 0 0" }}>
      <button className="boton secundario pequeno" onClick={onOcultar} style={{ width: "100%" }}>Ocultar panel</button>
    </p>
  );
  if (sinCamara) {
    return (
      <div className="panel-supervision" data-testid="panel-supervision">
        <p style={{ fontWeight: 700, marginBottom: 4 }}>La cámara está desactivada en esta sesión.</p>
        <p className="suave" style={{ fontSize: "0.88rem" }}>
          Para usarla: Zona de padres → Permisos → Cámara, y empieza una sesión nueva. Mientras tanto ves el avance en «En vivo».
        </p>
        <dl className="datos-supervision">
          <dt>Ejercicio</dt><dd>{Math.min(hechos + 1, total)} de {total}</dd>
          <dt>Estrellas</dt><dd>{puntos}</dd>
        </dl>
        <ControlesAudio onDecir={onDecir} onRepetir={onRepetir} silencio={silencio} onSilencio={onSilencio} />
      <ControlesAyuda onAyuda={onAyuda} />
        {cerrar}
      </div>
    );
  }
  return (
    <div className="panel-supervision" data-testid="panel-supervision">
      <p className="suave" style={{ margin: "8px 0", fontSize: "0.82rem" }}>Esta imagen solo se ve en este equipo: no se guarda ni se envía.</p>
      {visionEstado === "cargando" && <p className="suave">Preparando la cámara…</p>}
      {visionEstado === "error" && (
        <div className="error" role="alert" data-testid="camara-error">
          <p style={{ margin: "0 0 8px" }}>La cámara no está disponible: {visionError ?? "error desconocido"} La sesión sigue sin ella.</p>
          {onReintentar && <button className="boton pequeno" onClick={onReintentar}>Reintentar cámara</button>}
        </div>
      )}
      <dl className="datos-supervision">
        <dt>Rostro</dt>
        <dd data-testid="sup-rostro">{lectura ? (lectura.rostro ? "detectado" : "no se detecta") : "esperando…"}</dd>
        <dt>Atención</dt>
        <dd data-testid="sup-atencion"><meter min={0} max={1} value={atencion ?? 0} aria-label="Atención" /> {porcentaje(atencion)}</dd>
        <dt>Expresión</dt>
        <dd data-testid="sup-emocion">{expresion(lectura?.emocion)}</dd>
        <dt>Monitor</dt>
        <dd>{calibrado ? "activo" : "calibrando…"}</dd>
        <dt>Estrellas</dt>
        <dd data-testid="sup-puntos">{puntos}</dd>
      </dl>
      {bitacora.length > 0 && (
        <ul className="bitacora" data-testid="sup-bitacora">
          {bitacora.slice(-4).map((b, i) => <li key={i}>{b}</li>)}
        </ul>
      )}
      <ControlesAudio onDecir={onDecir} onRepetir={onRepetir} silencio={silencio} onSilencio={onSilencio} />
      <ControlesAyuda onAyuda={onAyuda} />
      {cerrar}
    </div>
  );
}
