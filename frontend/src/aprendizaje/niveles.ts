/**
 * Cómo ve el niño su estilo y su nivel.
 *
 * - Cada estilo de aprendizaje tiene un «modo de juego» con nombre, ícono y color propios, para que
 *   el niño sepa qué va a pasar hoy (estructura predecible: importante en TEA).
 * - Cada nivel de dominio (1 a 3, ver backend/app/modules/dominio/estimador.py) es un «mundo».
 *   El niño avanza por el camino Jardín → Montaña → Espacio. Bajar de nivel nunca se anuncia
 *   como un fracaso: se dice que va a practicar en ese mundo.
 */
import type { NombreIcono } from "../marca/Iconos";
import type { Estilo } from "./escenas";

export type Modo = { titulo: string; icono: NombreIcono; frase: string; clase: string };

export const MODOS: Record<Estilo, Modo> = {
  visual: { titulo: "Mirar y descubrir", icono: "ojo", frase: "Hoy cada pregunta trae dibujos. ¡Mira bien!", clase: "modo-visual" },
  auditivo: { titulo: "Escuchar", icono: "audio", frase: "Hoy te leo cada pregunta. ¡Abre bien las orejas!", clase: "modo-auditivo" },
  lectoescritura: { titulo: "Leer y escribir", icono: "libro", frase: "Hoy lees la pregunta y puedes escribir tu respuesta.", clase: "modo-lectura" },
  movimiento: { titulo: "Tocar y moverse", icono: "jugar", frase: "Hoy tocas para contar y cada 3 preguntas nos movemos.", clase: "modo-movimiento" },
  mixto: { titulo: "Un poco de todo", icono: "chispa", frase: "Hoy hay dibujos, voz y juegos para tocar.", clase: "modo-mixto" },
};

export type Mundo = { n: number; nombre: string; al: string; icono: NombreIcono; clase: string; llegar: string; practicar: string };

export const MUNDOS: Mundo[] = [
  { n: 1, nombre: "Jardín", al: "al Jardín", icono: "hoja", clase: "mundo-jardin", llegar: "¡Empiezas en el Jardín!", practicar: "Hoy practicamos en el Jardín." },
  { n: 2, nombre: "Montaña", al: "a la Montaña", icono: "sol", clase: "mundo-montana", llegar: "¡Subiste a la Montaña!", practicar: "Seguimos practicando en la Montaña." },
  { n: 3, nombre: "Espacio", al: "al Espacio", icono: "cohete", clase: "mundo-espacio", llegar: "¡Llegaste al Espacio!", practicar: "Exploramos el Espacio." },
];

export const mundoDe = (nivel: number): Mundo => MUNDOS[Math.min(MUNDOS.length, Math.max(1, nivel)) - 1];

/** Lo que devuelve el cierre de sesión en kpi.dominio (backend: dominio.service.aplicar_sesion). */
export type AvanceNivel = { nivel_antes: number; nivel_despues: number; progreso?: number; nivel_max?: number };

export function leerAvance(kpi: Record<string, unknown> | undefined): AvanceNivel | null {
  const d = kpi?.dominio as Partial<AvanceNivel> | undefined;
  if (!d || typeof d.nivel_antes !== "number" || typeof d.nivel_despues !== "number") return null;
  return { nivel_antes: d.nivel_antes, nivel_despues: d.nivel_despues, progreso: Number(d.progreso ?? 0), nivel_max: Number(d.nivel_max ?? MUNDOS.length) };
}

/** Frase para el niño según cómo terminó la sesión. Nunca dice «bajaste». */
export function fraseAvance(a: AvanceNivel): string {
  const m = mundoDe(a.nivel_despues);
  if (a.nivel_despues > a.nivel_antes) return m.llegar;
  if (a.nivel_despues < a.nivel_antes) return m.practicar;
  const p = a.progreso ?? 0;
  if (a.nivel_despues >= (a.nivel_max ?? MUNDOS.length)) return p >= 0.85 ? "¡Dominas el Espacio!" : "Sigues explorando el Espacio.";
  if (p >= 0.75) return `¡Ya casi llegas ${mundoDe(a.nivel_despues + 1).al}!`;
  if (p >= 0.4) return "¡Vas avanzando por el camino!";
  return "Cada pregunta te acerca al siguiente mundo.";
}
