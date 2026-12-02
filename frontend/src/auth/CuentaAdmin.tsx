import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ApiError, api, descargar } from "../api/cliente";
import { Barras, Porcentaje } from "../admin/Graficos";
import PistasApoyo from "../admin/PistasApoyo";
import { Icono, type NombreIcono } from "../marca/Iconos";
import Logo from "../marca/Logo";
import { fechaCorta, fechaHora, nombreHabilidad } from "../reportes/etiquetas";
import { useAuth } from "./AuthContext";
import { useDialogo } from "../accesibilidad/useDialogo";
import { desplazamiento } from "../accesibilidad/movimiento";
import Cargando from "../marca/Cargando";
import FondoVivo from "../marca/FondoVivo";
import { confirmar } from "../marca/Confirmar";

const ICONOS_TILE: NombreIcono[] = ["ninos", "usuario", "vivo", "historial", "estrella", "especialista"];

// ---------- Tipos ----------
interface Cuenta {
  id: string;
  email: string;
  rol: "padre" | "especialista" | "admin";
  creado_en: string | null;
  email_verificado: boolean;
  con_google: boolean;
  con_password: boolean;
  ninos: number;
}
interface Estadisticas {
  totales: { familias: number; especialistas: number; ninos: number; sesiones: number; sesiones_30d: number; familias_activas_30d: number; nota_media_30d: number | null; minutos_30d: number };
  semanas: { semana: string; sesiones: number; familias: number }[];
  habilidades: { habilidad: string; sesiones: number; nota_media: number | null }[];
  niveles: { habilidad: string; nivel: number; respuestas: number; aciertos: number }[];
  dificiles: { codigo: string; habilidad: string; nivel: number; respuestas: number; aciertos: number; intentos: number }[];
  permisos: { tipo: string; si: number; decididos: number }[];
  avisos_30d: { motivo: string; total: number }[];
}
interface Ejercicio {
  id: string;
  codigo: string;
  habilidad: string;
  nivel: number;
  version: number;
  activo: boolean;
  contenido: { enunciado?: string; opciones?: string[]; correcta?: number };
  revisado_por: string | null;
  revisado_en: string | null;
}
interface Especialista { id: string; email: string; creado_en: string; activada: boolean; accesos_vigentes: number }
interface Evento { id: number; admin_email: string; accion: string; objetivo: string; fecha: string }

type Seccion = "resumen" | "cuentas" | "especialistas" | "ejercicios" | "apoyo" | "estadisticas" | "investigacion" | "actividad";
const mensaje = (e: unknown) => (e instanceof ApiError || e instanceof Error ? e.message : "Error");
const ROL: Record<Cuenta["rol"], string> = { padre: "Familia", especialista: "Especialista", admin: "Administración" };
const PERMISO: Record<string, string> = { camara: "Cámara", investigacion: "Investigación", especialista: "Compartir con especialistas", asistente_ia: "Guía con IA", terminos: "Términos" };
const AVISO: Record<string, string> = { atencion_baja: "Distracción", ausente: "Fuera de cámara", malestar: "Malestar", concentracion: "Concentración" };
const semanaCorta = (s: string) => new Date(s + "T00:00:00").toLocaleDateString("es", { day: "numeric", month: "short" });

