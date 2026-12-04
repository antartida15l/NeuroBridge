import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/cliente";
import type { Nino } from "../api/tipos";
import { Icono } from "../marca/Iconos";
import { avatarDe } from "../ninos/avatar";
import { confirmar } from "../marca/Confirmar";
import { AJUSTE_NINO_INICIAL, cargarPreferencias, type PreferenciasAvisos } from "../avisos/preferencias";
import { ESTILOS, sugerenciaPara, type Estilo } from "../aprendizaje/escenas";
import { ajustesDeVarias, alternar, CONDICIONES, NOMBRE_PERFIL, normalizar, porQueFiltroVarias, textoCondiciones, type Condicion } from "../avisos/condiciones";
import "../aprendizaje/aprendizaje.css";


/** Qué cambia con la condición elegida: se ve ANTES de crear el perfil, para que nada sea una sorpresa. */
/** Condiciones declaradas: se puede marcar más de una (por ejemplo TDAH y dislexia). */
function ElegirCondiciones({ valor, onCambio, titulo }: { valor: string[]; onCambio: (v: Condicion[]) => void; titulo: string }) {
  return (
    <fieldset className="condiciones-chips" data-testid="elegir-condiciones">
      <legend>{titulo}</legend>
      <p className="suave">Puedes marcar más de una.</p>
      <div className="estilo-chips">
        {CONDICIONES.map((c) => (
          <button key={c.valor} type="button" role="checkbox" aria-checked={valor.includes(c.valor)} className={valor.includes(c.valor) ? "activo" : ""}
            onClick={() => onCambio(alternar(valor, c.valor))} data-testid={`cond-${c.valor}`}>
            {valor.includes(c.valor) && <Icono nombre="check" tam={14} grosor={3} />} {c.texto}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function AjustesCondicion({ condiciones, calmadas, onCalmadas }: { condiciones: string[]; calmadas: boolean; onCalmadas: (v: boolean) => void }) {
  const a = ajustesDeVarias(condiciones);
  const varias = normalizar(condiciones).length > 1;
  return (
    <div className="ajustes-condicion" data-testid="ajustes-condicion">
      <strong>Con esta opción, NeuroBridge empieza así (todo se puede cambiar después):</strong>
      <ul>
        <li><Icono nombre="camara" tam={16} /> <span><b>Filtro de la cámara: {NOMBRE_PERFIL[a.perfil]}.</b> {porQueFiltroVarias(condiciones)}</span></li>
        <li><Icono nombre="pausa" tam={16} /> <span><b>Ritmo:</b> sesiones de hasta {a.sesionMin} minutos, con una pausa cada {a.pausaCadaMin}.{varias ? " Con varias condiciones se usa el ritmo más corto." : ""}</span></li>
      </ul>
      <label className="estilo-auto">
        <input type="checkbox" checked={calmadas} onChange={(e) => onCalmadas(e.target.checked)} data-testid="calmadas-registro" />
        <span>Animaciones calmadas: sin saltos ni confeti, y sin juegos que se mueven{a.calmadas ? " (recomendado con TEA)" : ""}</span>
      </label>
    </div>
  );
}

const PASOS = [
  { t: "Crea su perfil", d: "Con el formulario de abajo. Toma un minuto." },
  { t: "Decide los permisos", d: "En «Permisos». La cámara es opcional: sin ella todo funciona igual." },
  { t: "Deja que juegue", d: "Toca «NeuroBridge» arriba y elige su perfil." },
  { t: "Mira su avance", d: "En «Reporte», después de las primeras sesiones." },
];

export default function ListaNinos() {
  const [ninos, setNinos] = useState<Nino[]>([]);
  const [nombre, setNombre] = useState("");
  const [edad, setEdad] = useState("8");
  const [condiciones, setCondiciones] = useState<string[]>(["ninguna"]);
  const claveCond = normalizar(condiciones).join(",");
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [recien, setRecien] = useState<string | null>(null);
  // Estilo de aprendizaje: se sugiere según la condición; la familia elige y puede dejar que el sistema lo ajuste
  const sugerencia = sugerenciaPara(normalizar(condiciones));
  const [estilo, setEstilo] = useState<Estilo>(sugerencia.estilos[0]);
  const [estiloAuto, setEstiloAuto] = useState(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setEstilo(sugerencia.estilos[0]), [claveCond]);
  const [calmadas, setCalmadas] = useState(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setCalmadas(ajustesDeVarias(condiciones).calmadas), [claveCond]);
  // Editar un perfil ya creado (nombre, edad y condición declarada)
  const [editando, setEditando] = useState<{ id: string; nombre: string; edad: string; condiciones: string[]; original: string } | null>(null);
  const [avisoEdicion, setAvisoEdicion] = useState<string | null>(null);

  const cargar = useCallback(() => api<Nino[]>("/ninos").then(setNinos, (e) => setError(e.message)), []);
  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function crear(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setOcupado(true);
    try {
      const nuevo = await api<Nino>("/ninos", { zona: true, cuerpo: { nombre, edad: Number(edad), condiciones: normalizar(condiciones) } });
      // Si no se pudiera guardar el estilo, el perfil queda creado igual (con el estilo mixto)
      try {
        const p = await cargarPreferencias();
        // El filtro de la cámara sigue a la condición declarada (antes quedaba siempre en «Estándar»)
        const ninosPref = { ...p.ninos, [nuevo.id]: { ...AJUSTE_NINO_INICIAL, estilo, estilo_auto: estiloAuto,
          perfil: ajustesDeVarias(condiciones).perfil, animaciones: calmadas ? "calmadas" as const : "normales" as const } };
        await api<PreferenciasAvisos>("/preferencias-avisos", { metodo: "PUT", zona: true, cuerpo: { ...p, ninos: ninosPref } });
      } catch {
        /* se puede cambiar luego en «Aprendizaje» */
      }
      setRecien(nombre.trim());
      setNombre("");
      setCondiciones(["ninguna"]);
      setEditando(null);
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear el perfil");
    } finally {
      setOcupado(false);
    }
  }

  async function borrar(n: Nino) {
    if (!(await confirmar({ titulo: `¿Eliminar el perfil de ${n.nombre}?`, texto: "Se borrarán también todas sus sesiones. No se puede deshacer.", aceptar: "Eliminar perfil", peligro: true }))) return;
    try {
      await api(`/ninos/${n.id}`, { metodo: "DELETE", zona: true });
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar");
    }
  }

  async function empezarEdicion(n: Nino) {
    setAvisoEdicion(null);
    try {
      const r = await api<{ condicion: string; condiciones?: string[] }>(`/ninos/${n.id}/condicion`, { zona: true });
      const lista = normalizar(r.condiciones ?? [r.condicion]);
      setEditando({ id: n.id, nombre: n.nombre, edad: String(n.edad), condiciones: lista, original: lista.join(",") });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo abrir el perfil");
    }
  }

  async function guardarEdicion(e: FormEvent) {
    e.preventDefault();
    if (!editando) return;
    setError(null);
    const lista = normalizar(editando.condiciones);
    const cambio = lista.join(",") !== editando.original;
    try {
      await api(`/ninos/${editando.id}`, { metodo: "PATCH", zona: true,
        cuerpo: { nombre: editando.nombre, edad: Number(editando.edad), ...(cambio ? { condiciones: lista } : {}) } });
      let aviso = "Cambios guardados.";
      if (cambio) {
        // Nueva condición: se ajusta el filtro de la cámara (y las animaciones calmadas si ahora es TEA)
        const a = ajustesDeVarias(lista);
        const p = await cargarPreferencias();
        const actual = { ...AJUSTE_NINO_INICIAL, ...(p.ninos?.[editando.id] ?? {}) };
        const nuevo = { ...actual, perfil: a.perfil, ...(a.calmadas ? { animaciones: "calmadas" as const } : {}) };
        await api<PreferenciasAvisos>("/preferencias-avisos", { metodo: "PUT", zona: true, cuerpo: { ...p, ninos: { ...p.ninos, [editando.id]: nuevo } } });
        aviso = `Cambios guardados. El filtro de la cámara ahora es ${NOMBRE_PERFIL[a.perfil]} y el ritmo de sus sesiones se ajustó a la nueva condición.`;
      }
      setEditando(null);
      setAvisoEdicion(aviso);
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar");
    }
  }

  const cambiarEdad = (d: number) => setEdad((x) => String(Math.min(18, Math.max(3, (Number(x) || 8) + d))));
  const vista = avatarDe(nombre.trim() || "nuevo");

  return (
    <section>
      <div className="pagina-cab">
        <h2>Perfiles</h2>
        <p>Cada niño o niña tiene su propio perfil, con su nivel y su avance.</p>
      </div>

      {ninos.length === 0 && (
        <ol className="pasos-lista" data-testid="primeros-pasos" aria-label="Primeros pasos">
          {PASOS.map((p, i) => (
            <li key={p.t} className={i === 0 ? "actual" : ""}>
              <span className="pasos-lista-n" aria-hidden="true">{i + 1}</span>
              <div><strong>{p.t}</strong><span>{p.d}</span></div>
            </li>
          ))}
        </ol>
      )}

      {recien && (
        <div className="aviso-ok" role="status" data-testid="perfil-creado">
          <span className="aviso-ok-ico"><Icono nombre="check" tam={22} grosor={2.6} /></span>
          <div><strong>¡Listo! {recien} ya puede jugar.</strong><span>Su perfil aparece abajo y en la pantalla de inicio.</span></div>
          <Link className="boton" to="/"><Icono nombre="jugar" tam={14} relleno /> Ir a jugar</Link>
        </div>
      )}

      {ninos.length > 0 && (
        <div className="perfiles">
          {ninos.map((n) => {
            const a = avatarDe(n.id);
            return (
              <div key={n.id} className="perfil">
                <span className="perfil-avatar" style={{ background: a.fondo }} aria-hidden="true"><Icono nombre={a.ico} tam={28} /></span>
                <div className="perfil-txt">
                  <strong>{n.nombre}</strong>
                  <span>{n.edad} años</span>
                </div>
                <Link className="boton secundario pequeno" to={`/jugar/${n.id}`}><Icono nombre="jugar" tam={13} relleno /> Jugar</Link>
                <button className="boton fantasma pequeno" onClick={() => void empezarEdicion(n)} data-testid={`editar-${n.id}`}>Editar</button>
                <button className="boton fantasma pequeno icono-solo perfil-borrar" onClick={() => void borrar(n)} aria-label={`Eliminar el perfil de ${n.nombre}`} title="Eliminar perfil">
                  <Icono nombre="basura" tam={18} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {avisoEdicion && <p className="aviso-ok-texto" role="status" data-testid="aviso-edicion">{avisoEdicion}</p>}
      {editando && (
        <form className="tarjeta form-perfil" onSubmit={guardarEdicion} data-testid="editar-perfil" aria-label={`Editar el perfil de ${editando.nombre}`}>
          <h3 style={{ margin: 0 }}>Editar a {editando.nombre}</h3>
          <div className="form-perfil-campos">
            <div>
              <label htmlFor="e-nombre">Nombre</label>
              <input id="e-nombre" type="text" required maxLength={60} value={editando.nombre} onChange={(e) => setEditando({ ...editando, nombre: e.target.value })} />
            </div>
            <div>
              <label htmlFor="e-edad">Edad</label>
              <input id="e-edad" type="number" min={3} max={18} required value={editando.edad} onChange={(e) => setEditando({ ...editando, edad: e.target.value })} />
            </div>
          </div>
          <ElegirCondiciones titulo="Condición declarada" valor={editando.condiciones} onCambio={(v) => setEditando({ ...editando, condiciones: v })} />
          {normalizar(editando.condiciones).join(",") !== editando.original && (
            <p className="estilo-sugerencia"><Icono nombre="chispa" tam={16} />
              <span>Con {textoCondiciones(editando.condiciones)}, al guardar el filtro de la cámara pasará a <strong>{NOMBRE_PERFIL[ajustesDeVarias(editando.condiciones).perfil]}</strong> y el ritmo a sesiones de hasta {ajustesDeVarias(editando.condiciones).sesionMin} minutos con pausa cada {ajustesDeVarias(editando.condiciones).pausaCadaMin}. Su estilo de aprendizaje no cambia.</span></p>
          )}
          <div className="fila">
            <button className="boton" type="submit">Guardar cambios</button>
            <button className="boton secundario" type="button" onClick={() => setEditando(null)}>Cancelar</button>
          </div>
        </form>
      )}

      <form className="tarjeta form-perfil" onSubmit={crear}>
        <div className="form-perfil-cab">
          <span className="perfil-avatar" style={{ background: vista.fondo }} aria-hidden="true"><Icono nombre={nombre.trim() ? vista.ico : "mas"} tam={28} /></span>
          <div>
            <h3 style={{ margin: 0 }}>Agregar un perfil</h3>
            <p className="suave" style={{ margin: 0 }}>{nombre.trim() ? `Así se verá ${nombre.trim()} al elegir quién juega.` : "Solo necesitas su nombre y su edad."}</p>
          </div>
        </div>
        <div className="form-perfil-campos">
          <div>
            <label htmlFor="n-nombre">Nombre</label>
            <input id="n-nombre" type="text" required maxLength={60} autoComplete="off" placeholder="Por ejemplo, Luis" value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </div>
          <div>
            <label htmlFor="n-edad">Edad</label>
            <div className="paso-num">
              <button type="button" onClick={() => cambiarEdad(-1)} aria-label="Restar un año" disabled={Number(edad) <= 3}><Icono nombre="resta" tam={18} /></button>
              <input id="n-edad" type="number" min={3} max={18} required inputMode="numeric" value={edad} onChange={(e) => setEdad(e.target.value)} />
              <button type="button" onClick={() => cambiarEdad(1)} aria-label="Sumar un año" disabled={Number(edad) >= 18}><Icono nombre="suma" tam={18} /></button>
            </div>
          </div>
        </div>
        <ElegirCondiciones titulo="Condición declarada (opcional)" valor={condiciones} onCambio={setCondiciones} />
        <AjustesCondicion condiciones={condiciones} calmadas={calmadas} onCalmadas={setCalmadas} />
        <fieldset className="estilo-registro" data-testid="estilo-registro">
          <legend>¿Cómo aprende mejor?</legend>
          <p className="estilo-sugerencia">
            <Icono nombre="chispa" tam={16} />
            <span>
              <strong>Puede ayudarle: {sugerencia.estilos.map((k) => ESTILOS.find((e) => e.k === k)?.t).join(" o ")}.</strong> {sugerencia.porque}
              <small> Es una orientación general, no un diagnóstico.</small>
            </span>
          </p>
          <div className="estilo-chips" role="radiogroup" aria-label="Estilo de aprendizaje">
            {ESTILOS.map((e) => (
              <button key={e.k} type="button" role="radio" aria-checked={estilo === e.k} className={estilo === e.k ? "activo" : ""} onClick={() => setEstilo(e.k)} title={e.d}>
                {e.t}{sugerencia.estilos.includes(e.k) && <span className="estilo-sug"> · sugerido</span>}
              </button>
            ))}
          </div>
          <label className="estilo-auto">
            <input type="checkbox" checked={estiloAuto} onChange={(e) => setEstiloAuto(e.target.checked)} />
            <span>Que el sistema pruebe y ajuste el estilo según cómo le va (edad, nivel y aciertos)</span>
          </label>
        </fieldset>
        <p className="nota-privada">
          <Icono nombre="candado" tam={16} />
          <span>Se guarda cifrada y solo sirve para elegir los ajustes iniciales (duración, pausas, formato). No es un diagnóstico, no se verifica y tu hijo o hija nunca la verá.</span>
        </p>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="boton" type="submit" disabled={ocupado}><Icono nombre="mas" tam={16} /> {ocupado ? "Creando…" : "Crear perfil"}</button>
      </form>
    </section>
  );
}
