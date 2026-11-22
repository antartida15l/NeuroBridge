import { EMOCIONES_MALESTAR } from "../ia/monitor";

/** Lecturas seguidas (3 s cada una) de buena atención para ganar un punto: 10 lecturas = 30 segundos. */
export const LECTURAS_PARA_PUNTO = 10;
const LECTURAS_BASE = 5;

/**
 * Premia la concentración sostenida con «puntos de concentración».
 * Son aparte de la nota: la atención medida con la cabeza es aproximada y nunca califica al niño.
 * El umbral es relativo a cómo se sienta ese niño (sus primeras lecturas), entre 0,5 y 0,85.
 */
export class Constancia {
  private base: number[] = [];
  private umbral: number | null = null;
  private racha = 0;
  puntos = 0;

  get calibrada(): boolean {
    return this.umbral !== null;
  }

  /** Devuelve true cuando esta lectura completa una racha y gana un punto. */
  procesar(atencion: number | null, emocion: string | null, rostro: boolean): boolean {
    if (!rostro || atencion === null) {
      this.racha = 0;
      return false;
    }
    if (this.umbral === null) {
      this.base.push(atencion);
      if (this.base.length >= LECTURAS_BASE) {
        const media = this.base.reduce((s, v) => s + v, 0) / this.base.length;
        this.umbral = Math.min(0.85, Math.max(0.5, media * 0.9));
      }
      return false;
    }
    const bien = atencion >= this.umbral && !(emocion !== null && EMOCIONES_MALESTAR.has(emocion));
    this.racha = bien ? this.racha + 1 : 0;
    if (this.racha >= LECTURAS_PARA_PUNTO) {
      this.racha = 0;
      this.puntos += 1;
      return true;
    }
    return false;
  }
}