// ---------- Resumen ----------
function Resumen({ ir }: { ir: (s: Seccion) => void }) {
  const [e, setE] = useState<Estadisticas | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<Estadisticas>("/admin/gestion/estadisticas").then(setE, (x) => setError(mensaje(x)));
  }, []);
  if (error) return <p className="error" role="alert">{error}</p>;
  if (!e) return <Cargando variante="tarjetas" cuantas={4} />;
  const t = e.totales;
  const tiles: [string, string | number, string][] = [
    ["Familias", t.familias, `${t.familias_activas_30d} activas en 30 días`],
    ["Niños con perfil", t.ninos, "Solo el conteo, nunca sus datos"],
    ["Sesiones (30 días)", t.sesiones_30d, `${t.sesiones} en total`],
    ["Minutos de práctica (30 días)", t.minutos_30d, "Tiempo activo, sin pausas"],
    ["Nota media (30 días)", t.nota_media_30d ?? "—", "De 0 a 20, solo por aciertos"],
    ["Especialistas", t.especialistas, "Cuentas creadas por la administración"],
  ];
  return (
    <section>
      <div className="pagina-cab">
        <h2>Resumen</h2>
        <p>Así va la plataforma. Todo es agregado: aquí no aparece ningún niño ni ninguna familia en particular.</p>
      </div>
      <div className="adm-tiles">
        {tiles.map(([titulo, valor, nota], i) => (
          <div key={titulo} className={`adm-tile anim adm-c${i % 6}`} style={{ ["--i" as string]: i }}>
            <span className="adm-tile-t"><span className="adm-tile-ico" aria-hidden="true"><Icono nombre={ICONOS_TILE[i % ICONOS_TILE.length]} tam={16} /></span>{titulo}</span>
            <strong>{valor}</strong>
            <small>{nota}</small>
          </div>
        ))}
      </div>
      <div className="tarjeta">
        <div className="fila" style={{ justifyContent: "space-between" }}>
          <h3 style={{ margin: 0 }}>Sesiones por semana</h3>
          <button className="boton fantasma pequeno" onClick={() => ir("estadisticas")}>Ver estadísticas <Icono nombre="adelante" tam={15} /></button>
        </div>
        <Barras etiqueta="Sesiones por semana, últimas 8 semanas" datos={e.semanas.map((s) => ({ x: semanaCorta(s.semana), y: s.sesiones }))} />
      </div>
      <div className="rejilla-2">
        <button className="fila-item lista-filas" onClick={() => ir("cuentas")}>
          <span className="fi-ico"><Icono nombre="ninos" tam={18} /></span>
          <span className="fi-texto">Cuentas<small>Crear, editar o eliminar familias y especialistas</small></span>
          <Icono nombre="adelante" tam={16} className="flecha" />
        </button>
        <button className="fila-item lista-filas" onClick={() => ir("ejercicios")}>
          <span className="fi-ico"><Icono nombre="libro" tam={18} /></span>
          <span className="fi-texto">Ejercicios<small>Revisar y activar contenido</small></span>
          <Icono nombre="adelante" tam={16} className="flecha" />
        </button>
      </div>
    </section>
  );
}

// ---------- Cuentas ----------
function NuevaCuenta({ onListo, onCerrar, rolInicial = "padre" }: { onListo: (m: string) => void; onCerrar: () => void; rolInicial?: "padre" | "especialista" }) {
  const caja = useDialogo(true, onCerrar);
  const [email, setEmail] = useState("");
  const [rol, setRol] = useState<"padre" | "especialista">(rolInicial);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    setOcupado(true);
    try {
      await api("/admin/gestion/cuentas", { cuerpo: { email, rol } });
      onListo(`Cuenta creada para ${email}. Le enviamos un código: entra con «Olvidé mi contraseña» para elegir su clave.`);
    } catch (e) {
      setError(mensaje(e));
    } finally {
      setOcupado(false);
    }
  }
  return (
    <div className="modal-fondo" role="dialog" aria-modal="true" aria-labelledby="t-nueva" ref={caja} tabIndex={-1} onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <form className="modal" onSubmit={enviar}>
        <h2 id="t-nueva">Nueva cuenta</h2>
        <p className="suave">La persona recibe un código por correo y elige su propia contraseña. Nunca la ve la administración.</p>
        <label htmlFor="n-email">Correo</label>
        <input id="n-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        <label>Tipo de cuenta</label>
        <div className="segmento" role="radiogroup" style={{ marginLeft: 0 }}>
          {(["padre", "especialista"] as const).map((r) => (
            <button key={r} type="button" role="radio" aria-checked={rol === r} className="si" onClick={() => setRol(r)}>{ROL[r]}</button>
          ))}
        </div>
        {error && <p className="error" role="alert" style={{ marginTop: 12 }}>{error}</p>}
        <div className="modal-acciones">
          <button type="button" className="boton secundario" onClick={onCerrar}>Cancelar</button>
          <button className="boton" disabled={ocupado}>{ocupado ? "Creando…" : "Crear y enviar código"}</button>
        </div>
      </form>
    </div>
  );
}

