import type { ReactNode } from "react";
import "./mascota.css";

/**
 * Mascotas animadas, dibujadas en SVG (sin fotos ni personajes con marca).
 *
 * Todas comparten el mismo «esqueleto» (cuerpo, cabeza, ojos, brazos, patas) y cada especie pone sus
 * orejas, cola y detalles. Así se animan igual: respiran, parpadean, saltan con un acierto, animan
 * cuando falla y celebran. Con la etapa del compañero ganan accesorios:
 *   0 Bebé · 1 Explorador (pañuelo) · 2 Aventurero (+ insignia) · 3 Héroe (+ capa) · 4 Leyenda (+ corona y brillo).
 * Las animaciones se apagan con «animaciones calmadas» y con prefers-reduced-motion (mascota.css).
 */

export type EstadoMascota = "quieto" | "feliz" | "celebra" | "animo";
export type Animal = "perrito" | "gatito" | "conejo" | "panda" | "buho" | "pinguino" | "zorro" | "tortuga";

type Especie = {
  piel: string;      // color principal
  panza: string;     // panza y hocico
  oscuro: string;    // orejas, manchas, patas
  ave?: boolean;     // pico en vez de boca
  detras?: ReactNode;    // cola y lo que va detrás del cuerpo
  orejas?: ReactNode;    // lo que va detrás de la cabeza
  encima?: ReactNode;    // lo que va sobre la cabeza (orejas caídas, mechones)
  cara?: ReactNode;      // hocico, nariz, bigotes, antifaz
  cuerpo?: ReactNode;    // reemplaza el cuerpo (caparazón de la tortuga)
  brazos?: string;       // color de brazos (alas, aletas)
  patas?: string;
  contorno?: string;     // borde suave para las especies claras (sobre fondo blanco)
  ojosClaros?: boolean;  // ojos felices en blanco (el panda los tiene sobre parches negros)
};

const NARIZ = "#3a2a24";

