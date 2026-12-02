import { useCallback, useEffect, useState } from "react";
import { api } from "../api/cliente";

export type Motivo = "atencion_baja" | "ausente" | "malestar" | "concentracion";
export type PerfilDeteccion = "estandar" | "tdah" | "tea";
/** Ajustes de CADA niño: cómo se interpreta su cámara y si se le lee todo en voz alta. */
export type EstiloAprendizaje = "visual" | "auditivo" | "lectoescritura" | "movimiento" | "mixto";
export type MundoPref = "oceano" | "granja" | "frutas" | "espacio" | "dinos" | "vehiculos" | "selva" | "heroes" | "deportes";
export const TODOS_LOS_MUNDOS: MundoPref[] = ["oceano", "granja", "frutas", "espacio", "dinos", "vehiculos", "selva", "heroes", "deportes"];
export interface AjusteNino {
  perfil: PerfilDeteccion;
  leer_en_voz: boolean;
  estilo: EstiloAprendizaje;
  estilo_auto: boolean;
  /** Mundos de fotos que puede elegir; mundo_fijo = siempre ese, sin elegir */
  mundos: MundoPref[];
  mundo_fijo: MundoPref | null;
  companero: boolean;
  animaciones: "normales" | "calmadas";
  adaptar_en_sesion: boolean;
}
export interface PreferenciasAvisos {
  sensibilidad: "tranquila" | "equilibrada" | "atenta";
  voz_distraccion: boolean;
  voz_ausente: boolean;
  juego_malestar: boolean;
  pausas_sugeridas: boolean;
  apoyo_automatico: boolean;
  usar_expresion: boolean;
  avisar_padre: Motivo[];
  ninos: Record<string, AjusteNino>;
}

export const PREF_INICIAL: PreferenciasAvisos = {
  sensibilidad: "equilibrada",
  voz_distraccion: true,
  voz_ausente: true,
  juego_malestar: true,
  pausas_sugeridas: true,
  apoyo_automatico: true,
  usar_expresion: true,
  avisar_padre: ["atencion_baja", "ausente", "malestar", "concentracion"],
  ninos: {},
};

export const AJUSTE_NINO_INICIAL: AjusteNino = {
  perfil: "estandar", leer_en_voz: false, estilo: "mixto", estilo_auto: false,
  mundos: TODOS_LOS_MUNDOS, mundo_fijo: null, companero: true, animaciones: "normales", adaptar_en_sesion: true,
};
export const ajusteNino = (p: PreferenciasAvisos, ninoId: string | undefined): AjusteNino => ({
  ...AJUSTE_NINO_INICIAL,
  ...((ninoId && p.ninos?.[ninoId]) || {}),
});

/** Con perfil TDAH el Monitor pide una lectura más antes de avisar (se mueve y mira alrededor sin dejar de trabajar). */
export function paramsPerfil(perfil: PerfilDeteccion, actual: Record<string, number>): Record<string, number> {
  if (perfil === "tdah") return { confirmaciones: (actual.confirmaciones ?? 2) + 1, ausente_confirmaciones: (actual.ausente_confirmaciones ?? 3) + 1 };
  return {};
}

/** Cuánto espera entre un aviso con voz y el siguiente, y cuántos como máximo por sesión. */
export const SENSIBILIDAD: Record<PreferenciasAvisos["sensibilidad"], { espera_s: number; max: number; titulo: string; texto: string }> = {
  tranquila: { espera_s: 90, max: 3, titulo: "Tranquila", texto: "Le habla poco: solo si se distrae mucho. Para niños a los que los avisos los ponen nerviosos." },
  equilibrada: { espera_s: 40, max: 6, titulo: "Equilibrada", texto: "Le recuerda con calma que vuelva a la pantalla, sin insistir. Recomendada para empezar." },
  atenta: { espera_s: 15, max: 12, titulo: "Atenta", texto: "Le avisa enseguida cada vez que se distrae. Útil si se desconecta muy rápido." },
};

/**
 * Ajustes del Monitor (ia/monitor.ts) según la sensibilidad. Se suman a los que manda el servidor.
 *  - confirmaciones: cuántas lecturas seguidas (cada 3 s) tiene que verse distraído antes de avisar.
 *  - ausente_confirmaciones: lo mismo para «se fue».
 *  - min_entre_intervenciones_s: tiempo mínimo entre una intervención y la siguiente.
 */
export const PARAMS_MONITOR: Record<PreferenciasAvisos["sensibilidad"], Record<string, number>> = {
  tranquila: { confirmaciones: 3, ausente_confirmaciones: 5, min_entre_intervenciones_s: 90 },
  equilibrada: {},
  atenta: { confirmaciones: 2, ausente_confirmaciones: 3, min_entre_intervenciones_s: 30 },
};

const CLAVE = "nb-pref-avisos";

function guardadas(): PreferenciasAvisos {
  try {
    return { ...PREF_INICIAL, ...(JSON.parse(localStorage.getItem(CLAVE) ?? "{}") as Partial<PreferenciasAvisos>) };
  } catch {
    return PREF_INICIAL;
  }
}

/** Carga las preferencias de la familia (del servidor; si no hay red, las últimas conocidas en este equipo). */
export async function cargarPreferencias(): Promise<PreferenciasAvisos> {
  try {
    const p = await api<PreferenciasAvisos>("/preferencias-avisos");
    try {
      localStorage.setItem(CLAVE, JSON.stringify(p));
    } catch {
      /* sin almacenamiento */
    }
    return { ...PREF_INICIAL, ...p };
  } catch {
    return guardadas();
  }
}

export function usePreferenciasAvisos() {
  const [pref, setPref] = useState<PreferenciasAvisos>(guardadas);
  const [listo, setListo] = useState(false);
  useEffect(() => {
    let vivo = true;
    void cargarPreferencias().then((p) => {
      if (vivo) {
        setPref(p);
        setListo(true);
      }
    });
    return () => {
      vivo = false;
    };
  }, []);
  const guardar = useCallback(async (p: PreferenciasAvisos) => {
    const r = await api<PreferenciasAvisos>("/preferencias-avisos", { metodo: "PUT", cuerpo: p, zona: true });
    setPref(r);
    try {
      localStorage.setItem(CLAVE, JSON.stringify(r));
    } catch {
      /* sin almacenamiento */
    }
    return r;
  }, []);
  return { pref, listo, guardar };
}
