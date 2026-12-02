import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/cliente";
import type { Consentimiento, Nino } from "../api/tipos";
import { Icono, type NombreIcono } from "../marca/Iconos";
import { avatarDe } from "../ninos/avatar";
import Particulas from "../marca/Particulas";
import { nombreHabilidad } from "../reportes/etiquetas";
import type { Vivo } from "../supervision/EnVivo";
import { PERMISOS } from "./permisosInfo";
import Cargando from "../marca/Cargando";

export const COLORES_NINO = ["#2f5bea", "#12b5a6", "#ff9a2e", "#7c5cfa", "#f0607a"];

export type SeccionZona = "resumen" | "aprendizaje" | "ninos" | "vivo" | "avisos" | "reporte" | "audio" | "guia" | "especialistas" | "consentimientos" | "historial" | "cuenta";

/** Primera pantalla de la Zona de padres: tus niños, tus permisos y atajos. Nada más. */
export default function Resumen({ irA }: { irA: (s: SeccionZona) => void }) {
  const [ninos, setNinos] = useState<Nino[] | null>(null);
  const [vivos, setVivos] = useState<Vivo[]>([]);
  const [permisos, setPermisos] = useState<Consentimiento[]>([]);

  useEffect(() => {
    api<Nino[]>("/ninos").then(setNinos, () => setNinos([]));
    api<Consentimiento[]>("/consentimientos").then(setPermisos, () => undefined);
    const cargarVivo = () => api<Vivo[]>("/supervision/vivo", { zona: true }).then(setVivos, () => undefined);
    void cargarVivo();
    const id = window.setInterval(() => document.visibilityState === "visible" && void cargarVivo(), 6000);
    return () => window.clearInterval(id);
  }, []);

  const sinLeer = vivos.reduce((s, v) => s + v.sin_leer, 0);
  const jugando = vivos.filter((v) => v.jugando).length;
  const atajos: { s: SeccionZona; ico: NombreIcono; t: string; d: string }[] = [
    { s: "vivo", ico: "vivo", t: "En vivo", d: sinLeer > 0 ? `${sinLeer} aviso(s) sin leer` : "Quién juega y avisos recientes" },
    { s: "aprendizaje", ico: "libro", t: "Aprendizaje", d: "Cómo aprende mejor y conclusiones" },
    { s: "reporte", ico: "reporte", t: "Reporte", d: "Aciertos, niveles y evolución" },
    { s: "avisos", ico: "campana", t: "Avisos", d: "Cuándo le hablamos y qué te avisamos" },
    { s: "guia", ico: "ayuda", t: "Ayuda", d: "Preguntas frecuentes y guía" },
  ];

  return (
    <section data-testid="resumen">
      <div className="resumen-saludo">
        <Particulas densidad={0.7} distancia={110} interactivo={false} velocidad={0.25} />
        <div className="resumen-saludo-txt">
          <h2>Hola de nuevo</h2>
          <p>{jugando > 0 ? `${jugando === 1 ? "Hay un niño jugando" : `Hay ${jugando} niños jugando`} ahora mismo.` : "Todo lo de tu familia, en un solo lugar."}{sinLeer > 0 ? ` Tienes ${sinLeer} aviso${sinLeer === 1 ? "" : "s"} sin leer.` : ""}</p>
          <div className="resumen-saludo-acc">
            {sinLeer > 0 && <button className="boton pequeno claro" onClick={() => irA("vivo")}><Icono nombre="vivo" tam={16} /> Ver avisos</button>}
            <button className="boton pequeno translucido" onClick={() => irA("ninos")}><Icono nombre="mas" tam={16} /> Agregar perfil</button>
          </div>
        </div>
        <svg className="resumen-puente" viewBox="0 0 64 40" aria-hidden="true"><path d="M4 36 Q32 -6 60 36" /><path d="M16 22v14M32 15v21M48 22v14" /><path d="M2 37h60" /></svg>
      </div>

      <div className="seccion-titulo">Tus niños</div>
      <div className="rejilla">
        {ninos === null && <Cargando variante="tarjetas" cuantas={3} />}
        {ninos?.length === 0 && (
          <div className="hijo">
            <h3 style={{ margin: 0 }}>Aún no hay perfiles</h3>
            <p className="suave" style={{ margin: 0 }}>Solo necesitas su nombre y su edad.</p>
            <button className="boton" onClick={() => irA("ninos")}>Crear el primer perfil</button>
          </div>
        )}
        {ninos?.map((n, i) => {
          const v = vivos.find((x) => x.nino_id === n.id);
          return (
            <div key={n.id} className="hijo anim" style={{ ["--i" as string]: i }} data-testid="tarjeta-hijo">
              <div className="hijo-cab">
                <div className="avatar-g" style={{ background: avatarDe(n.id).fondo }} aria-hidden="true"><Icono nombre={avatarDe(n.id).ico} tam={24} /></div>
                <div>
                  <h3>{n.nombre}</h3>
                  <span className="suave" style={{ fontSize: "0.88rem" }}>{n.edad} años</span>
                </div>
              </div>
              <span className={`estado-punto ${v?.jugando ? "vivo" : ""}`}>
                {v?.jugando ? `Jugando ahora · ${nombreHabilidad(v.habilidad ?? "")}` : "No está jugando"}
              </span>
              <div className="fila" style={{ gap: 8 }}>
                <button className="boton pequeno" onClick={() => irA(v?.jugando ? "vivo" : "reporte")}>{v?.jugando ? "Ver en vivo" : "Ver reporte"}</button>
                <Link className="boton secundario pequeno" to={`/jugar/${n.id}`}>Jugar</Link>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rejilla-2" style={{ marginTop: 8 }}>
        <div>
          <div className="seccion-titulo">Permisos</div>
          <div className="lista-filas">
            {PERMISOS.filter((p) => !p.obligatorio).map((p) => {
              const si = !!permisos.find((x) => x.tipo === p.tipo)?.aceptado;
              return (
                <button key={p.tipo} className="fila-item" onClick={() => irA("consentimientos")}>
                  <span className="fi-ico"><Icono nombre={p.icono} tam={18} /></span>
                  <span className="fi-texto">{p.corto}</span>
                  <span className={`etiqueta ${si ? "si" : ""}`}>{si ? "Activado" : "No activado"}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <div className="seccion-titulo">Accesos rápidos</div>
          <div className="lista-filas">
            {atajos.map((a) => (
              <button key={a.s} className="fila-item" onClick={() => irA(a.s)}>
                <span className="fi-ico"><Icono nombre={a.ico} tam={18} /></span>
                <span className="fi-texto">{a.t}<small>{a.d}</small></span>
                <Icono nombre="adelante" tam={16} className="flecha" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
