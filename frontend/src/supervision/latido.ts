import { api } from "../api/cliente";
import type { LecturaEnvio } from "../api/tipos";
import type { AccionPadres } from "./decisiones";

export type MotivoAlerta = "atencion_baja" | "ausente" | "malestar" | "concentracion";
export interface AlertaEnvio {
  t: number;
  motivo: MotivoAlerta;
  accion: AccionPadres;
}
export interface Latido {
  lecturas: LecturaEnvio[];
  alertas: AlertaEnvio[];
  progreso?: { hechos: number; total: number };
  puntos: number;
}
type Enviar = (sesionId: string, cuerpo: Latido) => Promise<unknown>;

const MAX_LECTURAS = 20;
const MAX_ALERTAS = 5;
const SEPARACION_PREMIOS_S = 120;

const porDefecto: Enviar = (id, cuerpo) => api(`/sesiones/${id}/latido`, { cuerpo });

/**
 * Avisa a la zona de padres, cada pocos segundos, cómo va la sesión: solo etiquetas y números
 * (nunca imágenes). Si no hay red o el permiso se retiró, falla en silencio: el niño no debe notarlo.
 */
export class EmisorLatidos {
  private lecturas: LecturaEnvio[] = [];
  private alertas: AlertaEnvio[] = [];
  private progreso: Latido["progreso"];
  private puntos = 0;
  private temporizador: number | undefined;
  private enviando = false;
  private ultimoPremioS = -Infinity;

  constructor(
    private sesionId: string,
    private intervaloMs = 6000,
    private enviar: Enviar = porDefecto,
  ) {}

  arrancar(): void {
    this.detener();
    this.temporizador = window.setInterval(() => void this.vaciar(), this.intervaloMs);
  }

  lectura(l: LecturaEnvio): void {
    this.lecturas.push(l);
    if (this.lecturas.length > MAX_LECTURAS) this.lecturas.shift();
  }

  alerta(a: AlertaEnvio): void {
    if (this.alertas.length < MAX_ALERTAS) this.alertas.push(a);
  }

  /** Un aviso de concentración como máximo cada 2 minutos, para no llenar la bandeja de los padres. */
  alertaPremio(t: number): void {
    if (t - this.ultimoPremioS < SEPARACION_PREMIOS_S) return;
    this.ultimoPremioS = t;
    this.alerta({ t, motivo: "concentracion", accion: "premio" });
  }

  setProgreso(hechos: number, total: number): void {
    this.progreso = { hechos, total };
  }

  setPuntos(n: number): void {
    this.puntos = n;
  }

  /** Envía lo acumulado. Siempre manda un pulso (aunque no haya lecturas) para que se vea que sigue jugando. */
  async vaciar(): Promise<void> {
    if (this.enviando) return;
    this.enviando = true;
    const cuerpo: Latido = { lecturas: this.lecturas, alertas: this.alertas, puntos: this.puntos };
    if (this.progreso) cuerpo.progreso = this.progreso;
    this.lecturas = [];
    this.alertas = [];
    try {
      await this.enviar(this.sesionId, cuerpo);
    } catch {
      // Lo que no se pudo enviar se descarta salvo las alertas, que sí valen la pena reintentar.
      this.alertas = cuerpo.alertas.slice(0, MAX_ALERTAS);
    } finally {
      this.enviando = false;
    }
  }

  detener(): void {
    if (this.temporizador !== undefined) window.clearInterval(this.temporizador);
    this.temporizador = undefined;
  }
}