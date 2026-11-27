export interface Adivinanza {
  pista: string;
  opciones: string[];
  correcta: number;
}

/** Adivinanzas sencillas para descansar un rato. Cada una tiene una sola respuesta correcta. */
export const ADIVINANZAS: Adivinanza[] = [
  { pista: "Tiene cuatro patas, ladra y mueve la cola. ¿Qué es?", opciones: ["Un perro", "Un gato", "Un pez"], correcta: 0 },
  { pista: "Vive en el agua y nada con sus aletas. ¿Qué es?", opciones: ["Un pájaro", "Un pez", "Un perro"], correcta: 1 },
  { pista: "Es amarilla, larga y los monos la comen. ¿Qué es?", opciones: ["Una manzana", "Unas uvas", "Un plátano"], correcta: 2 },
  { pista: "Brilla en el cielo de noche y cambia de forma. ¿Qué es?", opciones: ["La luna", "El sol", "Una nube"], correcta: 0 },
  { pista: "Tiene alas y canta en los árboles. ¿Qué es?", opciones: ["Una vaca", "Un pájaro", "Una tortuga"], correcta: 1 },
  { pista: "Es redonda, rueda y la pateamos para jugar. ¿Qué es?", opciones: ["Una manzana", "Un carro", "Una pelota"], correcta: 2 },
];

/** Elige `n` adivinanzas distintas. `azar` se inyecta para poder probarlo. */
export function elegirAdivinanzas(n = 3, azar: () => number = Math.random): Adivinanza[] {
  const copia = [...ADIVINANZAS];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia.slice(0, n);
}

export const BURBUJAS = 8;