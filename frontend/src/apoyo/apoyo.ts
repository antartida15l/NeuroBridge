/**
 * Fase D: el apoyo cambia según cómo le va (como en Lexia Core5).
 *   0 = estándar · 1 = práctica guiada (pistas cuando falla) · 2 = instrucción explícita (ejemplo resuelto antes)
 * Sube con errores seguidos o distracciones repetidas; baja con aciertos al primer intento.
 */
export type NivelApoyo = 0 | 1 | 2;

export class MotorApoyo {
  nivel: NivelApoyo = 0;
  maximo: NivelApoyo = 0;
  private fallosSeguidos = 0;
  private aciertosSeguidos = 0;
  private distracciones: number[] = [];

  /** Al terminar un ejercicio. Devuelve el nuevo nivel si cambió. */
  ejercicio(acertoPrimerIntento: boolean): NivelApoyo | null {
    if (acertoPrimerIntento) {
      this.aciertosSeguidos += 1;
      this.fallosSeguidos = 0;
      if (this.aciertosSeguidos >= 3 && this.nivel > 0) {
        this.aciertosSeguidos = 0;
        return this.poner((this.nivel - 1) as NivelApoyo);
      }
      return null;
    }
    this.fallosSeguidos += 1;
    this.aciertosSeguidos = 0;
    if (this.fallosSeguidos >= 4) return this.poner(2);
    if (this.fallosSeguidos >= 2) return this.poner(Math.max(this.nivel, 1) as NivelApoyo);
    return null;
  }

  /** Cuando el monitor detecta distracción: dos en 2 minutos → práctica guiada. */
  distraccion(t: number): NivelApoyo | null {
    this.distracciones = [...this.distracciones.filter((x) => t - x < 120), t];
    if (this.distracciones.length >= 2 && this.nivel === 0) return this.poner(1);
    return null;
  }

  private poner(n: NivelApoyo): NivelApoyo | null {
    if (n === this.nivel) return null;
    this.nivel = n;
    if (n > this.maximo) this.maximo = n;
    return n;
  }
}

export interface Ejemplo {
  titulo: string;
  pasos: string[];
  a?: number;
  b?: number;
  op?: "+" | "-";
}

const OP = /(\d+)\s*([+\-−])\s*(\d+)/;

/** Ejemplo resuelto PARECIDO (otros números), nunca el mismo ejercicio. */
export function ejemploParecido(habilidad: string, enunciado: string): Ejemplo {
  const m = OP.exec(enunciado);
  if (m && /suma|resta/.test(habilidad)) {
    const a0 = Number(m[1]), b0 = Number(m[3]);
    const resta = m[2] !== "+";
    let a = Math.max(2, Math.min(9, a0 + (a0 > 5 ? -1 : 1)));
    let b = Math.max(1, Math.min(resta ? a - 1 : 9, b0 === 1 ? 2 : b0 - 1));
    if (a === a0 && b === b0) a = a > 2 ? a - 1 : a + 1;
    if (resta && b >= a) b = a - 1;
    return resta
      ? { titulo: `Mira cómo se resuelve ${a} − ${b}`, op: "-", a, b, pasos: [`Pon ${a} puntitos.`, `Tacha ${b}.`, `Cuenta los que quedan: ${a - b}.`, `Entonces ${a} − ${b} = ${a - b}.`] }
      : { titulo: `Mira cómo se resuelve ${a} + ${b}`, op: "+", a, b, pasos: [`Pon ${a} puntitos.`, `Agrega ${b} más.`, `Cuenta todos: ${a + b}.`, `Entonces ${a} + ${b} = ${a + b}.`] };
  }
  if (/silaba/.test(habilidad)) {
    return { titulo: "Mira cómo se hace", pasos: ["Di la palabra despacio: «ma-ri-po-sa».", "Aplaude en cada golpe de voz: ma · ri · po · sa.", "Cuenta los aplausos: 4.", "Ahora hazlo con tu palabra."] };
  }
  return { titulo: "Mira cómo se hace", pasos: ["Lee la frase despacio, con tu dedo debajo de cada palabra.", "Busca la palabra más importante.", "Lee cada respuesta y quédate con la que dice lo mismo que la frase."] };
}