const ESPECIES: Record<Animal, Especie> = {
  perrito: {
    piel: "#d39a5e", panza: "#f6e2c8", oscuro: "#7a4a2a",
    detras: <path className="m-cola" d="M80 96 Q98 92 99 74" stroke="#d39a5e" strokeWidth="7" strokeLinecap="round" fill="none" />,
    encima: <>
      <ellipse cx="31" cy="50" rx="9" ry="18" transform="rotate(18 31 50)" fill="#7a4a2a" />
      <ellipse cx="89" cy="50" rx="9" ry="18" transform="rotate(-18 89 50)" fill="#7a4a2a" />
    </>,
    cara: <>
      <ellipse cx="73" cy="43" rx="9" ry="7.5" fill="#7a4a2a" opacity="0.28" />
      <ellipse cx="60" cy="63" rx="12" ry="9" fill="#f6e2c8" />
      <ellipse cx="60" cy="58.5" rx="4.6" ry="3.3" fill={NARIZ} />
    </>,
  },
  gatito: {
    piel: "#f4a95e", panza: "#fde8d0", oscuro: "#c8702d",
    detras: <path className="m-cola" d="M80 100 Q108 98 100 72 Q97 64 91 68" stroke="#f4a95e" strokeWidth="7" strokeLinecap="round" fill="none" />,
    orejas: <>
      <path d="M33 40 L37 13 L55 28 Z" fill="#f4a95e" /><path d="M38 33 L40 20 L49 28 Z" fill="#ffb8c4" />
      <path d="M87 40 L83 13 L65 28 Z" fill="#f4a95e" /><path d="M82 33 L80 20 L71 28 Z" fill="#ffb8c4" />
    </>,
    cara: <>
      <path d="M54 27 L56 35 M60 25 L60 34 M66 27 L64 35" stroke="#c8702d" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M57 58 L63 58 L60 61.5 Z" fill="#ff8fa3" />
      <path d="M44 60 L33 58 M44 64 L33 66 M76 60 L87 58 M76 64 L87 66" stroke="#9b6a48" strokeWidth="1.4" strokeLinecap="round" />
    </>,
  },
  conejo: {
    piel: "#f2edf0", panza: "#ffffff", oscuro: "#d8cbd2", contorno: "#ddd2d9",
    detras: <circle className="m-cola" cx="84" cy="100" r="7" fill="#ffffff" stroke="#e6dce2" strokeWidth="1.5" />,
    orejas: <>
      <ellipse cx="47" cy="16" rx="7.5" ry="21" transform="rotate(-8 47 16)" fill="#f2edf0" />
      <ellipse cx="47" cy="18" rx="3.6" ry="15" transform="rotate(-8 47 18)" fill="#ffc2cf" />
      <g className="m-oreja-d">
        <ellipse cx="73" cy="16" rx="7.5" ry="21" transform="rotate(10 73 16)" fill="#f2edf0" />
        <ellipse cx="73" cy="18" rx="3.6" ry="15" transform="rotate(10 73 18)" fill="#ffc2cf" />
      </g>
    </>,
    cara: <>
      <ellipse cx="60" cy="59" rx="3.6" ry="2.6" fill="#ff8fa3" />
      <rect x="57" y="64" width="6" height="5" rx="1.5" fill="#ffffff" stroke="#d8cbd2" strokeWidth="1" />
    </>,
  },
  panda: {
    piel: "#ffffff", panza: "#ffffff", oscuro: "#2b2b35", brazos: "#2b2b35", patas: "#2b2b35", contorno: "#dcdce6", ojosClaros: true,
    orejas: <><circle cx="35" cy="27" r="10" fill="#2b2b35" /><circle cx="85" cy="27" r="10" fill="#2b2b35" /></>,
    cara: <>
      <ellipse cx="48" cy="52" rx="9" ry="11" transform="rotate(25 48 52)" fill="#2b2b35" />
      <ellipse cx="72" cy="52" rx="9" ry="11" transform="rotate(-25 72 52)" fill="#2b2b35" />
      <ellipse cx="60" cy="60" rx="4.4" ry="3.2" fill="#2b2b35" />
    </>,
  },
  buho: {
    piel: "#a2734b", panza: "#ecd6b6", oscuro: "#6e4a2f", ave: true, brazos: "#6e4a2f", patas: "#f2a33a",
    orejas: <><path d="M34 32 L30 12 L48 26 Z" fill="#6e4a2f" /><path d="M86 32 L90 12 L72 26 Z" fill="#6e4a2f" /></>,
    cara: <>
      <circle cx="48" cy="51" r="12" fill="#f5e6c8" stroke="#f2b544" strokeWidth="2.5" />
      <circle cx="72" cy="51" r="12" fill="#f5e6c8" stroke="#f2b544" strokeWidth="2.5" />
    </>,
  },
  pinguino: {
    piel: "#2f3a48", panza: "#ffffff", oscuro: "#1f2731", ave: true, brazos: "#2f3a48", patas: "#f39a2e",
    cara: <ellipse cx="60" cy="56" rx="22" ry="19" fill="#ffffff" />,
  },
  zorro: {
    piel: "#ee7d32", panza: "#fff5ea", oscuro: "#3d2c24",
    detras: <g className="m-cola">
      <ellipse cx="92" cy="86" rx="11" ry="21" transform="rotate(35 92 86)" fill="#ee7d32" />
      <ellipse cx="101" cy="72" rx="6" ry="8" transform="rotate(35 101 72)" fill="#fff5ea" />
    </g>,
    orejas: <>
      <path d="M32 40 L34 9 L54 27 Z" fill="#ee7d32" /><path d="M33 22 L34 9 L43 17 Z" fill="#3d2c24" />
      <path d="M88 40 L86 9 L66 27 Z" fill="#ee7d32" /><path d="M87 22 L86 9 L77 17 Z" fill="#3d2c24" />
    </>,
    cara: <>
      <path d="M31 56 Q46 52 60 70 Q74 52 89 56 Q80 76 60 78 Q40 76 31 56 Z" fill="#fff5ea" />
      <ellipse cx="60" cy="61" rx="4.4" ry="3.2" fill={NARIZ} />
    </>,
  },
  tortuga: {
    piel: "#82c96f", panza: "#f3e3a2", oscuro: "#3f7d3a", patas: "#82c96f", brazos: "#82c96f",
    cuerpo: <g>
      <ellipse cx="60" cy="92" rx="31" ry="21" fill="#f0c96a" />
      <path d="M31 92 Q33 66 60 64 Q87 66 89 92 Z" fill="#5aa452" />
      <path d="M60 66 L60 92 M44 72 L50 92 M76 72 L70 92 M37 84 L83 84" stroke="#3f7d3a" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
    </g>,
    cara: <ellipse cx="60" cy="60" rx="2.6" ry="1.8" fill="#2f5a2a" />,
  },
};

