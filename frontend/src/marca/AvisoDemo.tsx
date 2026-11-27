import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { useDialogo } from "../accesibilidad/useDialogo";
import { useAuth } from "../auth/AuthContext";
import { Icono, type NombreIcono } from "./Iconos";
import { useIntroActiva } from "./introEstado";

/* ---------------------------------------------------------------------------
   Aviso preventivo de la demostración (disclaimer) + evaluación profesional en camino.
   - En la pantalla de acceso hay un botón «Aviso importante» que lo abre cuando se quiera.
   - Al entrar a una cuenta se muestra solo, una vez por sesión del navegador, y hay que
     confirmar que se entendió para continuar.
   --------------------------------------------------------------------------- */

const CLAVE_VISTO = "nb-aviso-demo-visto";

const AVISOS: { ico: NombreIcono; titulo: string; texto: string }[] = [
  { ico: "investigacion", titulo: "Es un prototipo de demostración", texto: "NeuroBridge se presenta en una exposición académica. Funciona solo en este equipo (en local): no está publicado en internet ni es un servicio en producción." },
  { ico: "corazon", titulo: "No diagnostica ni trata", texto: "No es un dispositivo médico. No detecta, confirma ni descarta TDAH, TEA ni ninguna otra condición, y no reemplaza a docentes, psicólogos ni médicos." },
  { ico: "usuario", titulo: "Usa solo datos de prueba", texto: "Los perfiles de la demo (Luis, Sofía, Mateo) son ficticios. Durante la exposición, por favor no escribas nombres, correos ni datos reales de niños." },
  { ico: "camara", titulo: "La cámara no graba", texto: "La imagen se analiza dentro del navegador y se descarta al instante. Nunca se guardan ni se envían fotos o videos; solo quedan números (por ejemplo, «atención 0,7»)." },
  { ico: "ojo", titulo: "Las señales son aproximadas", texto: "La atención y las emociones se estiman con modelos que pueden equivocarse (luz, lentes, ángulo, rasgos de cada persona). Son una pista para acompañar, nunca una prueba." },
  { ico: "chispa", titulo: "La guía con IA puede fallar", texto: "El asistente usa un modelo de IA externo y da orientación general. No recibe el nombre ni la condición del niño. Ante una duda importante, consulta a un profesional." },
  { ico: "candado", titulo: "Seguridad en construcción", texto: "Hay contraseñas fuertes y cifradas, PIN para la zona de padres, sesiones que caducan y límites de intentos. Aun así, el sistema no ha pasado una auditoría de seguridad externa." },
  { ico: "documento", titulo: "Textos legales pendientes", texto: "Los términos de uso y la política de privacidad son borradores. Deben revisarse con un abogado según la Ley N.º 29733 de Protección de Datos Personales antes de usar la plataforma con familias reales." },
];

type Fase = "Convocatoria" | "Revisión" | "Ajustes" | "Validado";
const FASES: Fase[] = ["Convocatoria", "Revisión", "Ajustes", "Validado"];

const PROFESIONALES: { ico: NombreIcono; rol: string; revisa: string; fase: Fase }[] = [
  { ico: "libro", rol: "Docentes de inicial y primaria", revisa: "Que los ejercicios, los niveles y el lenguaje sean adecuados para cada edad.", fase: "Convocatoria" },
  { ico: "ninos", rol: "Docentes de educación especial e inclusiva", revisa: "Las adaptaciones para TDAH y TEA: pistas, pausas, ritmo y apoyos visuales.", fase: "Convocatoria" },
  { ico: "corazon", rol: "Psicólogos/as clínicos y educativos", revisa: "Cómo se le habla al niño, el manejo de la frustración y la forma de mostrar las emociones a la familia.", fase: "Convocatoria" },
  { ico: "especialista", rol: "Neuropediatría y psiquiatría infantil", revisa: "Que nada en la plataforma parezca un diagnóstico y que los avisos sean prudentes.", fase: "Convocatoria" },
  { ico: "audio", rol: "Terapia de lenguaje y ocupacional", revisa: "Lectura en voz alta, estímulos sensoriales, tiempos y accesibilidad.", fase: "Convocatoria" },
  { ico: "documento", rol: "Abogados/as en protección de datos y derechos del niño", revisa: "Consentimiento de los padres, uso de la cámara, datos de menores, términos y privacidad (Ley N.º 29733).", fase: "Convocatoria" },
  { ico: "permisos", rol: "Especialista en ciberseguridad", revisa: "Prueba de intrusión, manejo de contraseñas, sesiones y protección de los datos guardados.", fase: "Convocatoria" },
  { ico: "investigacion", rol: "Comité de ética", revisa: "Requisitos antes de cualquier prueba con niños reales: consentimiento informado, asentimiento del niño y retiro voluntario.", fase: "Convocatoria" },
];

