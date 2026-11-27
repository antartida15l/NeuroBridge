import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/cliente";
import type { Nino } from "../api/tipos";
import { Icono } from "../marca/Iconos";
import { avatarDe } from "../ninos/avatar";
import { confirmar } from "../marca/Confirmar";

const CONDICIONES = [
  { valor: "ninguna", texto: "Ninguna / no aplica" },
  { valor: "tdah", texto: "TDAH" },
  { valor: "tea", texto: "TEA" },
  { valor: "dislexia", texto: "Dislexia" },
  { valor: "discalculia", texto: "Discalculia" },
  { valor: "otra", texto: "Otra" },
  { valor: "prefiero_no_decir", texto: "Prefiero no decirlo" },
];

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
  const [condicion, setCondicion] = useState("ninguna");
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [recien, setRecien] = useState<string | null>(null);

  const cargar = useCallback(() => api<Nino[]>("/ninos").then(setNinos, (e) => setError(e.message)), []);
  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function crear(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setOcupado(true);
    try {
      await api("/ninos", { zona: true, cuerpo: { nombre, edad: Number(edad), condicion } });
      setRecien(nombre.trim());
      setNombre("");
      setCondicion("ninguna");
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
                <button className="boton fantasma pequeno icono-solo perfil-borrar" onClick={() => void borrar(n)} aria-label={`Eliminar el perfil de ${n.nombre}`} title="Eliminar perfil">
                  <Icono nombre="basura" tam={18} />
                </button>
              </div>
            );
          })}
        </div>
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
        <label htmlFor="n-cond">Condición declarada (opcional)</label>
        <select id="n-cond" value={condicion} onChange={(e) => setCondicion(e.target.value)}>
          {CONDICIONES.map((c) => (
            <option key={c.valor} value={c.valor}>{c.texto}</option>
          ))}
        </select>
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
