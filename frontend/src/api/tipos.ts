import type { Intervencion } from "../ia/monitor";
import type { ParamsAtencion } from "../ia/monitor";

export interface Usuario {
  id: string;
  email: string;
  rol: string;
  /** false en cuentas creadas con Google que aún no definieron una contraseña */
  tiene_password: boolean;
  tiene_pin?: boolean;
}

/** Lo que ve la aplicación del niño. La condición declarada NUNCA viaja aquí. */
export interface Nino {
  id: string;
  nombre: string;
  edad: number;
  dominio: Record<string, unknown>;
  creado_en: string;
}

export interface AjustesSesion {
  sesion_min?: number;
  pausa_cada_min?: number;
  pausa_seg?: number;
  ejercicios_objetivo?: number;
  habilidad: string;
  camara: boolean;
  /** Estilo de aprendizaje que eligió la familia para este niño */
  estilo?: "visual" | "auditivo" | "lectoescritura" | "movimiento" | "mixto";
  atencion?: Partial<ParamsAtencion>;
}

export interface Sesion {
  id: string;
  nino_id: string;
  inicio: string;
  fin: string | null;
  ajustes: AjustesSesion;
  kpi: Record<string, unknown>;
  nota: number | null;
}

export interface Ejercicio {
  id: string;
  nivel: number;
  tipo: string;
  enunciado: string;
  opciones: string[];
  /** Imagen o video local (carpeta /medios) que acompaña la pregunta */
  medio?: { tipo: "imagen" | "video"; src: string; alt: string } | null;
}

export interface Consentimiento {
  tipo:
    | "terminos"
    | "camara"
    | "investigacion"
    | "asistente_ia"
    | "especialista";
  version_vigente: string;
  aceptado: boolean;
  version_aceptada: string | null;
  fecha: string | null;
  requiere_reaceptacion: boolean;
}

export interface Observacion {
  nivel: "info" | "atencion";
  texto: string;
}

export interface RespuestaEnvio {
  ejercicio_id: string;
  elecciones: number[];
  ms: number;
}

export interface LecturaEnvio {
  t: number;
  rostro: boolean;
  atencion: number | null;
  emocion: string | null;
}

export interface PausaEnvio {
  inicio_s: number;
  duracion_s: number;
  motivo: "programada" | "solicitada" | "sugerida";
}

export interface CierreEnvio {
  respuestas: RespuestaEnvio[];
  detalle: { pausas: PausaEnvio[]; lecturas: LecturaEnvio[]; intervenciones: Intervencion[] };
  puntos_concentracion?: number;
  aprendizaje?: { estilo: "visual" | "auditivo" | "lectoescritura" | "movimiento" | "mixto"; adaptaciones: ("visual" | "voz" | "pausa" | "pista" | "escena_simple" | "baja_nivel" | "sube_nivel")[]; toques_conteo: number; escenas: number; mundo?: string; premios?: { carta: string; rareza: "normal" | "dorada" | "brillante" }[] };
}

export interface CierreResultado {
  nota: number | null;
  kpi: { respondidas?: number; correctas?: number } & Record<string, unknown>;
}

// ---------- Reportes y especialistas ----------
export interface Reporte {
  periodo_dias: number;
  generado_en: string;
  alcance: "resumen" | "completo";
  nino: { nombre: string; edad: number };
  resumen: {
    sesiones: number;
    minutos: number;
    nota_media: number | null;
    aciertos_pct: number | null;
    tendencia: "mejora" | "estable" | "baja" | "insuficiente";
  };
  habilidades: { habilidad: string; sesiones: number; nota_media: number | null; nivel: number; dominio: number }[];
  sesiones: { id: string; inicio: string; habilidad: string; nota: number | null; respondidas: number; correctas: number }[];
  atencion: {
    sesiones_con_camara: number;
    atencion_media: number | null;
    pct_malestar: number;
    avisos: number;
    pausas_sugeridas: number;
  } | null;
  recomendaciones: { nivel: "info" | "sugerencia"; texto: string }[] | null;
}

export interface Acceso {
  id: string;
  nino_id: string;
  especialista_email: string;
  alcance: "resumen" | "completo";
  creado_en: string;
  expira_en: string;
  revocado_en: string | null;
  estado: "vigente" | "expirado" | "revocado";
  monitoreo_vivo?: boolean;
}

export interface EventoAuditoria {
  id: number;
  accion: "otorgado" | "revocado" | "consultado" | "monitoreo_activado" | "monitoreo_desactivado" | "vivo_visto" | "ayuda_enviada";
  alcance: "resumen" | "completo" | null;
  especialista_email: string;
  fecha: string;
}

export interface NinoCompartido {
  nino_id: string;
  nombre: string;
  edad: number;
  alcance: "resumen" | "completo";
  expira_en: string;
  monitoreo_vivo?: boolean;
}
