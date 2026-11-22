import { useState, type ReactNode } from "react";
import type { Consentimiento } from "../api/tipos";
import { Icono } from "../marca/Iconos";
import { fechaCorta } from "../reportes/etiquetas";
import type { InfoPermiso } from "./permisosInfo";

interface Props {
  info: InfoPermiso;
  guardado?: Consentimiento;
  /** Elección marcada en pantalla (null = aún no elige). */
  eleccion: boolean | null;
  onElegir?: (aceptado: boolean) => void;
  ocupado?: boolean;
  /** Muestra el detalle abierto desde el principio (pantalla de primera vez). */
  abierto?: boolean;
  children?: ReactNode;
}

/** Un permiso explicado con calma: un resumen y, al abrirlo, qué hace, qué NO hace y por qué lo pedimos. */
export default function TarjetaPermiso({ info, guardado, eleccion, onElegir, ocupado, abierto = false, children }: Props) {
  const [ver, setVer] = useState(abierto);
  const pendiente = eleccion === null && info.decisionInicial;
  const etiqueta = info.obligatorio ? (
    <span className="etiqueta info">Obligatorio</span>
  ) : pendiente ? (
    <span className="etiqueta pendiente">Falta decidir</span>
  ) : eleccion === true ? (
    <span className="etiqueta si"><Icono nombre="check" tam={13} grosor={3} /> Activado</span>
  ) : (
    <span className="etiqueta">No activado</span>
  );

  return (
    <article className={`perm ${pendiente ? "pendiente" : ""}`} data-testid={`permiso-${info.tipo}`}>
      <div className="perm-cab">
        <div className={`perm-ico ${info.color === "azul" ? "" : info.color}`}><Icono nombre={info.icono} tam={22} /></div>
        <div className="perm-cab-texto">
          <h3>{info.titulo}</h3>
          <p>{info.resumen}</p>
        </div>
        {etiqueta}
      </div>

      {ver && (
        <div className="perm-detalle">
          <div className="perm-cols">
            <div className="hace">
              <h4><Icono nombre="check" tam={14} grosor={3} /> Qué hace</h4>
              <ul>{info.hace.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
            <div className="nohace">
              <h4><Icono nombre="x" tam={14} grosor={3} /> Qué no hace</h4>
              <ul>{info.noHace.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
          </div>
          <div className="perm-porque"><strong>¿Por qué te lo pedimos?</strong>{info.porque}</div>
        </div>
      )}

      <div className="perm-pie-tarjeta">
        <button type="button" className="perm-ver" onClick={() => setVer((v) => !v)} aria-expanded={ver}>
          <Icono nombre="info" tam={16} /> {ver ? "Ocultar detalles" : "Qué hace y por qué lo pedimos"}
        </button>
        {!info.obligatorio && (
          <div className="segmento" role="radiogroup" aria-label={`Decisión sobre: ${info.titulo}`}>
            <button type="button" role="radio" aria-checked={eleccion === true} className="si" disabled={ocupado} onClick={() => onElegir?.(true)} data-testid={`si-${info.tipo}`}>
              {eleccion === true && <Icono nombre="check" tam={15} grosor={3} />} Sí, acepto
            </button>
            <button type="button" role="radio" aria-checked={eleccion === false} className="no" disabled={ocupado} onClick={() => onElegir?.(false)} data-testid={`no-${info.tipo}`}>
              {eleccion === false && <Icono nombre="check" tam={15} grosor={3} />} No, gracias
            </button>
          </div>
        )}
      </div>

      {info.obligatorio ? (
        <p className="perm-meta">
          Aceptados al crear tu cuenta{guardado?.fecha ? ` el ${fechaCorta(guardado.fecha)}` : ""}. Para retirarlos, elimina la cuenta desde «Mi cuenta».
        </p>
      ) : guardado?.fecha ? (
        <p className="perm-meta">
          Última decisión: {guardado.aceptado ? "aceptado" : "no aceptado"} el {fechaCorta(guardado.fecha)} · versión {guardado.version_aceptada}
          {guardado.requiere_reaceptacion && " · El texto cambió: confirma de nuevo."}
        </p>
      ) : null}
      {children}
    </article>
  );
}
