import { Icono, type NombreIcono } from "../marca/Iconos";
import Particulas from "../marca/Particulas";

const FORMAS: { ico: NombreIcono; x: string; y: string; tam: number; c: string; d: number }[] = [
  { ico: "estrella", x: "6%", y: "18%", tam: 34, c: "#ffb020", d: 0 },
  { ico: "nube", x: "86%", y: "12%", tam: 56, c: "#9fc3ff", d: 2 },
  { ico: "planeta", x: "90%", y: "62%", tam: 44, c: "#7c5cfa", d: 4 },
  { ico: "chispa", x: "12%", y: "72%", tam: 30, c: "#12b5a6", d: 1 },
  { ico: "hoja", x: "48%", y: "90%", tam: 28, c: "#22a85a", d: 3 },
  { ico: "estrella", x: "72%", y: "30%", tam: 20, c: "#f0607a", d: 5 },
];

/**
 * Fondo tranquilo para la zona de los niños: pocas formas y una red de puntos muy lenta,
 * sin destellos ni interacción (para no distraer a niños con TDAH o TEA).
 * Sin movimiento si el sistema lo pide.
 * `red={false}` en la sesión de ejercicios: ahí el fondo queda quieto para no competir con la pregunta.
 */
export default function Cielo({ red = true }: { red?: boolean }) {
  return (
    <div className="cielo" aria-hidden="true">
      {red && <Particulas
        densidad={0.35}
        distancia={150}
        velocidad={0.12}
        colores={["#9fb6ff", "#8be3d9", "#c4b5ff", "#ffd88a"]}
        linea="47,91,234"
        opacidadLinea={0.08}
        interactivo={false}
        impulsos={false}
        profundidad={false}
        ondas={false}
      />}
      {FORMAS.map((f, i) => (
        <span key={i} className="cielo-forma" style={{ left: f.x, top: f.y, color: f.c, animationDelay: `${-f.d * 2}s` }}>
          <Icono nombre={f.ico} tam={f.tam} grosor={1.8} />
        </span>
      ))}
    </div>
  );
}