function EditarCuenta({ c, onListo, onCerrar }: { c: Cuenta; onListo: (m: string) => void; onCerrar: () => void }) {
  const caja = useDialogo(true, onCerrar);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmar, setConfirmar] = useState("");
  const hacer = async (f: () => Promise<unknown>, ok: string) => {
    setError(null);
    setOcupado(true);
    try {
      await f();
      onListo(ok);
    } catch (e) {
      setError(mensaje(e));
    } finally {
      setOcupado(false);
    }
  };
  const otroRol = c.rol === "padre" ? "especialista" : "padre";
  return (
    <div className="modal-fondo" role="dialog" aria-modal="true" aria-labelledby="t-editar" ref={caja} tabIndex={-1} onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div className="modal" style={{ maxWidth: 480 }}>
        <h2 id="t-editar">{c.email}</h2>
        <p className="suave">{ROL[c.rol]} · creada {c.creado_en ? fechaCorta(c.creado_en) : "—"}{c.rol === "padre" ? ` · ${c.ninos} perfil(es)` : ""}</p>
        <div className="lista-filas" style={{ margin: "14px 0" }}>
          <button className="fila-item" disabled={ocupado} onClick={() => void hacer(() => api(`/admin/gestion/cuentas/${c.id}/enviar-codigo`, { metodo: "POST" }), `Se envió un código a ${c.email} para elegir una contraseña nueva.`)}>
            <span className="fi-ico"><Icono nombre="candado" tam={18} /></span>
            <span className="fi-texto">Enviar código de acceso<small>Para que elija una contraseña nueva</small></span>
          </button>
          <button className="fila-item" disabled={ocupado} onClick={() => void hacer(() => api(`/admin/gestion/cuentas/${c.id}`, { metodo: "PATCH", cuerpo: { email_verificado: !c.email_verificado } }), c.email_verificado ? "Se quitó la verificación del correo." : "Correo marcado como verificado.")}>
            <span className="fi-ico"><Icono nombre="check" tam={18} /></span>
            <span className="fi-texto">{c.email_verificado ? "Quitar verificación del correo" : "Marcar correo como verificado"}<small>Útil si el código no le llega</small></span>
          </button>
          <button className="fila-item" disabled={ocupado || (c.rol === "padre" && c.ninos > 0)} onClick={() => void hacer(() => api(`/admin/gestion/cuentas/${c.id}`, { metodo: "PATCH", cuerpo: { rol: otroRol } }), `Ahora es ${ROL[otroRol].toLowerCase()}. Se cerraron sus sesiones.`)}>
            <span className="fi-ico"><Icono nombre="usuario" tam={18} /></span>
            <span className="fi-texto">Cambiar a {ROL[otroRol].toLowerCase()}<small>{c.rol === "padre" && c.ninos > 0 ? "No disponible: la familia tiene perfiles de niños" : "Cierra sus sesiones abiertas"}</small></span>
          </button>
          <button className="fila-item" disabled={ocupado} onClick={() => void hacer(() => api(`/admin/gestion/cuentas/${c.id}/cerrar-sesiones`, { metodo: "POST" }), "Se cerraron todas sus sesiones.")}>
            <span className="fi-ico"><Icono nombre="salir" tam={18} /></span>
            <span className="fi-texto">Cerrar todas sus sesiones<small>Tendrá que volver a entrar en cada equipo</small></span>
          </button>
        </div>
        <div className="adm-peligro">
          <strong>Eliminar cuenta</strong>
          <p className="suave" style={{ margin: "4px 0 10px", fontSize: "0.88rem" }}>Es definitivo: se borran la cuenta{c.rol === "padre" ? ", los perfiles de los niños y todas sus sesiones" : " y sus accesos"}. Escribe el correo para confirmar.</p>
          <div className="fila" style={{ gap: 8, flexWrap: "nowrap" }}>
            <input type="text" value={confirmar} onChange={(e) => setConfirmar(e.target.value)} placeholder={c.email} aria-label="Escribe el correo para confirmar" />
            <button className="boton peligro" disabled={ocupado || confirmar.trim().toLowerCase() !== c.email.toLowerCase()}
              onClick={() => void hacer(() => api(`/admin/gestion/cuentas/${c.id}`, { metodo: "DELETE" }), `Se eliminó la cuenta ${c.email}.`)}>Eliminar</button>
          </div>
        </div>
        {error && <p className="error" role="alert" style={{ marginTop: 12 }}>{error}</p>}
        <div className="modal-acciones"><button className="boton secundario" onClick={onCerrar}>Cerrar</button></div>
      </div>
    </div>
  );
}

