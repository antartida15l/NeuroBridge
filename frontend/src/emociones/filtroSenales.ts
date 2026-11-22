/**
 * Capa que mejora la detección SIN cambiar el modelo de la cámara (corre en el navegador, no envía nada).
 * El Monitor (ia/monitor.ts) ya calibra y suaviza la atención para decidir avisos: por eso él recibe la
 * lectura ORIGINAL y este filtro solo prepara lo que se GUARDA y se MUESTRA, y agrega lo que el Monitor no ve
 * (luz, frustración combinada, poca señal, expresión desactivada).
 * Pensada para niños con TDAH, autismo u otras condiciones:
 *
 * 1. Calibración personal: los primeros segundos aprende cómo se sienta ESTE niño (hay niños que miran
 *    de lado o con la cabeza inclinada y aun así están atentos). Su «normal» pasa a ser el 100 %.
 * 2. Suavizado: una lectura suelta no cambia nada; se mira la tendencia (evita avisos por un parpadeo).
 * 3. Rostro con tolerancia: perder la cara en UNA lectura no cuenta como «se fue».
 * 4. Expresión estable: solo se acepta una expresión si se repite (2 de las últimas 3 lecturas).
 * 5. La expresión se puede desactivar para decidir avisos (en autismo la cara no siempre refleja la emoción).
 * 6. Señal combinada emoción + aprendizaje: expresión negativa sostenida Y errores recientes = posible
 *    frustración. Una cara seria sola no es frustración; equivocarse solo, tampoco.
 * 7. Calidad de la señal: si casi nunca se ve la cara (luz, distancia), lo avisa en vez de inventar.
 * 8. Confianza: una expresión solo cuenta si el modelo está seguro (probabilidad ≥ 45 %). Si duda,
 *    se registra «sin dato» y no decide avisos (useVision ya manda las probabilidades).
 * 9. Cansancio por tendencia: pasados 6 minutos, si la atención de los últimos 2 minutos cae por debajo
 *    del 75 % de la del comienzo, se ofrece un descanso.
 * 10. Mirada de los ojos (no solo la cabeza): si la cabeza mira la pantalla pero los ojos se van a un lado,
 *     la atención baja. Cuánto pesa depende del PERFIL del niño (ver PESO_MIRADA).
 * 11. Cansancio por la cara: párpados pesados en varias lecturas seguidas o 2 bostezos en 3 minutos.
 *
 * Perfiles (los elige la familia por cada niño en Zona de padres → Avisos):
 *   - estandar: la mirada pesa la mitad.
 *   - tdah: se mueve y mira alrededor sin dejar de trabajar: la mirada pesa poco y el Monitor pide una
 *     confirmación más antes de avisar.
 *   - tea: el contacto visual y la expresión suelen ser distintos sin que signifique distracción ni malestar:
 *     la mirada NO cuenta y la expresión NO decide avisos (se sigue registrando).
 */
export interface LecturaSimple { rostro: boolean; atencion: number | null; emocion: string | null; luz?: number; probs?: number[]; ojos?: number; bostezo?: number; mirada?: number }
export type PerfilDeteccion = "estandar" | "tdah" | "tea";
/** Cuánto baja la atención cuando los ojos se desvían (0 = nada). */
export const PESO_MIRADA: Record<PerfilDeteccion, number> = { estandar: 0.5, tdah: 0.3, tea: 0 };

/** Atención final = la de la cabeza, ajustada por la mirada de los ojos y los párpados. */
export function combinarAtencion(atencion: number | null, l: Pick<LecturaSimple, "mirada" | "ojos">, perfil: PerfilDeteccion): number | null {
  if (atencion === null) return null;
  let f = 1;
  if (l.mirada !== undefined) f -= PESO_MIRADA[perfil] * Math.min(1, Math.max(0, (l.mirada - 0.3) / 0.5));
  if (l.ojos !== undefined && l.ojos > 0.7) f *= 0.5; // ojos cerrados: no está mirando
  return Math.round(Math.max(0, atencion * f) * 1000) / 1000;
}
/** Por debajo de esta probabilidad, la expresión se considera dudosa. */
export const UMBRAL_CONFIANZA = 0.45;
/** Por debajo de esta luz la cámara no puede ver bien la cara (habitación oscura o contraluz). */
export const LUZ_MINIMA = 0.12;
export type EventoFiltro = "frustracion" | "senal_baja" | "cansancio";
export type MotivoCansancio = "tendencia" | "ojos" | "bostezos";

