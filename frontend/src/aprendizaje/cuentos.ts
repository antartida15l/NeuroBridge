/**
 * Cuentos donde el niño es el protagonista: cada mundo tiene una misión y cada acierto la hace avanzar.
 * El nombre del niño solo se usa aquí, en su pantalla (no sale hacia ningún servicio).
 * Si falla, el cuento no retrocede: solo avanza con los aciertos, sin castigo.
 */
import { GUIA_VIDEO, type MundoId } from "./mundosDatos";

export type Cuento = { titulo: string; intro: (yo: string, amigo: string) => string; pasos: string[]; final: (yo: string, amigo: string) => string };

export const CUENTOS: Record<MundoId | "casa", Cuento> = {
  oceano: {
    titulo: "El faro del arrecife",
    intro: (yo, amigo) => `${yo} y ${amigo} bajan al fondo del mar. ¡El faro del arrecife se apagó! Cada respuesta correcta junta una estrella de mar para encenderlo.`,
    pasos: ["Una tortuga les muestra el camino.", "Los peces de colores se ponen en fila para ayudar.", "¡Una estrella de mar brilla en la arena!", "El pulpo abre una cueva secreta.", "El faro empieza a parpadear…", "Los delfines saltan de alegría.", "¡Ya casi está encendido!"],
    final: (yo) => `¡${yo} encendió el faro del arrecife! Todos los peces pueden volver a casa.`,
  },
  granja: {
    titulo: "El gran desayuno de la granja",
    intro: (yo, amigo) => `En la granja, los animales despertaron con hambre. ${yo} y ${amigo} tienen que preparar el gran desayuno: cada acierto llena un plato.`,
    pasos: ["Los pollitos reciben sus semillas.", "El perrito mueve la cola: ¡ya tiene su plato!", "La vaca da leche fresca para todos.", "Los gatitos se acercan maullando.", "El conejo encontró zanahorias.", "¡La mesa ya está casi llena!", "Todos se sientan a desayunar."],
    final: (yo) => `¡Gracias a ${yo}, todos los animales de la granja desayunaron felices!`,
  },
  frutas: {
    titulo: "La feria de las frutas",
    intro: (yo, amigo) => `Hoy es la feria de las frutas y la canasta está vacía. ${yo} y ${amigo} recogen una fruta por cada respuesta correcta.`,
    pasos: ["Encontraron fresas rojas y brillantes.", "Un racimo de uvas cayó del árbol.", "Las naranjas ruedan hasta la canasta.", "Los plátanos se ponen en fila.", "Las manzanas huelen riquísimo.", "¡La canasta pesa un montón!", "Ya se ve el puesto de la feria."],
    final: (yo) => `¡${yo} llenó la canasta y ganó el primer premio de la feria!`,
  },
  espacio: {
    titulo: "Misión a Saturno",
    intro: (yo, amigo) => `Comandante ${yo}: el cohete necesita combustible para llegar a Saturno. ${amigo} es tu copiloto. Cada acierto carga el tanque.`,
    pasos: ["Motores encendidos.", "Despegue… ¡3, 2, 1!", "Pasan junto a la Luna.", "Se ve la Tierra pequeñita, azul y blanca.", "Un astronauta saluda desde la estación espacial.", "¡Los anillos de Saturno ya se ven!", "Preparando el aterrizaje."],
    final: (yo) => `¡Misión cumplida! ${yo} llegó a Saturno.`,
  },
  dinos: {
    titulo: "El huevo perdido",
    intro: (yo, amigo) => `Una mamá dinosaurio perdió su huevo. ${yo} y ${amigo} lo buscan por el valle: cada acierto los acerca un paso.`,
    pasos: ["Encontraron huellas enormes en el barro.", "Un triceratops les indica el camino.", "Cruzan el río sobre unas piedras.", "El cuello largo mira desde lo alto: ¡lo ve!", "Ahí está el nido entre los helechos.", "El huevo se mueve un poquito…", "¡Crac! Algo está saliendo."],
    final: (yo) => `¡${yo} devolvió el huevo a su mamá y nació un dinosaurio bebé!`,
  },
  vehiculos: {
    titulo: "La gran carrera",
    intro: (yo, amigo) => `Empieza la gran carrera de vehículos. ${yo} conduce y ${amigo} lleva el mapa. Cada acierto avanza un tramo.`,
    pasos: ["Salen con el auto rojo.", "Suben al tren en la estación.", "El tren cruza el puente.", "Ahora toca volar en avión.", "Aterrizan junto al mar.", "Último tramo: ¡en velero!", "Ya se ve la meta."],
    final: (yo) => `¡${yo} ganó la gran carrera de vehículos!`,
  },
  selva: {
    titulo: "El rey de la selva busca amigos",
    intro: (yo, amigo) => `El león está solito. ${yo} y ${amigo} recorren la selva para invitar a todos a una fiesta: cada acierto suma un invitado.`,
    pasos: ["La jirafa dice que sí desde lo alto.", "El mono salta de rama en rama para avisar.", "El elefante trae a su bebé.", "El tigre se acerca muy tranquilo.", "Los pájaros cantan la invitación.", "¡Ya son muchísimos!", "La fiesta está por empezar."],
    final: (yo) => `¡Gracias a ${yo}, el león hizo la fiesta más grande de la selva!`,
  },
  heroes: {
    titulo: "Equipo de rescate",
    intro: (yo, amigo) => `¡Alerta en la ciudad! ${yo} y ${amigo} forman el equipo de rescate. Cada acierto prepara una parte de la misión.`,
    pasos: ["Se ponen el casco.", "El camión de bomberos enciende las luces.", "El helicóptero despega.", "El robot ayudante revisa el mapa.", "¡Encontraron a un gatito en un árbol!", "La escalera sube despacio…", "¡Lo tienen!"],
    final: (yo) => `¡Rescate completado! ${yo} es parte del equipo de héroes de la ciudad.`,
  },
  deportes: {
    titulo: "La copa del campeonato",
    intro: (yo, amigo) => `Llegó el campeonato. ${yo} y ${amigo} juegan en el mismo equipo. Cada acierto es un punto para ganar la copa.`,
    pasos: ["¡Primer gol!", "Un tiro perfecto en básquet.", "Carrera en bicicleta: van primeros.", "La cometa vuela altísimo.", "El público aplaude.", "Falta muy poquito…", "¡Último punto!"],
    final: (yo) => `¡${yo} ganó la copa del campeonato!`,
  },
  casa: {
    titulo: "La búsqueda del tesoro en casa",
    intro: (yo, amigo) => `Hay un tesoro escondido en casa. ${yo} y ${amigo} lo buscan: cada acierto es una pista nueva.`,
    pasos: ["La primera pista está en tu cuarto.", "Otra pista detrás de un cojín.", "¡Una flecha dibujada!", "El tesoro está cerca…", "Se escucha algo brillante.", "¡Una caja con un lazo!", "Casi la abren…"],
    final: (yo) => `¡${yo} encontró el tesoro de la casa!`,
  },
};

/** El paso que toca según cuántos aciertos lleva (si hay más preguntas que pasos, se repite el último). */
export const pasoDe = (c: Cuento, aciertos: number) => (aciertos <= 0 ? null : c.pasos[Math.min(aciertos, c.pasos.length) - 1]);

/** La misión tal como aparece en el video del mundo (dos primeras frases, con su mascota guía). */
export const misionDelVideo = (m: MundoId) =>
  CUENTOS[m].intro("Tú", GUIA_VIDEO[m].nombre).split(/(?<=[.!?])\s+/).slice(0, 2).join(" ");
