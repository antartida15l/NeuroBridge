/**
 * Guion de los videos de los mundos, sacado de los datos de la app (cuentos, fotos y guías).
 * Uso: npx vite-node scripts/exportar-historias.ts → ../video/historias.json
 * Después: video/audio/generar_audio.py crea la narración, la música y los efectos.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CUENTOS } from "../src/aprendizaje/cuentos";
import { GUIA_VIDEO, MUNDO_IDS, MUNDO_INFO } from "../src/aprendizaje/mundosDatos";

const catalogo = JSON.parse(readFileSync(path.resolve("public/imagenes/catalogo.json"), "utf8"));
const FEMENINAS = new Set(["Lumi", "Tula", "Copo"]);
// Guion propio para video: mismo problema y misión que el cuento de la app, escrito para narrar
const GUION: Record<string, { viven: boolean; problema: string; mision: string }> = {
  oceano: { viven: true, problema: "Pero un día, ¡el faro del arrecife se apagó! Los peces no encuentran el camino a casa.", mision: "Cada respuesta correcta junta una estrella de mar para encenderlo. ¿Me ayudas?" },
  granja: { viven: true, problema: "Hoy los animales despertaron con mucha hambre, ¡y el desayuno no está listo!", mision: "Cada respuesta correcta llena un plato. ¿Me ayudas?" },
  frutas: { viven: false, problema: "Hoy es la gran feria de las frutas, ¡pero la canasta está vacía!", mision: "Por cada respuesta correcta, recogemos una fruta. ¿Me ayudas?" },
  espacio: { viven: false, problema: "Nuestro cohete quiere llegar hasta Saturno, ¡pero no tiene combustible!", mision: "Cada respuesta correcta carga el tanque. ¿Me ayudas a despegar?" },
  dinos: { viven: true, problema: "Una mamá dinosaurio perdió su huevo, ¡y está muy preocupada!", mision: "Cada respuesta correcta nos acerca un paso al nido. ¿Me ayudas?" },
  vehiculos: { viven: false, problema: "¡Empieza la gran carrera! Pero el auto necesita un buen piloto.", mision: "Cada respuesta correcta nos hace avanzar. ¿Me ayudas a llegar a la meta?" },
  selva: { viven: true, problema: "El león está solito, ¡y quiere hacer una fiesta con todos sus amigos!", mision: "Cada respuesta correcta suma un invitado. ¿Me ayudas?" },
  heroes: { viven: false, problema: "¡Alerta en la ciudad! Alguien necesita ayuda.", mision: "Cada respuesta correcta prepara una parte del rescate. ¿Me ayudas?" },
  deportes: { viven: false, problema: "¡Llegó el gran campeonato! Nuestro equipo quiere ganar la copa.", mision: "Cada respuesta correcta es un punto para el equipo. ¿Me ayudas?" },
};

const historias = Object.fromEntries(MUNDO_IDS.map((m) => {
  const info = MUNDO_INFO[m];
  const guia = GUIA_VIDEO[m];
  const items = catalogo.temas[m].items as { clave: string; plural: string; src: string }[];
  const g = GUION[m];
  const tres = items.slice(0, 3).map((i) => i.plural);
  return [m, {
    nombre: info.nombre, color: info.color, titulo: CUENTOS[m].titulo, guia,
    vozGuia: FEMENINAS.has(guia.nombre) ? "F3" : "M2",
    escenas: [
      { id: "apertura", voz: "narrador", texto: `Había una vez, en el mundo ${info.nombre}…` },
      { id: "guia", voz: "guia", texto: `¡Hola! Soy ${guia.nombre}. ¡Qué bueno que llegaste a mi mundo!` },
      { id: "habitantes", voz: "narrador", texto: `${g.viven ? "Aquí viven" : "Aquí encontrarás"} ${tres[0]}, ${tres[1]} y ${tres[2]}.`, fotos: items.slice(0, 5).map((i) => ({ src: i.src, nombre: i.plural })) },
      { id: "problema", voz: "narrador", texto: g.problema },
      { id: "mision", voz: "guia", texto: g.mision },
      { id: "final", voz: "narrador", texto: "¡Vamos! ¡A jugar!" },
    ],
  }];
}));
writeFileSync(path.resolve("../video/historias.json"), JSON.stringify(historias, null, 1));
console.log(Object.values(historias).map((h) => `${h.nombre}: ${h.escenas.map((e) => e.texto).join(" | ")}`).join("\n"));