const NEGATIVAS = /trist|enoj|enfad|ira|disgust|asco|mied|frustr|sad|ang|fear/i;
const ALFA = 0.45;

export class FiltroSenales {
  usarExpresion: boolean;
  private calibrarS: number;
  private ema: number | null = null;
  private sinRostro = 0;
  private muestrasBase: number[] = [];
  private base: number | null = null;
  private emos: (string | null)[] = [];
  private emoEstable: string | null = null;
  private vistos: boolean[] = [];
  private ultimaSenalBaja = -9999;
  private ultimaFrustracion = -9999;
  private errores: number[] = [];
  private atenciones: { t: number; a: number }[] = [];
  private cansancioAvisado = false;
  private ultimoCansancio = -9999;
  private parpados: boolean[] = [];
  private bostezos: number[] = [];
  private bocaAbierta = false;
  perfil: PerfilDeteccion = "estandar";
  /** Por qué se detectó cansancio (para el mensaje al adulto). */
  motivoCansancio: MotivoCansancio = "tendencia";

  constructor(o: { usarExpresion?: boolean; calibrarS?: number } = {}) {
    this.usarExpresion = o.usarExpresion ?? true;
    this.calibrarS = o.calibrarS ?? 20;
  }

  /** Cada respuesta del niño (para la señal combinada). */
  respuesta(acerto: boolean, t: number) {
    if (!acerto) this.errores.push(t);
    this.errores = this.errores.filter((x) => t - x <= 90);
  }

  get calibrado() {
    return this.base !== null;
  }

  private oscuras = 0;
  /** Por qué hay poca señal (para el mensaje al adulto). */
  motivoSenal: "luz" | "cara" = "cara";

  /** ¿Está tan oscuro que la lectura no sirve para decidir (no es «se fue», es «no se ve»)? */
  oscuro(l: LecturaSimple): boolean {
    return l.luz !== undefined && l.luz < LUZ_MINIMA;
  }