/** Accesorios de cada etapa: dibujados delante o detrás del cuerpo. */
function Capa() {
  return <path className="m-capa" d="M40 76 Q60 70 80 76 L92 108 Q60 116 28 108 Z" fill="#5b6cff" opacity="0.95" />;
}
function Panuelo() {
  return <path d="M40 76 Q60 84 80 76 L74 82 L60 94 L46 82 Z" fill="#ff6b5a" stroke="#e04f40" strokeWidth="1" />;
}
function Insignia() {
  return <path d="M74 86 l2.4 4.8 5.3.8-3.8 3.7.9 5.3-4.8-2.5-4.8 2.5.9-5.3-3.8-3.7 5.3-.8z" fill="#ffc93c" stroke="#e0a400" strokeWidth="1" />;
}
function Corona() {
  return (
    <g className="m-corona">
      <path d="M45 26 L48 12 L55 21 L60 8 L65 21 L72 12 L75 26 Z" fill="#ffc93c" stroke="#e0a400" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="60" cy="19" r="2.2" fill="#ff5c8a" />
    </g>
  );
}

function Ojos({ estado, ave, claros }: { estado: EstadoMascota; ave?: boolean; claros?: boolean }) {
  const contentos = estado === "feliz" || estado === "celebra";
  if (contentos) {
    return (
      <g stroke={claros ? "#ffffff" : "#1d1d26"} strokeWidth="3.2" strokeLinecap="round" fill="none">
        <path d="M43 53 Q48 46 53 53" /><path d="M67 53 Q72 46 77 53" />
      </g>
    );
  }
  const r = ave ? 6.5 : 5.6;
  return (
    <g className="m-ojos">
      <circle cx="48" cy="52" r={r} fill="#1d1d26" /><circle cx="72" cy="52" r={r} fill="#1d1d26" />
      <circle cx="50" cy="49.5" r="2" fill="#fff" /><circle cx="74" cy="49.5" r="2" fill="#fff" />
      {estado === "animo" && (
        <g stroke="#1d1d26" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.8">
          <path d="M42 40 Q48 36 53 40" /><path d="M67 40 Q72 36 78 40" />
        </g>
      )}
    </g>
  );
}

function Boca({ estado, ave, abierta }: { estado: EstadoMascota; ave?: boolean; abierta?: number }) {
  // Hablando (videos): la boca se abre según el volumen de la voz, sin cambiar los ojos
  if (abierta !== undefined && abierta > 0.08) {
    const a = Math.min(1, abierta);
    if (ave) return <g><path d="M53 59 L67 59 L60 64 Z" fill="#f39a2e" /><path d={`M54 ${64 + a * 2} L66 ${64 + a * 2} L60 ${69 + a * 6} Z`} fill="#e07f18" /></g>;
    return <g><ellipse cx="60" cy={67 + a * 2} rx={5 + a * 2} ry={1.5 + a * 5.5} fill="#6b2632" />{a > 0.4 && <ellipse cx="60" cy={69 + a * 4} rx={3 + a} ry={1.5 + a} fill="#ff8fa3" />}</g>;
  }
  if (ave) {
    const abierto = estado === "feliz" || estado === "celebra";
    return abierto
      ? <g><path d="M53 60 L67 60 L60 66 Z" fill="#f39a2e" /><path d="M54 67 L66 67 L60 72 Z" fill="#e07f18" /></g>
      : <path d="M53 59 L67 59 L60 69 Z" fill="#f39a2e" stroke="#d97f1c" strokeWidth="1" strokeLinejoin="round" />;
  }
  if (estado === "feliz" || estado === "celebra") {
    return <g><path d="M52 66 Q60 79 68 66 Z" fill="#6b2632" /><ellipse cx="60" cy="72" rx="4.2" ry="2.6" fill="#ff8fa3" /></g>;
  }
  return <path d="M53 66 Q60 72 67 66" stroke="#1d1d26" strokeWidth="2.4" strokeLinecap="round" fill="none" />;
}