function Cuentas() {
  const [lista, setLista] = useState<Cuenta[] | null>(null);
  const [rol, setRol] = useState<"" | Cuenta["rol"]>("");
  const [q, setQ] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [nueva, setNueva] = useState(false);
  const [editando, setEditando] = useState<Cuenta | null>(null);

  const cargar = useCallback(() => {
    const p = new URLSearchParams();
    if (rol) p.set("rol", rol);
    if (q.trim()) p.set("q", q.trim());
    api<Cuenta[]>(`/admin/gestion/cuentas?${p}`).then(setLista, (e) => setError(mensaje(e)));
  }, [rol, q]);
  useEffect(() => {
    const t = window.setTimeout(cargar, 250);
    return () => window.clearTimeout(t);
  }, [cargar]);

  const listo = (m: string) => {
    setNueva(false);
    setEditando(null);
    setAviso(m);
    cargar();
  };

  return (
    <section>
      <div className="resumen-saludo">
        <div className="pagina-cab" style={{ margin: 0 }}>
          <h2>Cuentas</h2>
          <p>Familias, especialistas y administración. Aquí se administran las cuentas, nunca los datos de los niños.</p>
        </div>
        <button className="boton" onClick={() => setNueva(true)}><Icono nombre="mas" tam={16} /> Nueva cuenta</button>
      </div>
      <div className="adm-filtros">
        <div className="segmento" role="tablist" style={{ marginLeft: 0 }}>
          {(["", "padre", "especialista", "admin"] as const).map((r) => (
            <button key={r || "todas"} type="button" role="tab" aria-checked={rol === r} className="si" onClick={() => setRol(r)}>{r ? ROL[r] : "Todas"}</button>
          ))}
        </div>
        <input type="search" placeholder="Buscar por correo…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar por correo" style={{ maxWidth: 320 }} />
      </div>
      {aviso && <p className="exito" role="status">{aviso}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {lista === null ? <Cargando variante="filas" /> : lista.length === 0 ? <p className="suave">No hay cuentas con ese filtro.</p> : (
        <div className="adm-tabla">
          <table>
            <thead><tr><th>Correo</th><th>Tipo</th><th>Acceso</th><th>Perfiles</th><th>Creada</th><th /></tr></thead>
            <tbody>
              {lista.map((c) => (
                <tr key={c.id}>
                  <td><strong style={{ fontWeight: 600 }}>{c.email}</strong></td>
                  <td><span className={`etiqueta ${c.rol === "admin" ? "info" : c.rol === "especialista" ? "pendiente" : ""}`}>{ROL[c.rol]}</span></td>
                  <td className="suave" style={{ fontSize: "0.88rem" }}>
                    {c.con_google ? "Google" : c.con_password ? "Contraseña" : "Sin clave aún"}
                    {!c.email_verificado && <span className="etiqueta pendiente" style={{ marginLeft: 6 }}>Sin verificar</span>}
                  </td>
                  <td>{c.rol === "padre" ? c.ninos : "—"}</td>
                  <td className="suave">{c.creado_en ? fechaCorta(c.creado_en) : "—"}</td>
                  <td style={{ textAlign: "right" }}>
                    {c.rol !== "admin" && <button className="boton secundario pequeno" onClick={() => { setAviso(null); setEditando(c); }}>Gestionar</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {nueva && <NuevaCuenta onListo={listo} onCerrar={() => setNueva(false)} />}
      {editando && <EditarCuenta c={editando} onListo={listo} onCerrar={() => setEditando(null)} />}
    </section>
  );
}

// ---------- Especialistas ----------
function Especialistas() {
  const [lista, setLista] = useState<Especialista[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [nueva, setNueva] = useState(false);
  const cargar = useCallback(() => {
    api<Especialista[]>("/admin/especialistas").then(setLista, (e) => setError(mensaje(e)));
  }, []);
  useEffect(cargar, [cargar]);
  return (
    <section>
      <div className="resumen-saludo">
        <div className="pagina-cab" style={{ margin: 0 }}>
          <h2>Especialistas</h2>
          <p>Profesionales con cuenta. Solo ven a un niño si su familia les da acceso (máximo 90 días, revocable).</p>
        </div>
        <button className="boton" onClick={() => setNueva(true)}><Icono nombre="mas" tam={16} /> Nuevo especialista</button>
      </div>
      {aviso && <p className="exito" role="status">{aviso}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {lista === null ? <Cargando variante="filas" /> : lista.length === 0 ? <p className="suave">Aún no hay especialistas.</p> : (
        <div className="adm-tabla">
          <table>
            <thead><tr><th>Correo</th><th>Estado</th><th>Niños compartidos ahora</th><th>Creada</th></tr></thead>
            <tbody>
              {lista.map((e) => (
                <tr key={e.id}>
                  <td><strong style={{ fontWeight: 600 }}>{e.email}</strong></td>
                  <td>{e.activada ? <span className="etiqueta si">Activa</span> : <span className="etiqueta pendiente">Falta elegir clave</span>}</td>
                  <td>{e.accesos_vigentes}</td>
                  <td className="suave">{fechaCorta(e.creado_en)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="suave" style={{ fontSize: "0.88rem", marginTop: 12 }}>Para cambiar o eliminar una cuenta de especialista, usa «Cuentas» → Gestionar.</p>
      {nueva && <NuevaCuenta rolInicial="especialista" onCerrar={() => setNueva(false)} onListo={(m) => { setNueva(false); setAviso(m); cargar(); }} />}
    </section>
  );
}

// ---------- Ejercicios ----------
function Ejercicios() {
  const [lista, setLista] = useState<Ejercicio[]>([]);
  const [estado, setEstado] = useState<"todos" | "borrador" | "activo">("borrador");
  const [habilidad, setHabilidad] = useState("");
  const [nivel, setNivel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const cargar = useCallback(() => {
    api<Ejercicio[]>("/contenido/ejercicios").then(setLista, (e) => setError(mensaje(e)));
  }, []);
  useEffect(cargar, [cargar]);

  async function cambiar(e: Ejercicio) {
    setError(null);
    if (!e.activo && !(await confirmar({ titulo: `¿«${e.codigo}» fue revisado por un docente?`, texto: "Quedará disponible para los niños y la activación queda registrada a tu nombre.", aceptar: "Sí, activar" }))) return;
    try {
      await api(`/contenido/ejercicios/${e.id}/${e.activo ? "desactivar" : "activar"}`, { metodo: "POST" });
      cargar();
    } catch (err) {
      setError(mensaje(err));
    }
  }
  const habilidades = [...new Set(lista.map((e) => e.habilidad))].sort();
  const visibles = lista.filter((e) => (estado === "todos" || (estado === "activo") === e.activo) && (!habilidad || e.habilidad === habilidad) && (!nivel || e.nivel === nivel));
  const pendientes = visibles.filter((e) => !e.activo);
  async function activarVisibles() {
    if (!(await confirmar({ titulo: `¿Activar ${pendientes.length} ejercicio(s)?`, texto: "Hazlo solo si un docente ya los revisó TODOS. Cada activación queda registrada a tu nombre.", aceptar: "Activar todos" }))) return;
    setError(null);
    setOcupado(true);
    try {
      for (const e of pendientes) await api(`/contenido/ejercicios/${e.id}/activar`, { metodo: "POST" });
    } catch (err) {
      setError(mensaje(err));
    } finally {
      setOcupado(false);
      cargar();
    }
  }
  return (
    <section>
      <div className="pagina-cab">
        <h2>Ejercicios</h2>
        <p>Un ejercicio solo llega a los niños cuando se activa tras la revisión pedagógica. Queda registrado quién lo activó.</p>
      </div>
      <div className="adm-filtros">
        <div className="segmento" role="tablist" style={{ marginLeft: 0 }}>
          {([["borrador", "En borrador"], ["activo", "Activos"], ["todos", "Todos"]] as const).map(([v, t]) => (
            <button key={v} type="button" role="tab" aria-checked={estado === v} className="si" onClick={() => setEstado(v)}>{t}</button>
          ))}
        </div>
        <select value={habilidad} onChange={(e) => setHabilidad(e.target.value)} aria-label="Habilidad" style={{ maxWidth: 220 }}>
          <option value="">Todas las habilidades</option>
          {habilidades.map((h) => <option key={h} value={h}>{nombreHabilidad(h)}</option>)}
        </select>
        <select value={nivel} onChange={(e) => setNivel(Number(e.target.value))} aria-label="Nivel" style={{ maxWidth: 160 }}>
          <option value={0}>Todos los niveles</option>
          {[1, 2, 3].map((n) => <option key={n} value={n}>Nivel {n}</option>)}
        </select>
        {pendientes.length > 0 && <button className="boton secundario" disabled={ocupado} onClick={activarVisibles}>{ocupado ? "Activando…" : `Activar los ${pendientes.length} revisados`}</button>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="suave" style={{ fontSize: "0.9rem" }}>{visibles.length} ejercicio(s)</p>
      <div className="adm-ejercicios">
        {visibles.map((e) => (
          <div key={e.id} className="hijo">
            <div className="fila" style={{ justifyContent: "space-between" }}>
              <span className="suave" style={{ fontSize: "0.82rem", fontWeight: 600 }}>{e.codigo} · {nombreHabilidad(e.habilidad)} · nivel {e.nivel}</span>
              {e.activo ? <span className="etiqueta si">Activo</span> : <span className="etiqueta pendiente">Borrador</span>}
            </div>
            <strong style={{ fontSize: "1.05rem" }}>{e.contenido.enunciado}</strong>
            <div className="chips">
              {e.contenido.opciones?.map((o, i) => (
                <span key={i} className={`etiqueta ${i === e.contenido.correcta ? "si" : ""}`}>{i === e.contenido.correcta && <Icono nombre="check" tam={12} grosor={3} />}{o}</span>
              ))}
            </div>
            {e.activo && e.revisado_por && <small className="suave">Revisado por {e.revisado_por}{e.revisado_en ? ` · ${fechaCorta(e.revisado_en)}` : ""}</small>}
            <button className={`boton pequeno ${e.activo ? "secundario" : ""}`} onClick={() => cambiar(e)} style={{ alignSelf: "flex-start" }}>{e.activo ? "Desactivar" : "Revisado: activar"}</button>
          </div>
        ))}
      </div>
    </section>
  );
}

// ---------- Estadísticas ----------
function EstadisticasVista() {
  const [e, setE] = useState<Estadisticas | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<Estadisticas>("/admin/gestion/estadisticas").then(setE, (x) => setError(mensaje(x)));
  }, []);
  const porHabilidad = useMemo(() => {
    const m = new Map<string, Estadisticas["niveles"]>();
    e?.niveles.forEach((n) => m.set(n.habilidad, [...(m.get(n.habilidad) ?? []), n]));
    return [...m.entries()];
  }, [e]);
  if (error) return <p className="error" role="alert">{error}</p>;
  if (!e) return <Cargando variante="tarjetas" cuantas={4} />;
  return (
    <section>
      <div className="pagina-cab">
        <h2>Estadísticas</h2>
        <p>Cómo se usa la plataforma y qué tan difícil resulta cada contenido. Solo datos agregados, sin identificar a nadie.</p>
      </div>
      <div className="rejilla-2">
        <div className="tarjeta">
          <h3>Sesiones por semana</h3>
          <Barras etiqueta="Sesiones por semana" datos={e.semanas.map((s) => ({ x: semanaCorta(s.semana), y: s.sesiones }))} />
        </div>
        <div className="tarjeta">
          <h3>Familias activas por semana</h3>
          <Barras etiqueta="Familias activas por semana" datos={e.semanas.map((s) => ({ x: semanaCorta(s.semana), y: s.familias }))} />
        </div>
      </div>
      <div className="rejilla-2">
        <div className="tarjeta">
          <h3>Aciertos por habilidad y nivel</h3>
          <p className="suave" style={{ fontSize: "0.88rem" }}>Si un nivel tiene muy pocos aciertos, quizá sus ejercicios son demasiado difíciles.</p>
          {porHabilidad.length === 0 ? <p className="suave">Aún no hay respuestas.</p> : porHabilidad.map(([h, ns]) => (
            <div key={h} style={{ marginBottom: 12 }}>
              <strong style={{ fontSize: "0.92rem" }}>{nombreHabilidad(h)}</strong>
              {ns.map((n) => <Porcentaje key={n.nivel} etiqueta={`Nivel ${n.nivel}`} valor={n.aciertos} detalle={`${n.respuestas} respuestas`} />)}
            </div>
          ))}
        </div>
        <div className="tarjeta">
          <h3>Permisos de las familias</h3>
          <p className="suave" style={{ fontSize: "0.88rem" }}>Qué porcentaje de las familias que decidieron dijo «Sí».</p>
          {e.permisos.filter((p) => p.tipo !== "terminos").map((p) => (
            <Porcentaje key={p.tipo} etiqueta={PERMISO[p.tipo] ?? p.tipo} valor={p.decididos ? p.si / p.decididos : 0} detalle={`${p.si} de ${p.decididos}`} />
          ))}
          <h3 style={{ marginTop: 22 }}>Avisos del monitor (30 días)</h3>
          {e.avisos_30d.length === 0 ? <p className="suave">Sin avisos.</p> : (
            <div className="lista-filas">
              {e.avisos_30d.map((a) => (
                <div key={a.motivo} className="fila-item"><span className="fi-texto">{AVISO[a.motivo] ?? a.motivo}</span><strong>{a.total}</strong></div>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="tarjeta">
        <h3>Sesiones por habilidad</h3>
        <div className="adm-tabla">
          <table>
            <thead><tr><th>Habilidad</th><th>Sesiones</th><th>Nota media</th></tr></thead>
            <tbody>{e.habilidades.map((h) => <tr key={h.habilidad}><td>{nombreHabilidad(h.habilidad)}</td><td>{h.sesiones}</td><td>{h.nota_media ?? "—"}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
      <div className="tarjeta">
        <h3>Ejercicios con menos aciertos</h3>
        <p className="suave" style={{ fontSize: "0.88rem" }}>Con al menos 5 respuestas. Buenos candidatos para revisar con el equipo docente.</p>
        {e.dificiles.length === 0 ? <p className="suave">Aún no hay datos suficientes.</p> : (
          <div className="adm-tabla">
            <table>
              <thead><tr><th>Ejercicio</th><th>Habilidad</th><th>Nivel</th><th>Respuestas</th><th>Aciertos</th><th>Intentos promedio</th></tr></thead>
              <tbody>{e.dificiles.map((d) => (
                <tr key={d.codigo}><td><strong style={{ fontWeight: 600 }}>{d.codigo}</strong></td><td>{nombreHabilidad(d.habilidad)}</td><td>{d.nivel}</td><td>{d.respuestas}</td><td>{Math.round(d.aciertos * 100)} %</td><td>{d.intentos}</td></tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

// ---------- Actividad ----------
interface ResumenInvestigacion { familias_con_consentimiento: number; ninos: number; sesiones: number; respuestas: number; se_puede_exportar: boolean; minimo_familias: number }

/** Datos para investigación y para entrenar modelos: solo de familias que lo aceptaron, sin nada que identifique. */
function Investigacion() {
  const [r, setR] = useState<ResumenInvestigacion | null>(null);
  const [series, setSeries] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    api<ResumenInvestigacion>("/admin/investigacion/resumen").then(setR, (e) => setError(mensaje(e)));
  }, []);
  async function bajar() {
    setOcupado(true);
    setError(null);
    try {
      await descargar(`/admin/investigacion/dataset?series=${series}`, "neurobridge_investigacion.jsonl");
    } catch (e) {
      setError(mensaje(e));
    } finally {
      setOcupado(false);
    }
  }
  return (
    <section data-testid="adm-investigacion-vista">
      <div className="pagina-cab">
        <h2>Investigación</h2>
        <p>Datos anónimos para mejorar el sistema y entrenar modelos. Solo entran las familias que aceptaron el permiso «Investigación».</p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {r === null ? <Cargando variante="tarjetas" cuantas={4} /> : (
        <>
          <dl className="mon-datos">
            <div><dt>Familias que aceptaron</dt><dd>{r.familias_con_consentimiento}</dd></div>
            <div><dt>Niños</dt><dd>{r.ninos}</dd></div>
            <div><dt>Sesiones</dt><dd>{r.sesiones}</dd></div>
            <div><dt>Respuestas</dt><dd>{r.respuestas}</dd></div>
          </dl>
          <div className="tarjeta">
            <h3>Qué incluye</h3>
            <ul>
              <li>Por sesión: franja de edad, semana, momento del día, actividad, nivel, estilo y adaptaciones.</li>
              <li>Cada respuesta: acierto, intentos, tiempo y pistas.</li>
              <li>Atención media, emociones en porcentaje, distracciones, pausas, frustración y cansancio.</li>
              <li>Opcional: la serie segundo a segundo de atención y emoción (solo números).</li>
            </ul>
            <p className="suave"><Icono nombre="candado" tam={14} /> Nunca incluye nombres, correos, condición, fechas exactas, notas ni imágenes. Cada niño aparece con un código que no se puede revertir. Cada descarga queda en Actividad.</p>
            <label className="fila" style={{ margin: "10px 0" }}>
              <input type="checkbox" checked={series} onChange={(e) => setSeries(e.target.checked)} />
              <span>Incluir la serie de atención y emoción (archivo más grande)</span>
            </label>
            {!r.se_puede_exportar && <p className="suave" role="status">Hacen falta al menos {r.minimo_familias} familias que acepten para descargar: con menos se podría reconocer a alguien.</p>}
            <button className="boton" disabled={!r.se_puede_exportar || ocupado} onClick={() => void bajar()} data-testid="bajar-dataset">
              <Icono nombre="descargar" tam={17} /> {ocupado ? "Preparando…" : "Descargar datos (JSON Lines)"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}

const ACCIONES: Record<string, string> = {
  exportar_dataset: "Descargó datos de investigación",
  crear_especialista: "Creó un especialista",
  eliminar_especialista: "Eliminó un especialista",
  activar_ejercicio: "Activó un ejercicio",
  desactivar_ejercicio: "Desactivó un ejercicio",
  crear_cuenta: "Creó una cuenta",
  cambiar_rol: "Cambió el tipo de cuenta",
  verificar_correo: "Marcó un correo como verificado",
  quitar_verificacion: "Quitó la verificación de un correo",
  cerrar_sesiones: "Cerró las sesiones de una cuenta",
  enviar_codigo: "Envió un código de acceso",
  eliminar_cuenta: "Eliminó una cuenta",
};

function Actividad() {
  const [lista, setLista] = useState<Evento[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<Evento[]>("/admin/auditoria").then(setLista, (e) => setError(mensaje(e)));
  }, []);
  return (
    <section>
      <div className="pagina-cab">
        <h2>Actividad</h2>
        <p>Todo lo que hace la administración queda registrado aquí y no se puede borrar desde la aplicación.</p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {lista === null ? <Cargando variante="filas" /> : lista.length === 0 ? <p className="suave">Aún no hay actividad.</p> : (
        <ul className="lista-alertas">
          {lista.map((e) => (
            <li key={e.id}>
              <span className="alerta-ico concentracion"><Icono nombre="historial" tam={16} /></span>
              <div style={{ flex: 1 }}>
                <div><strong style={{ fontWeight: 600 }}>{ACCIONES[e.accion] ?? e.accion}</strong> · {e.objetivo}</div>
                <small className="suave">{fechaHora(e.fecha)} · {e.admin_email}</small>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ---------- Panel ----------
const MENU: { id: Seccion; ico: NombreIcono; texto: string }[] = [
  { id: "resumen", ico: "inicio", texto: "Resumen" },
  { id: "cuentas", ico: "ninos", texto: "Cuentas" },
  { id: "especialistas", ico: "especialista", texto: "Especialistas" },
  { id: "ejercicios", ico: "libro", texto: "Ejercicios" },
  { id: "apoyo", ico: "chispa", texto: "Pistas y apoyo" },
  { id: "estadisticas", ico: "reporte", texto: "Estadísticas" },
  { id: "investigacion", ico: "investigacion", texto: "Investigación" },
  { id: "actividad", ico: "historial", texto: "Actividad" },
];

/** Panel de administración: cuentas, especialistas, contenido, estadísticas agregadas y auditoría. */
export default function CuentaAdmin() {
  const { usuario, salir } = useAuth();
  const navegar = useNavigate();
  const [seccion, setSeccion] = useState<Seccion>("resumen");
  const ir = (s: Seccion) => {
    setSeccion(s);
    window.scrollTo?.({ top: 0, behavior: desplazamiento() });
  };
  return (
    <div data-testid="cuenta-admin">
      <FondoVivo />
      <header className="cab">
        <div className="cab-in">
          <Logo tam={36} />
          <span className="etiqueta info">Administración</span>
          <div className="cab-espacio" />
          <span className="cab-correo suave">{usuario?.email}</span>
          <button className="boton secundario pequeno cab-zona" aria-label="Salir" onClick={async () => { await salir(); navegar("/entrar"); }}>
            <Icono nombre="salir" tam={16} /> <span className="cab-zona-txt">Salir</span>
          </button>
        </div>
      </header>
      <main className="contenedor">
        <div className="zona">
          <aside className="zona-lado">
            <div className="zona-titulo">Administración</div>
            <nav className="zona-nav" aria-label="Secciones de administración">
              {MENU.map((m) => (
                <button key={m.id} aria-current={seccion === m.id ? "page" : undefined} onClick={() => ir(m.id)} data-testid={`adm-${m.id}`}>
                  <Icono nombre={m.ico} tam={19} /> {m.texto}
                </button>
              ))}
            </nav>
            <p className="suave" style={{ fontSize: "0.8rem", padding: "12px", margin: 0 }}>La administración nunca ve datos de los niños: ni nombres, ni reportes, ni condiciones.</p>
          </aside>
          <section className="zona-contenido" key={seccion}>
            {seccion === "resumen" && <Resumen ir={ir} />}
            {seccion === "cuentas" && <Cuentas />}
            {seccion === "especialistas" && <Especialistas />}
            {seccion === "ejercicios" && <Ejercicios />}
            {seccion === "apoyo" && <PistasApoyo />}
            {seccion === "estadisticas" && <EstadisticasVista />}
            {seccion === "investigacion" && <Investigacion />}
            {seccion === "actividad" && <Actividad />}
          </section>
        </div>
      </main>
    </div>
  );
}