  procesar(entrada: LecturaSimple, t: number): { registro: LecturaSimple; emocionMonitor: string | null; eventos: EventoFiltro[]; calidad: number; confianza: number | null } {
    const eventos: EventoFiltro[] = [];
    // 8) confianza: si el modelo duda, la expresión no cuenta
    const confianza = entrada.probs && entrada.probs.length ? Math.max(...entrada.probs) : null;
    // 10) la atención combina cabeza + ojos según el perfil del niño
    const conMirada = { ...entrada, atencion: combinarAtencion(entrada.atencion, entrada, this.perfil) };
    const l: LecturaSimple = confianza !== null && confianza < UMBRAL_CONFIANZA ? { ...conMirada, emocion: null } : conMirada;

    // 11) cansancio por la cara: párpados pesados (4 de las últimas 6 lecturas) o 2 bostezos en 3 minutos
    if (entrada.rostro && entrada.ojos !== undefined) {
      this.parpados = [...this.parpados.slice(-5), entrada.ojos > 0.45];
    }
    if (entrada.rostro && entrada.bostezo !== undefined) {
      const abierta = entrada.bostezo > 0.55;
      if (abierta && !this.bocaAbierta) this.bostezos.push(t); // cuenta cada bostezo una sola vez
      this.bocaAbierta = abierta;
      this.bostezos = this.bostezos.filter((x) => t - x <= 180);
    }
    if (t - this.ultimoCansancio > 300) {
      const motivo: MotivoCansancio | null =
        this.parpados.length >= 6 && this.parpados.filter(Boolean).length >= 4 ? "ojos" : this.bostezos.length >= 2 ? "bostezos" : null;
      if (motivo) {
        this.ultimoCansancio = t;
        this.motivoCansancio = motivo;
        this.parpados = [];
        this.bostezos = [];
        eventos.push("cansancio");
      }
    }

    // 9) cansancio por tendencia de la atención (con la lectura original, sin normalizar)
    if (l.rostro && l.atencion !== null) {
      this.atenciones.push({ t, a: l.atencion });
      if (this.atenciones.length > 400) this.atenciones.shift();
    }
    if (!this.cansancioAvisado && t >= 360 && t - this.ultimoCansancio > 300) {
      const media = (xs: number[]) => xs.reduce((s, v) => s + v, 0) / xs.length;
      const inicio = this.atenciones.filter((x) => x.t >= 15 && x.t <= 135).map((x) => x.a);
      const final = this.atenciones.filter((x) => x.t >= t - 120).map((x) => x.a);
      if (inicio.length >= 8 && final.length >= 8 && media(final) < media(inicio) * 0.75) {
        this.cansancioAvisado = true;
        this.ultimoCansancio = t;
        this.motivoCansancio = "tendencia";
        eventos.push("cansancio");
      }
    }
    this.oscuras = this.oscuro(l) ? this.oscuras + 1 : 0;
    if (this.oscuras >= 3 && t - this.ultimaSenalBaja > 120) {
      this.ultimaSenalBaja = t;
      this.motivoSenal = "luz";
      eventos.push("senal_baja");
    }
    // 3) tolerancia al perder la cara una vez
    if (!l.rostro) this.sinRostro += 1;
    else this.sinRostro = 0;
    const rostro = l.rostro || this.sinRostro < 2;

    // 7) calidad: cuántas de las últimas 12 lecturas vieron la cara
    this.vistos = [...this.vistos.slice(-11), l.rostro];
    const calidad = this.vistos.filter(Boolean).length / this.vistos.length;
    if (this.vistos.length >= 10 && calidad < 0.4 && t - this.ultimaSenalBaja > 120) {
      this.ultimaSenalBaja = t;
      this.motivoSenal = "cara";
      eventos.push("senal_baja");
    }

    // 1) calibración personal + 2) suavizado
    let atencion: number | null = null;
    if (l.rostro && l.atencion !== null) {
      if (this.base === null) {
        this.muestrasBase.push(l.atencion);
        if (t >= this.calibrarS && this.muestrasBase.length >= 5) {
          const o = [...this.muestrasBase].sort((a, b) => a - b);
          this.base = Math.min(1, Math.max(0.55, o[Math.floor(o.length / 2)]));
        }
      }
      const normal = this.base && this.base < 0.95 ? Math.min(1, l.atencion / this.base) : l.atencion;
      this.ema = this.ema === null ? normal : ALFA * normal + (1 - ALFA) * this.ema;
      atencion = Math.round(this.ema * 1000) / 1000;
    } else if (rostro && this.ema !== null) {
      atencion = this.ema; // perdió la cara solo un instante: se mantiene el último valor
    }

    // 4) expresión estable
    this.emos = [...this.emos.slice(-2), l.rostro ? l.emocion : null];
    const cuenta = new Map<string, number>();
    for (const e of this.emos) if (e) cuenta.set(e, (cuenta.get(e) ?? 0) + 1);
    for (const [e, n] of cuenta) if (n >= 2) this.emoEstable = e;
    if (!rostro) this.emoEstable = null;

    // 6) señal combinada: expresión negativa estable + 2 errores en el último minuto y medio
    if (this.usarExpresion && this.perfil !== "tea" && this.emoEstable && NEGATIVAS.test(this.emoEstable) && this.errores.length >= 2 && t - this.ultimaFrustracion > 120) {
      this.ultimaFrustracion = t;
      eventos.push("frustracion");
    }

    return {
      registro: { rostro, atencion, emocion: rostro ? this.emoEstable : null },
      // 5) El Monitor recibe la expresión ORIGINAL (ya viene suavizada por la cámara), salvo que la familia la apague
      emocionMonitor: this.usarExpresion && this.perfil !== "tea" && l.rostro ? l.emocion : null,
      eventos,
      calidad,
      confianza,
    };
  }
}
