import { useEffect, useState } from "react";
import { api } from "../api/cliente";
import type { Nino } from "../api/tipos";
import { AJUSTE_NINO_INICIAL, PREF_INICIAL, SENSIBILIDAD, usePreferenciasAvisos, type AjusteNino, type Motivo, type PerfilDeteccion, type PreferenciasAvisos } from "../avisos/preferencias";
import { avatarDe } from "../ninos/avatar";
import { Icono, type NombreIcono } from "../marca/Iconos";

const NINO: { k: keyof PreferenciasAvisos; ico: NombreIcono; t: string; d: string }[] = [
  { k: "voz_distraccion", ico: "ojo", t: "Recordarle que mire la pantalla", d: "Con voz amable, cuando la cámara ve que se distrajo." },
  { k: "voz_ausente", ico: "usuario", t: "Avisarle si se aleja", d: "Si no se ve su cara por un rato." },
  { k: "juego_malestar", ico: "corazon", t: "Ofrecerle un juego si parece decaído", d: "Un minijuego corto para cambiar de ánimo." },
  { k: "pausas_sugeridas", ico: "pausa", t: "Sugerirle pausas", d: "Si la distracción sigue después de los avisos." },
  { k: "apoyo_automatico", ico: "chispa", t: "Darle pistas cuando le cuesta", d: "Si falla seguido o se distrae, aparecen pistas y, si hace falta, un ejemplo resuelto." },
  { k: "usar_expresion", ico: "corazon", t: "Usar la expresión de su cara para decidir", d: "Apágalo si su cara no suele mostrar cómo se siente (pasa a menudo en el autismo). Se seguirá registrando, pero solo decidirán la mirada y sus respuestas." },
];

const PADRE: { m: Motivo; ico: NombreIcono; t: string }[] = [
  { m: "atencion_baja", ico: "ojo", t: "Cuando se distrae" },
  { m: "ausente", ico: "usuario", t: "Cuando se aleja de la pantalla" },
  { m: "malestar", ico: "corazon", t: "Cuando parece decaído o frustrado" },
  { m: "concentracion", ico: "estrella", t: "Cuando gana una estrella de concentración" },
];

const ORDEN: PreferenciasAvisos["sensibilidad"][] = ["tranquila", "equilibrada", "atenta"];

const PERFILES: { k: PerfilDeteccion; t: string; d: string }[] = [
  { k: "estandar", t: "Estándar", d: "Cuenta hacia dónde mira la cabeza y los ojos, y su expresión." },
  { k: "tdah", t: "TDAH", d: "Se mueve y mira alrededor sin dejar de trabajar: la mirada pesa menos y espera un poco más antes de avisarle." },
  { k: "tea", t: "TEA", d: "El contacto visual y la expresión pueden ser distintos sin que signifique distracción ni malestar: no deciden los avisos (se siguen registrando)." },
];

