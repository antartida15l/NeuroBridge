/** Íconos de línea propios (sin emojis): un solo estilo en toda la aplicación. */
const P: Record<string, string> = {
  inicio: "M3 10.5 12 3l9 7.5|M5 9.5V21h14V9.5|M10 21v-6h4v6",
  ninos: "M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5|M16.5 14.6c2.6.2 4.5 1.9 5 5.4",
  vivo: "M3 12h4l3-8 4 16 3-8h4",
  reporte: "M5 20V11|M11 20V5|M17 20v-6|M3 20.5h18",
  ayuda: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z|M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4|M12 16v.01",
  especialista: "M6 3v6a5 5 0 0 0 10 0V3|M11 14v2a5 5 0 0 0 10 0v-1",
  permisos: "M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z|m9 12 2 2 4-4",
  historial: "M12 7v5l3 2",
  ajustes: "M4 6h9|M17 6h3|M4 12h3|M11 12h9|M4 18h11|M19 18h1",
  audio: "M4 9h4l5-4v14l-5-4H4z|M16.5 8.5a5 5 0 0 1 0 7|M19 6a8.5 8.5 0 0 1 0 12",
  silencio: "M4 9h4l5-4v14l-5-4H4z|m17 9 5 6|m22 9-5 6",
  candado: "M8 10.5V7.5a4 4 0 0 1 8 0v3",
  abierto: "M8 10.5V7.5a4 4 0 0 1 7.6-1.7",
  salir: "M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3|M10 8l-4 4 4 4|M6 12h10",
  camara: "M3 8.5A2.5 2.5 0 0 1 5.5 6H8l1.5-2h5L16 6h2.5A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z",
  estrella: "m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z",
  check: "m5 12.5 4.5 4.5L19 7.5",
  x: "M6 6l12 12|M18 6 6 18",
  pausa: "M9 5v14|M15 5v14",
  atras: "M19 12H5|M11 6l-6 6 6 6",
  adelante: "M5 12h14|M13 6l6 6-6 6",
  mas: "M12 5v14|M5 12h14",
  chispa: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z|M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z",
  info: "M12 11v6|M12 7.5v.5",
  capas: "m12 3 9 5-9 5-9-5z|m3 13 9 5 9-5",
  ojo: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z",
  corazon: "M12 20s-7-4.4-9-9.1C1.7 7.7 3.8 4.5 7.1 4.5c2 0 3.6 1.1 4.9 3 1.3-1.9 2.9-3 4.9-3 3.3 0 5.4 3.2 4.1 6.4C19 15.6 12 20 12 20z",
  investigacion: "M9 3h6|M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3|M7.5 15h9",
  documento: "M7 3h7l5 5v13H7z|M14 3v5h5|M10 13h6|M10 17h6",
  reproducir: "M7 4.5v15l12-7.5z",
  libro: "M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z|M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5",
  letras: "M4 7V5h16v2|M12 5v14|M9 19h6",
  suma: "M12 8v8|M8 12h8",
  resta: "M8 12h8",
  usuario: "M4 21c.8-4 4-6 8-6s7.2 2 8 6",
  respirar: "M3 8h11a3 3 0 1 0-3-3|M3 16h14a3 3 0 1 1-3 3|M3 12h17",
  campana: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4z|M10 21h4",
  repetir: "M4 12a8 8 0 0 1 14-5.3L20 9|M20 4v5h-5|M20 12a8 8 0 0 1-14 5.3L4 15|M4 20v-5h5",
  video: "M3 7.5A2.5 2.5 0 0 1 5.5 5h8A2.5 2.5 0 0 1 16 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-8A2.5 2.5 0 0 1 3 16.5z|m16 10 5-3v10l-5-3",
  telefono: "M5 4h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 6.1 6.1l1.4-2.3L20 15.5V19a2 2 0 0 1-2.2 2A17 17 0 0 1 3 6.2 2 2 0 0 1 5 4z",
  calendario: "M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18.5z|M8 3v4|M16 3v4|M4 10h16",
  enlace: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1|M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  enviar: "M4 12 20 4l-6 16-3-7z|M11 13l9-9",
  // Para los perfiles de los niños y la zona de juego
  cohete: "M12 2.5c3 2 4.5 5.5 4.5 9.5l-2 3.5h-5l-2-3.5c0-4 1.5-7.5 4.5-9.5z|M12 8.3a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 1 0 0-3.4|M7.5 12.5 5 15.5l2.6.4|M16.5 12.5l2.5 3-2.6.4|M10.5 18.5 12 21.5l1.5-3",
  sol: "M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 1 0 0-9|M12 2v2.2|M12 19.8V22|M2 12h2.2|M19.8 12H22|M4.9 4.9l1.6 1.6|M17.5 17.5l1.6 1.6|M4.9 19.1l1.6-1.6|M17.5 6.5l1.6-1.6",
  hoja: "M5 19.5C5 11 10 6 20 4.5 19.5 14 14.5 19.5 6 19.5|M5 19.5c3-4 6-6.8 9.5-8.8",
  nube: "M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 9.5a4.5 4.5 0 0 0 0 9z",
  planeta: "M12 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 1 0 0-11|M5.2 14.8C3.2 17 2.6 18.9 3.4 19.6c1.6 1.4 7.5-1.6 12.2-5.8s7.7-8.6 6.4-10.1c-.6-.7-2.3-.4-4.5 1",
  jugar: "M8 5.2v13.6L19 12z",
  musica: "M9 18V5.5l11-2V16|M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z|M20 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z",
  pincel: "M14.5 4.5l5 5L10 19l-5 .5.5-5z|M12.5 6.5l5 5",
  sobre: "M3.5 6.5h17v11h-17z|m4 7.2 8 6 8-6",
  descargar: "M12 4v11|m7 10 5 5 5-5|M4.5 19.5h15",
  basura: "M4 7h16|M9.5 7V4.5h5V7|M6.2 7l.9 13h9.8l.9-13|M10 11v5.5|M14 11v5.5",
  ocultar: "M3 3l18 18|M10.6 6.2A9.6 9.6 0 0 1 12 6c5 0 8.5 4 10 6a17 17 0 0 1-3.2 3.6|M6.6 6.6C4.4 8 2.9 10 2 12c1.5 2 5 6 10 6 1.7 0 3.2-.4 4.5-1.1|M9.9 9.9a3 3 0 0 0 4.2 4.2",
  sube: "M4 17l6-6 4 4 6-7|M15 8h5v5",
  baja: "M4 7l6 6 4-4 6 7|M15 16h5v-5",
  igual: "M5 9.5h14|M5 14.5h14",
};
const CIRCULOS: Record<string, [number, number, number][]> = {
  ninos: [[9, 8, 3.5], [17, 9, 2.5]],
  especialista: [[21, 13, 2]],
  historial: [[12, 12, 9]],
  ajustes: [[15, 6, 2], [9, 12, 2], [17, 18, 2]],
  camara: [[12, 13, 3.5]],
  info: [[12, 12, 9]],
  ojo: [[12, 12, 3]],
  suma: [[12, 12, 9]],
  resta: [[12, 12, 9]],
  usuario: [[12, 8, 4]],
};
const RECT: Record<string, boolean> = { candado: true, abierto: true };

export type NombreIcono = keyof typeof P;

interface Props {
  nombre: NombreIcono;
  tam?: number;
  grosor?: number;
  relleno?: boolean;
  className?: string;
  titulo?: string;
}

export function Icono({ nombre, tam = 20, grosor = 2, relleno = false, className, titulo }: Props) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill={relleno ? "currentColor" : "none"} stroke="currentColor" strokeWidth={grosor}
      strokeLinecap="round" strokeLinejoin="round" className={`icono ${className ?? ""}`} aria-hidden={titulo ? undefined : true} role={titulo ? "img" : undefined} focusable="false">
      {titulo && <title>{titulo}</title>}
      {RECT[nombre] && <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />}
      {(CIRCULOS[nombre] ?? []).map(([cx, cy, r], i) => <circle key={i} cx={cx} cy={cy} r={r} fill="none" />)}
      {P[nombre].split("|").map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}