/** Contenido completo del aviso (se usa en el botón de la entrada y en la ventana al entrar). */
function ContenidoAviso({ pestana, setPestana }: { pestana: "aviso" | "evaluacion"; setPestana: (p: "aviso" | "evaluacion") => void }) {
  return (
    <>
      <div className="segmento ad-tabs" role="tablist" aria-label="Contenido del aviso">
        <button role="tab" aria-selected={pestana === "aviso"} aria-checked={pestana === "aviso"} onClick={() => setPestana("aviso")}><Icono nombre="info" tam={15} /> Aviso importante</button>
        <button role="tab" aria-selected={pestana === "evaluacion"} aria-checked={pestana === "evaluacion"} onClick={() => setPestana("evaluacion")}><Icono nombre="especialista" tam={15} /> Evaluación profesional</button>
      </div>
      {pestana === "aviso" ? (
        <ul className="ad-lista" role="tabpanel">
          {AVISOS.map((a) => (
            <li key={a.titulo}>
              <span className="ad-ico" aria-hidden="true"><Icono nombre={a.ico} tam={18} /></span>
              <div><strong>{a.titulo}</strong><p>{a.texto}</p></div>
            </li>
          ))}
        </ul>
      ) : (
        <div role="tabpanel">
          <p className="ad-intro">
            Antes de usarse con familias reales, NeuroBridge pasará por la revisión de estos profesionales. <b>Está en camino:</b> todavía
            ninguna revisión está terminada, así que nada de lo que ves está validado clínica, pedagógica ni legalmente.
          </p>
          <div className="ad-fases" aria-hidden="true">{FASES.map((f, i) => <span key={f} className={i === 0 ? "activa" : ""}>{i + 1}. {f}</span>)}</div>
          <ul className="ad-profes">
            {PROFESIONALES.map((p) => (
              <li key={p.rol}>
                <span className="ad-ico" aria-hidden="true"><Icono nombre={p.ico} tam={18} /></span>
                <div className="ad-profe-texto"><strong>{p.rol}</strong><p>{p.revisa}</p></div>
                <span className="etiqueta pendiente ad-fase">
                  <span className="ad-pulso" aria-hidden="true" /> {p.fase === "Validado" ? "Validado" : `En camino · ${p.fase}`}
                </span>
              </li>
            ))}
          </ul>
          <p className="ad-pie">¿Eres profesional de alguna de estas áreas y quieres participar? Acércate al equipo en el stand.</p>
        </div>
      )}
    </>
  );
}

function Ventana({ titulo, onCerrar, obligatorio, onAceptar }: { titulo: string; onCerrar?: () => void; obligatorio?: boolean; onAceptar?: () => void }) {
  const [pestana, setPestana] = useState<"aviso" | "evaluacion">("aviso");
  const [entendido, setEntendido] = useState(false);
  const ref = useDialogo<HTMLDivElement>(true, obligatorio ? undefined : onCerrar);
  const id = useId();
  // En un portal: así ningún contenedor con animación o transform lo encierra ni lo recorta
  return createPortal(
    <div className="modal-fondo ad-fondo">
      <div className="modal ad-modal" role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} tabIndex={-1} ref={ref} data-testid="aviso-demo">
        <div className="ad-cab">
          <span className="ad-sello" aria-hidden="true"><Icono nombre="info" tam={22} /></span>
          <div>
            <h2 id={`${id}-t`}>{titulo}</h2>
            <p className="suave">Demostración en local para la exposición. Léelo antes de continuar.</p>
          </div>
          {!obligatorio && <button className="boton fantasma icono-solo" aria-label="Cerrar" onClick={onCerrar}><Icono nombre="x" tam={18} /></button>}
        </div>
        <div className="ad-cuerpo">
          <ContenidoAviso pestana={pestana} setPestana={setPestana} />
        </div>
        {obligatorio ? (
          <div className="ad-pie-acc">
            <label className="ad-check">
              <input type="checkbox" checked={entendido} onChange={(e) => setEntendido(e.target.checked)} />
              Entiendo que es una demostración, que no diagnostica y que debo usar solo datos de prueba.
            </label>
            <button className="boton" disabled={!entendido} onClick={onAceptar} data-testid="aviso-aceptar">Continuar</button>
          </div>
        ) : (
          <div className="ad-pie-acc"><span /><button className="boton" onClick={onCerrar}>Entendido</button></div>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Botón para la pantalla de acceso: abre el aviso cuando se quiera. */
export function BotonAviso({ className = "" }: { className?: string }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button type="button" className={`ad-boton ${className}`} onClick={() => setAbierto(true)} data-testid="boton-aviso">
        <Icono nombre="info" tam={16} /> Aviso importante (disclaimer)
      </button>
      {abierto && <Ventana titulo="Aviso importante" onCerrar={() => setAbierto(false)} />}
    </>
  );
}

/** Se monta una vez en la app: al entrar a una cuenta, muestra el aviso (una vez por sesión del navegador). */
export function AvisoAlEntrar() {
  const { estado } = useAuth();
  const introActiva = useIntroActiva();
  const [visto, setVisto] = useState(() => {
    try { return sessionStorage.getItem(CLAVE_VISTO) === "1"; } catch { return false; }
  });
  // Al cerrar sesión se vuelve a mostrar para la siguiente persona
  useEffect(() => {
    if (estado !== "anonimo") return;
    try { sessionStorage.removeItem(CLAVE_VISTO); } catch { /* sin almacenamiento */ }
    setVisto(false);
  }, [estado]);
  // Nunca encima de la intro: espera a que terminen el video y la bienvenida
  if (estado !== "autenticado" || visto || introActiva) return null;
  return (
    <Ventana
      titulo="Antes de empezar"
      obligatorio
      onAceptar={() => {
        try { sessionStorage.setItem(CLAVE_VISTO, "1"); } catch { /* sin almacenamiento */ }
        setVisto(true);
      }}
    />
  );
}