/** Fase B: la familia decide cómo y cuánto se le avisa al niño, y qué avisos le llegan a ella. */
export default function Avisos() {
  const { pref, listo, guardar } = usePreferenciasAvisos();
  const [ninos, setNinos] = useState<Nino[]>([]);
  useEffect(() => {
    api<Nino[]>("/ninos").then(setNinos, () => undefined);
  }, []);
  const [borrador, setBorrador] = useState<PreferenciasAvisos>(pref);
  const [estado, setEstado] = useState<"" | "guardando" | "ok" | "error">("");
  useEffect(() => setBorrador(pref), [pref]);

  const cambiado = JSON.stringify(borrador) !== JSON.stringify(pref);
  const poner = (p: Partial<PreferenciasAvisos>) => {
    setBorrador((b) => ({ ...b, ...p }));
    setEstado("");
  };
  async function enviar() {
    setEstado("guardando");
    try {
      await guardar(borrador);
      setEstado("ok");
    } catch {
      setEstado("error");
    }
  }
  const cfg = SENSIBILIDAD[borrador.sensibilidad];
  const ajuste = (id: string): AjusteNino => ({ ...AJUSTE_NINO_INICIAL, ...(borrador.ninos?.[id] ?? {}) });
  const ponerNino = (id: string, cambio: Partial<AjusteNino>) => poner({ ninos: { ...(borrador.ninos ?? {}), [id]: { ...ajuste(id), ...cambio } } });

  return (
    <section data-testid="avisos">
      <div className="pagina-cab">
        <h2>Avisos</h2>
        <p>Tú decides cómo acompaña NeuroBridge a tu hijo o hija cuando se distrae, y qué avisos te llegan a ti.</p>
      </div>
      {!listo && <p className="suave">Cargando tus ajustes…</p>}

      {ninos.length > 0 && (
        <>
          <h3 className="av-titulo">Ajustes de cada niño</h3>
          <p className="suave" style={{ marginTop: -6 }}>Si declaraste una condición en su perfil, elige aquí el mismo tipo. No es un diagnóstico: solo cambia cómo se interpreta su cámara.</p>
          <div className="av-ninos">
            {ninos.map((n) => {
              const a = ajuste(n.id);
              const av = avatarDe(n.id);
              return (
                <div key={n.id} className="av-nino" data-testid={`ajuste-${n.id}`}>
                  <div className="av-nino-cab">
                    <span className="perfil-avatar" style={{ background: av.fondo, width: 42, height: 42, borderRadius: 14 }} aria-hidden="true"><Icono nombre={av.ico} tam={22} /></span>
                    <strong>{n.nombre}</strong>
                  </div>
                  <div className="segmento" role="radiogroup" aria-label={`Cómo leer la cámara de ${n.nombre}`} style={{ marginLeft: 0 }}>
                    {PERFILES.map((p) => (
                      <button key={p.k} type="button" role="radio" aria-checked={a.perfil === p.k} className={a.perfil === p.k ? "activo" : ""} onClick={() => ponerNino(n.id, { perfil: p.k })}>{p.t}</button>
                    ))}
                  </div>
                  <p className="av-nino-txt">{PERFILES.find((p) => p.k === a.perfil)?.d}</p>
                  <div className="av-fila av-fila-sola" onClick={() => ponerNino(n.id, { leer_en_voz: !a.leer_en_voz })}>
                    <span className="av-ico" aria-hidden="true"><Icono nombre="audio" tam={18} /></span>
                    <span className="av-txt" id={`leer-${n.id}`}><strong>Aún no lee: leerle todo en voz alta</strong><span>Lee sola cada pregunta, sus respuestas y las pistas, y le dice qué actividades puede elegir.</span></span>
                    <button type="button" role="switch" aria-checked={a.leer_en_voz} aria-labelledby={`leer-${n.id}`} className="interruptor"
                      onClick={(e) => { e.stopPropagation(); ponerNino(n.id, { leer_en_voz: !a.leer_en_voz }); }} data-testid={`leer-voz-${n.id}`} />
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <h3 className="av-titulo">¿Qué tan seguido le hablamos?</h3>
      <div className="av-sensibilidad" role="radiogroup" aria-label="Sensibilidad de los avisos">
        {ORDEN.map((k, i) => (
          <button key={k} type="button" role="radio" aria-checked={borrador.sensibilidad === k} className="av-opcion" onClick={() => poner({ sensibilidad: k })} data-testid={`sens-${k}`}>
            <span className="av-ondas" aria-hidden="true">{[0, 1, 2].map((n) => <i key={n} className={n <= i ? "on" : ""} />)}</span>
            <strong>{SENSIBILIDAD[k].titulo}</strong>
            <span>{SENSIBILIDAD[k].texto}</span>
            <small>Cada {SENSIBILIDAD[k].espera_s} s como mínimo · hasta {SENSIBILIDAD[k].max} por sesión</small>
          </button>
        ))}
      </div>

      <div className="av-ejemplo" aria-live="polite">
        <Icono nombre="info" tam={18} />
        <span>
          Con «{cfg.titulo}», si se distrae varias veces seguidas le hablaremos <b>como máximo cada {cfg.espera_s} segundos</b> y <b>{cfg.max} veces por sesión</b>.
          Las demás veces lo verás en «En vivo», sin que le hablemos.
        </span>
      </div>

      <h3 className="av-titulo">Qué hace NeuroBridge con tu hijo o hija</h3>
      <div className="av-lista">
        {NINO.map((x) => (
          <div key={x.k} className="av-fila" onClick={() => poner({ [x.k]: !borrador[x.k] } as Partial<PreferenciasAvisos>)}>
            <span className="av-ico" aria-hidden="true"><Icono nombre={x.ico} tam={18} /></span>
            <span className="av-txt" id={`av-${x.k}`}><strong>{x.t}</strong><span>{x.d}</span></span>
            <button type="button" role="switch" aria-checked={Boolean(borrador[x.k])} aria-labelledby={`av-${x.k}`} className="interruptor"
              onClick={(e) => { e.stopPropagation(); poner({ [x.k]: !borrador[x.k] } as Partial<PreferenciasAvisos>); }} />
          </div>
        ))}
      </div>

      <h3 className="av-titulo">Qué avisos te llegan a ti</h3>
      <p className="suave" style={{ marginTop: -6 }}>En «En vivo», con sonido o notificación si los activas allí. Igual quedan todos en la lista.</p>
      <div className="av-lista">
        {PADRE.map((x) => {
          const on = borrador.avisar_padre.includes(x.m);
          return (
            <div key={x.m} className="av-fila" onClick={() => poner({ avisar_padre: on ? borrador.avisar_padre.filter((m) => m !== x.m) : [...borrador.avisar_padre, x.m] })}>
              <span className="av-ico" aria-hidden="true"><Icono nombre={x.ico} tam={18} /></span>
              <span className="av-txt" id={`avp-${x.m}`}><strong>{x.t}</strong></span>
              <button type="button" role="switch" aria-checked={on} aria-labelledby={`avp-${x.m}`} className="interruptor"
                onClick={(e) => { e.stopPropagation(); poner({ avisar_padre: on ? borrador.avisar_padre.filter((m) => m !== x.m) : [...borrador.avisar_padre, x.m] }); }} />
            </div>
          );
        })}
      </div>

      <div className={`av-barra ${cambiado || estado ? "visible" : ""}`}>
        <span role="status">
          {estado === "ok" ? <><Icono nombre="check" tam={16} /> Guardado. Se aplica desde la próxima sesión.</> : estado === "error" ? "No se pudo guardar. Revisa tu conexión." : cambiado ? "Tienes cambios sin guardar." : ""}
        </span>
        <div className="fila" style={{ gap: 8, margin: 0 }}>
          {cambiado && <button className="boton fantasma pequeno" onClick={() => setBorrador(pref)}>Deshacer</button>}
          <button className="boton" disabled={!cambiado || estado === "guardando"} onClick={() => void enviar()} data-testid="guardar-avisos">
            {estado === "guardando" ? "Guardando…" : "Guardar cambios"}
          </button>
        </div>
      </div>
      <p className="suave" style={{ fontSize: "0.85rem", marginTop: 16 }}>
        <button className="enlace" onClick={() => poner(PREF_INICIAL)}>Volver a los valores recomendados</button>
      </p>
    </section>
  );
}
