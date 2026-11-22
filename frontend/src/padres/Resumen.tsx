import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/cliente";
import type { Consentimiento, Nino } from "../api/tipos";
import { Icono, type NombreIcono } from "../marca/Iconos";
import { nombreHabilidad } from "../reportes/etiquetas";
import type { Vivo } from "../supervision/EnVivo";
import { PERMISOS } from "./permisosInfo";

export const COLORES_NINO = ["#2f5bea", "#12b5a6", "#ff9a2e", "#7c5cfa", "#f0607a"];

export type SeccionZona = "resumen" | "ninos" | "vivo" | "reporte" | "audio" | "guia" | "especialistas" | "consentimientos" | "historial" | "cuenta";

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
  const atajos: { s: SeccionZona; ico: NombreIcono; t: string; d: string }[] = [
    { s: "vivo", ico: "vivo", t: "En vivo", d: sinLeer > 0 ? `${sinLeer} aviso(s) sin leer` : "Quién juega y avisos recientes" },
    { s: "reporte", ico: "reporte", t: "Reporte", d: "Aciertos, niveles y evolución" },
    { s: "audio", ico: "audio", t: "Audio", d: "Voz, volumen y sonidos" },
    { s: "guia", ico: "ayuda", t: "Ayuda", d: "Preguntas frecuentes y guía" },
  ];

  return (
    <section data-testid="resumen">
      <div className="resumen-saludo">
        <div>
          <h2>Hola de nuevo</h2>
          <p className="suave" style={{ margin: 0 }}>Todo lo de tu familia, en un solo lugar.</p>
        </div>
        <button className="boton secundario pequeno" onClick={() => irA("ninos")}><Icono nombre="mas" tam={16} /> Agregar perfil</button>
      </div>

      <div className="seccion-titulo">Tus niños</div>
      <div className="rejilla">
        {ninos === null && <p className="suave">Cargando…</p>}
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
                <div className="avatar-g" style={{ background: COLORES_NINO[i % COLORES_NINO.length] }} aria-hidden="true">{n.nombre.slice(0, 1).toUpperCase()}</div>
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