export const NOMBRE_ANIMAL: Record<Animal, string> = {
  perrito: "Perrito", gatito: "Gatito", conejo: "Conejo", panda: "Panda",
  buho: "Búho", pinguino: "Pingüino", zorro: "Zorro", tortuga: "Tortuga",
};
export const ANIMALES = Object.keys(ESPECIES) as Animal[];
export const esAnimal = (a: string | null | undefined): a is Animal => !!a && a in ESPECIES;

export default function Mascota({ animal, estado = "quieto", etapa = 0, tam = 96, etiqueta, className = "", boca }: {
  animal: string;
  estado?: EstadoMascota;
  etapa?: number;
  tam?: number;
  /** Si se da, la mascota se anuncia como imagen; si no, es decorativa. */
  etiqueta?: string;
  className?: string;
  /** Apertura de la boca de 0 a 1 mientras habla (videos con narración) */
  boca?: number;
}) {
  const e = ESPECIES[esAnimal(animal) ? animal : "perrito"];
  const brazos = e.brazos ?? e.piel;
  const patas = e.patas ?? e.oscuro;
  return (
    <svg className={`masc masc-${animal} est-${estado} etapa-${etapa} ${className}`} viewBox="0 0 120 120" width={tam} height={tam}
      role={etiqueta ? "img" : undefined} aria-label={etiqueta} aria-hidden={etiqueta ? undefined : true} focusable="false">
      {etapa >= 4 && <circle className="m-aura" cx="60" cy="64" r="50" fill="url(#m-brillo)" />}
      <defs>
        <radialGradient id="m-brillo"><stop offset="0" stopColor="#fff3b0" stopOpacity="0.9" /><stop offset="1" stopColor="#ffd84d" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse className="m-sombra" cx="60" cy="113" rx="28" ry="4.5" fill="#000" opacity="0.12" />
      <g className="m-todo">
        {etapa >= 3 && <Capa />}
        {e.detras}
        {e.cuerpo ?? <>
          <ellipse cx="60" cy="90" rx="24" ry="21" fill={e.piel} stroke={e.contorno} strokeWidth={e.contorno ? 1.6 : 0} />
          <ellipse cx="60" cy="94" rx="15" ry="13" fill={e.panza} />
        </>}
        <ellipse cx="48" cy="107" rx="9" ry="5" fill={patas} />
        <ellipse cx="72" cy="107" rx="9" ry="5" fill={patas} />
        <g className="m-brazo-i"><ellipse cx="37" cy="88" rx="6.5" ry="11" transform="rotate(20 37 88)" fill={brazos} /></g>
        <g className="m-brazo-d"><ellipse cx="83" cy="88" rx="6.5" ry="11" transform="rotate(-20 83 88)" fill={brazos} /></g>
        {etapa >= 1 && <Panuelo />}
        {etapa >= 2 && <Insignia />}
        <g className="m-cabeza">
          {e.orejas}
          <ellipse cx="60" cy="50" rx="31" ry="28" fill={e.piel} stroke={e.contorno} strokeWidth={e.contorno ? 1.6 : 0} />
          {e.encima}
          {e.cara}
          <Ojos estado={estado} ave={e.ave} claros={e.ojosClaros} />
          {!e.ave && <><ellipse cx="41" cy="63" rx="5" ry="3" fill="#ff8fa3" opacity="0.45" /><ellipse cx="79" cy="63" rx="5" ry="3" fill="#ff8fa3" opacity="0.45" /></>}
          <Boca estado={estado} ave={e.ave} abierta={boca} />
          {etapa >= 4 && <Corona />}
        </g>
      </g>
      {estado === "celebra" && (
        <g className="m-chispas" fill="#ffc93c">
          <path d="M14 30 l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" /><path d="M104 22 l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
          <path d="M108 70 l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z" fill="#ff7aa2" />
          <path d="M10 76 l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z" fill="#5fd1c4" />
        </g>
      )}
    </svg>
  );
}
