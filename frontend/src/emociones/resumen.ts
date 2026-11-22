import type { LecturaEnvio, PausaEnvio } from "../api/tipos";

/** Lo que se sabe de cada ejercicio al terminar la sesión. */
export interface RegistroEjercicio {
  n: number;
  inicio_s: number;
  fin_s: number;
  intentos: number;
  acerto: boolean;
  pistas: number;
}
export type TipoEvento = "aviso" | "ausente" | "malestar" | "pausa" | "pista" | "apoyo" | "concentracion" | "frustracion" | "senal_baja" | "cansancio";
export interface EventoSesion { t: number; tipo: TipoEvento }

export interface ResumenEmociones {
  habilidad: string;
  duracion_s: number;
  atencion_media: number | null;
  sin_rostro_pct: number | null;
  emociones: Record<string, number>;
  linea: { t: number; a: number | null; e: string | null }[];
  ejercicios: (RegistroEjercicio & { atencion: number | null; emocion: string | null; distracciones: number })[];
  eventos: EventoSesion[];
  apoyo_max: number;
}

const r3 = (x: number) => Math.round(x * 1000) / 1000;
const media = (xs: number[]) => (xs.length ? r3(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
function moda(xs: (string | null)[]): string | null {
  const c = new Map<string, number>();
  for (const x of xs) if (x) c.set(x, (c.get(x) ?? 0) + 1);
  let mejor: string | null = null, n = 0;
  for (const [k, v] of c) if (v > n) { mejor = k; n = v; }
  return mejor;
}

const DE_MOTIVO: Record<string, TipoEvento> = { atencion_baja: "aviso", ausente: "ausente", malestar: "malestar" };

/** Arma el resumen que se guarda (solo números y etiquetas). Se calcula en el navegador del niño. */
export function construirResumen(o: {
  habilidad: string;
  duracion_s: number;
  intervalo_s: number;
  lecturas: LecturaEnvio[];
  intervenciones: { t: number; motivo: string }[];
  pausas: PausaEnvio[];
  ejercicios: RegistroEjercicio[];
  eventos: EventoSesion[];
  apoyo_max: number;
}): ResumenEmociones {
  const L = o.lecturas;
  const validas = L.filter((l) => l.rostro && l.atencion !== null).map((l) => l.atencion as number);
  const emociones: Record<string, number> = {};
  for (const l of L) if (l.rostro && l.emocion) emociones[String(l.emocion).slice(0, 24)] = (emociones[String(l.emocion).slice(0, 24)] ?? 0) + o.intervalo_s;
  const top = Object.entries(emociones).sort((a, b) => b[1] - a[1]).slice(0, 12);

  // Línea de tiempo: como mucho 200 puntos (si hay más, promedia en tramos)
  const paso = Math.max(1, Math.ceil(L.length / 200));
  const linea: ResumenEmociones["linea"] = [];
  for (let i = 0; i < L.length; i += paso) {
    const tramo = L.slice(i, i + paso);
    const as = tramo.filter((l) => l.rostro && l.atencion !== null).map((l) => l.atencion as number);
    linea.push({ t: Math.min(7200, Math.round(tramo[0].t)), a: media(as), e: moda(tramo.map((l) => (l.rostro ? (l.emocion as string | null) : null)))?.slice(0, 24) ?? null });
  }

  const ejercicios = o.ejercicios.slice(0, 25).map((e) => {
    const dentro = L.filter((l) => l.t >= e.inicio_s && l.t <= e.fin_s);
    return {
      ...e,
      atencion: media(dentro.filter((l) => l.rostro && l.atencion !== null).map((l) => l.atencion as number)),
      emocion: moda(dentro.map((l) => (l.rostro ? (l.emocion as string | null) : null)))?.slice(0, 24) ?? null,
      distracciones: Math.min(100, o.intervenciones.filter((v) => v.t >= e.inicio_s && v.t <= e.fin_s && (v.motivo === "atencion_baja" || v.motivo === "ausente")).length),
    };
  });

  const eventos: EventoSesion[] = [
    ...o.intervenciones.filter((v) => DE_MOTIVO[v.motivo]).map((v) => ({ t: Math.round(v.t), tipo: DE_MOTIVO[v.motivo] })),
    ...o.pausas.map((p) => ({ t: Math.round(p.inicio_s), tipo: "pausa" as const })),
    ...o.eventos,
  ].filter((e) => e.t >= 0 && e.t <= 7200).sort((a, b) => a.t - b.t).slice(0, 150);

  return {
    habilidad: o.habilidad.slice(0, 40),
    duracion_s: Math.min(7200, Math.max(0, Math.round(o.duracion_s))),
    atencion_media: media(validas),
    sin_rostro_pct: L.length ? r3(L.filter((l) => !l.rostro).length / L.length) : null,
    emociones: Object.fromEntries(top.map(([k, v]) => [k, Math.min(7200, Math.round(v))])),
    linea,
    ejercicios,
    eventos,
    apoyo_max: Math.max(0, Math.min(2, o.apoyo_max)),
  };
}
