/**
 * Lista de frases FIJAS que la app dice en voz alta, ya normalizadas como las dirá voz.ts.
 * La usa video/voz/pregrabar.py para generar la voz premium (Supertonic) una sola vez.
 *
 * Uso:  npx vite-node scripts/exportar-frases.ts  → escribe ../video/voz/frases.json
 * Las frases con el nombre del niño no se incluyen: esas se dicen en vivo con Piper.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { frasesParaVoz } from "../src/audio/normalizar";
import { POR_DEFECTO } from "../src/audio/ajustes";
import { CUENTOS, misionDelVideo } from "../src/aprendizaje/cuentos";
import { MUNDO_IDS, MUNDO_INFO } from "../src/aprendizaje/mundosDatos";
import { RETOS } from "../src/aprendizaje/Muevete";

const LETRAS = ["A", "B", "C", "D", "E", "F"];
const textos: string[] = [];
const agregar = (...t: string[]) => textos.push(...t);

// 1) Ejercicios del banco: enunciado, opciones (como las lee la sesión) y pistas
const semillas = path.resolve("../backend/seeds");
for (const f of readdirSync(semillas).filter((n) => /^ejercicios_.*\.json$/.test(n))) {
  for (const e of JSON.parse(readFileSync(path.join(semillas, f), "utf8"))) {
    const c = e.contenido;
    agregar(c.enunciado, ...c.opciones.map((o: string, i: number) => `${LETRAS[i]}: ${o}.`), ...c.opciones, ...(c.pistas ?? []));
  }
}
// 2) Felicitaciones, avisos y pausas
agregar("¡Muy bien!", "Casi. Inténtalo otra vez.", "Vamos con otro. ¡Tú puedes!", "¡Ahora vienen retos especiales!",
  "¡Te mandaron una estrella!", "¿Quieres un juego para descansar un momento?", "Esto parece difícil. ¿Descansamos un momento?",
  "¿Necesitas ayuda? Toca el altavoz y te leo la pregunta.", "¿Quieres descansar un momento?",
  "Llevas un buen rato trabajando. ¿Quieres descansar un momento?", "Hagamos una pausa.", "Respira despacio, con el círculo.",
  "Vamos a respirar juntos. Mira la burbuja.", "Muy bien. Cuando quieras, seguimos.", "¡Encontraste todas las parejas!",
  "¡Vamos a jugar con las cosas de tu casa!", "Hola. Así sonará la voz de NeuroBridge. ¡Tú puedes!",
  "Hola. Así suena la lectura en voz alta.", "¿Qué quieres practicar hoy?", "¡Terminaste! Muy buen trabajo.", "¡Gracias por venir!",
  POR_DEFECTO.fraseDistraccion, POR_DEFECTO.fraseAusente, ...[3, 5, 8].map((n) => `¡Racha de ${n}!`), ...RETOS);
// 3) Conteo de los juegos (1 a 10) y mundos
agregar(...Array.from({ length: 11 }, (_, i) => String(i)));
for (const m of MUNDO_IDS) {
  const c = CUENTOS[m];
  agregar(`¡Vamos al mundo ${MUNDO_INFO[m].nombre}!`, c.titulo, ...c.pasos, misionDelVideo(m),
    `Mundo ${MUNDO_INFO[m].nombre}. ${MUNDO_INFO[m].frase}. Tu misión: ${c.titulo}.`);
}
agregar(...CUENTOS.casa.pasos);

const unicas = [...new Set(textos.flatMap((t) => frasesParaVoz(t)))].filter((f) => f.length <= 220).sort();
const salida = path.resolve("../video/voz/frases.json");
writeFileSync(salida, JSON.stringify(unicas, null, 1));
console.log(`Frases fijas: ${unicas.length} → ${salida}`);
