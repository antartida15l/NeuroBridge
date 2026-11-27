import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ApiError, api, hayZona } from "../api/cliente";
import type { CierreEnvio, CierreResultado, Ejercicio, PausaEnvio, RespuestaEnvio, LecturaEnvio, Sesion } from "../api/tipos";
import PanelAccesibilidad from "../accesibilidad/PanelAccesibilidad";
import { useDialogo } from "../accesibilidad/useDialogo";
import { leerAjustes, useAjustesAudio } from "../audio/ajustes";
import { sonido } from "../audio/efectos";
import { avisar, callarVoz, decir, hayVoz } from "../audio/voz";
import { Monitor, type Intervencion } from "../ia/monitor";
import { camaraOmitida } from "../ia/camara";
import { useVision, type LecturaVision } from "../ia/useVision";
import { Icono } from "../marca/Iconos";
import Cielo from "../ninos/Cielo";
import { Constancia } from "../supervision/constancia";
import { decidir } from "../supervision/decisiones";
import { EmisorLatidos } from "../supervision/latido";
import MiniJuego from "../supervision/MiniJuego";
import { useTransmision } from "../supervision/webrtc";
import { ajusteNino, cargarPreferencias, PARAMS_MONITOR, paramsPerfil, PREF_INICIAL, SENSIBILIDAD } from "../avisos/preferencias";
import { combinarAtencion } from "../emociones/filtroSenales";
import { ejemploParecido, MotorApoyo, type Ejemplo, type NivelApoyo } from "../apoyo/apoyo";
import EjemploResuelto from "../apoyo/EjemploResuelto";
import { construirResumen, type EventoSesion, type RegistroEjercicio } from "../emociones/resumen";
import { FiltroSenales } from "../emociones/filtroSenales";
import { BotonPadres, PanelSupervision, PedirPin } from "../supervision/SupervisionPadres";
import Cargando from "../marca/Cargando";

type Fase = "iniciando" | "jugando" | "pausa" | "cerrando" | "fin" | "error";
type Retro = { tipo: "ok" | "reintento" | "siguiente"; texto: string } | null;

const MAX_INTENTOS = 3;
const LETRAS = ["A", "B", "C", "D", "E", "F"];
const esperar = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
const mensajeDe = (e: unknown) => (e instanceof ApiError || e instanceof Error ? e.message : "Algo salió mal");

export default function PantallaSesion() {
  const { ninoId } = useParams();
  const [params] = useSearchParams();
  const habilidad = params.get("h") ?? "";
  const navegar = useNavigate();

  const [fase, setFaseEstado] = useState<Fase>("iniciando");
  const [error, setError] = useState<string | null>(null);
  const [errorEnvio, setErrorEnvio] = useState(false);
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [ejercicios, setEjercicios] = useState<Ejercicio[]>([]);
  const [indice, setIndice] = useState(0);
  const [intentos, setIntentos] = useState<number[]>([]);
  const [acertada, setAcertada] = useState<number | null>(null);
  const [retro, setRetro] = useState<Retro>(null);
  const [verificando, setVerificando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [pausa, setPausa] = useState<{ motivo: PausaEnvio["motivo"]; restante: number; juego?: boolean } | null>(null);
  // «Terminar» pide confirmación con una ventana propia (no window.confirm: congela la página y en tableta se ve diminuta)
  const [confirmaFin, setConfirmaFin] = useState(false);
  const modalFin = useDialogo<HTMLDivElement>(confirmaFin, () => setConfirmaFin(false));
  const [resultado, setResultado] = useState<CierreResultado | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [supervisando, setSupervisando] = useState(false);
  const [pidiendoPin, setPidiendoPin] = useState(false);
  const [ultima, setUltima] = useState<LecturaVision | null>(null);
  const [bitacora, setBitacora] = useState<string[]>([]);
  const [ofertaJuego, setOfertaJuego] = useState(false);
  const [premio, setPremio] = useState<string | null>(null);
  const [puntos, setPuntos] = useState(0);
  const [audio, cambiarAudio] = useAjustesAudio();
  const [hablando, setHablando] = useState(false);
  const [ayuda, setAyuda] = useState<"leer" | "descanso" | null>(null);
  const [deFamilia, setDeFamilia] = useState<string | null>(null);
  // «Aún no lee»: la familia pidió que se le lea todo en voz alta a este niño
  const [leerNino, setLeerNino] = useState(false);
  // Fase D: apoyo que se adapta (pistas graduadas y ejemplo resuelto)
  const [nivelApoyo, setNivelApoyo] = useState<NivelApoyo>(0);
  const [pista, setPista] = useState<{ nivel: number; texto: string } | null>(null);
  const [descartadas, setDescartadas] = useState<number[]>([]);
  const [ejemplo, setEjemplo] = useState<Ejemplo | null>(null);
  const [pidiendoPista, setPidiendoPista] = useState(false);
  // Teclado y lector de pantalla: el foco no se pierde al cambiar de ejercicio ni al entrar en pausa
  const enunciadoRef = useRef<HTMLHeadingElement>(null);
  const opcionesRef = useRef<HTMLDivElement>(null);
  const continuarRef = useRef<HTMLButtonElement>(null);
  const capaPausa = useDialogo<HTMLDivElement>(fase === "pausa");

  // Estado mutable que no debe provocar renders ni quedar obsoleto dentro de temporizadores
  const S = useRef({
    fase: "iniciando" as Fase,
    iniciado: false,
    cerrando: false,
    indice: 0,
    inicioMs: 0,
    activoS: 0,
    ultimaPausaProgS: 0,
    reloj: { acum: 0, desde: null as number | null },
    monitor: null as Monitor | null,
    pausaActual: null as { motivo: PausaEnvio["motivo"]; inicioS: number; desde: number } | null,
    respuestas: [] as RespuestaEnvio[],
    lecturas: [] as LecturaEnvio[],
    intervenciones: [] as Intervencion[],
    pausas: [] as PausaEnvio[],
    constancia: new Constancia(),
    puntos: 0,
    nAvisos: 0,
    emisor: null as EmisorLatidos | null,
    // Fase B: lo que decidió la familia sobre los avisos
    prefs: PREF_INICIAL,
    ultimaVozT: -9999,
    avisosVoz: 0,
    // Fase C y D: registro por ejercicio, eventos y nivel de apoyo
    apoyo: new MotorApoyo(),
    ejs: [] as RegistroEjercicio[],
    ejActual: { n: 0, inicio_s: 0, pistas: 0 },
    eventosExtra: [] as EventoSesion[],
    // Detección mejorada: calibración personal, suavizado y señal combinada emoción + errores
    filtro: new FiltroSenales(),
  }).current;

  const cambiarFase = (f: Fase) => {
    S.fase = f;
    setFaseEstado(f);
  };
  const segundos = () => Math.floor((performance.now() - S.inicioMs) / 1000);
  const arrancarReloj = () => {
    S.reloj.desde = performance.now();
  };
  const detenerReloj = () => {
    if (S.reloj.desde !== null) S.reloj.acum += performance.now() - S.reloj.desde;
    S.reloj.desde = null;
  };
  const leerYReiniciarReloj = () => {
    detenerReloj();
    const ms = Math.min(600_000, Math.round(S.reloj.acum));
    S.reloj.acum = 0;
    return ms;
  };

  // ---------- Voz ----------
  const hablar = async (textos: string | string[], forzar = false) => {
    setHablando(true);
    try {
      await decir(textos, forzar);
    } finally {
      setHablando(false);
    }
  };
  const textosDe = (e: Ejercicio | undefined) => (e ? [e.enunciado, ...e.opciones.map((o, i) => `${LETRAS[i]}: ${o}.`)] : []);

  // ---------- Pausas ----------
  function registrarPausaAbierta() {
    const p = S.pausaActual;
    if (!p) return;
    if (S.pausas.length < 50) {
      S.pausas.push({ inicio_s: p.inicioS, duracion_s: Math.round((performance.now() - p.desde) / 1000), motivo: p.motivo });
    }
    S.pausaActual = null;
  }
  function empezarPausa(motivo: PausaEnvio["motivo"], juego = false) {
    if (S.fase !== "jugando") return;
    detenerReloj();
    callarVoz();
    S.pausaActual = { motivo, inicioS: segundos(), desde: performance.now() };
    setPausa({ motivo, restante: sesion?.ajustes.pausa_seg ?? 30, juego });
    setAviso(null);
    setOfertaJuego(false);
    cambiarFase("pausa");
    if (!juego) {
      sonido("pausa");
      void hablar(["Hagamos una pausa.", "Respira despacio, con el círculo."]);
    }
  }
  function reanudar() {
    registrarPausaAbierta();
    setPausa(null);
    arrancarReloj();
    cambiarFase("jugando");
  }

  // ---------- Cierre ----------
  async function enviar() {
    if (!sesion) return;
    S.emisor?.detener();
    await S.emisor?.vaciar(); // último aviso a la zona de padres antes de cerrar
    const cuerpo: CierreEnvio = {
      respuestas: S.respuestas,
      detalle: {
        pausas: S.pausas.slice(0, 50),
        lecturas: S.lecturas.slice(0, 1500),
        intervenciones: S.intervenciones.slice(0, 100),
      },
      puntos_concentracion: S.puntos,
    };
    try {
      setResultado(await api<CierreResultado>(`/sesiones/${sesion.id}/cerrar`, { cuerpo }));
      cambiarFase("fin");
      // Fase C: resumen de emociones y atención por ejercicio (solo números; sin cámara no lleva datos de la cámara)
      if (S.ejs.length > 0 || S.lecturas.length > 0) {
        const resumen = construirResumen({
          habilidad: habilidad ?? "",
          duracion_s: segundos(),
          intervalo_s: Number(sesion.ajustes.atencion?.intervalo_s ?? 3),
          lecturas: S.lecturas,
          intervenciones: S.intervenciones as unknown as { t: number; motivo: string }[],
          pausas: S.pausas,
          ejercicios: S.ejs,
          eventos: S.eventosExtra,
          apoyo_max: S.apoyo.maximo,
        });
        void api(`/emociones/sesiones/${sesion.id}`, { cuerpo: resumen }).catch(() => undefined);
      }
    } catch (e) {
      setError(mensajeDe(e));
      setErrorEnvio(true);
      cambiarFase("error");
    }
  }
  async function terminar() {
    if (S.cerrando || !sesion) return;
    S.cerrando = true;
    detenerReloj();
    registrarPausaAbierta();
    callarVoz();
    setPausa(null);
    setAviso(null);
    cambiarFase("cerrando");
    await enviar();
  }

  // Los temporizadores llaman siempre a la versión más reciente de estas funciones
  const acciones = useRef({ terminar, empezarPausa, enviar });
  acciones.current = { terminar, empezarPausa, enviar };

  // ---------- Inicio ----------
  useEffect(() => {
    if (S.iniciado || !ninoId || !habilidad) return;
    S.iniciado = true;
    (async () => {
      try {
        const s = await api<Sesion>("/sesiones", { cuerpo: { nino_id: ninoId, habilidad } });
        const cantidad = Math.min(20, Math.max(1, s.ajustes.ejercicios_objetivo ?? 10));
        const lote = await api<Ejercicio[]>(`/sesiones/${s.id}/ejercicios?cantidad=${cantidad}`);
        if (lote.length === 0) throw new Error("Todavía no hay ejercicios para esta actividad.");
        // Solo en desarrollo: las pruebas pueden acelerar los tiempos del monitor
        const ajustesPrueba = import.meta.env.DEV ? ((window as unknown as { __nbParamsMonitor?: object }).__nbParamsMonitor ?? {}) : {};
        const paramsBase = { ...(s.ajustes.atencion ?? {}), ...ajustesPrueba };
        S.monitor = new Monitor(paramsBase);
        S.inicioMs = performance.now();
        S.ejActual = { n: 0, inicio_s: 0, pistas: 0 };
        void cargarPreferencias().then((p) => {
          S.prefs = p;
          S.filtro.usarExpresion = p.usar_expresion !== false;
          // Ajustes de ESTE niño: perfil de detección (estándar, TDAH, TEA) y lectura en voz alta
          const an = ajusteNino(p, ninoId);
          S.filtro.perfil = an.perfil;
          setLeerNino(an.leer_en_voz);
          // La sensibilidad y el perfil ajustan el Monitor (si aún no terminó de calibrar, se rehace)
          const conSensibilidad = { ...paramsBase, ...PARAMS_MONITOR[p.sensibilidad] } as Record<string, number>;
          if (S.monitor && !S.monitor.calibrado) S.monitor = new Monitor({ ...conSensibilidad, ...paramsPerfil(an.perfil, conSensibilidad), ...ajustesPrueba });
        });
        // Siempre avisa que sigue jugando y su avance; las lecturas de cámara solo existen si hay permiso
        S.emisor = new EmisorLatidos(s.id);
        S.emisor.setProgreso(0, lote.length);
        S.emisor.arrancar();
        setSesion(s);
        setEjercicios(lote);
        arrancarReloj();
        cambiarFase("jugando");
      } catch (e) {
        setError(mensajeDe(e));
        cambiarFase("error");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ninoId, habilidad]);

  useEffect(
    () => () => {
      S.emisor?.detener();
      callarVoz();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Reloj de la sesión: solo cuenta el tiempo activo (sin pausas). Aplica los ajustes congelados.
  useEffect(() => {
    if (fase !== "jugando" || !sesion) return;
    const aj = sesion.ajustes;
    const id = window.setInterval(() => {
      S.activoS += 1;
      if (aj.sesion_min && S.activoS >= aj.sesion_min * 60) {
        void acciones.current.terminar();
        return;
      }
      const cada = (aj.pausa_cada_min ?? 0) * 60;
      if (cada > 0 && S.activoS - S.ultimaPausaProgS >= cada) {
        S.ultimaPausaProgS = S.activoS;
        acciones.current.empezarPausa("programada");
      }
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase, sesion]);

  useEffect(() => {
    if (fase !== "pausa") return;
    const id = window.setInterval(() => setPausa((p) => (p ? { ...p, restante: Math.max(0, p.restante - 1) } : p)), 1000);
    return () => window.clearInterval(id);
  }, [fase]);

  // ---------- Cámara (solo si la sesión nació con consentimiento) ----------
  const anotar = (texto: string) =>
    setBitacora((b) => [
      ...b.slice(-9),
      `${new Date().toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit", second: "2-digit" })} · ${texto}`,
    ]);

  const onLectura = useCallback((crudo: LecturaVision) => {
    if (S.fase !== "jugando" || !S.monitor) return;
    const t = segundos();
    // La lectura de la cámara pasa primero por el filtro (calibración, suavizado, expresión estable)
    const simple = { rostro: crudo.rostro, atencion: crudo.atencion, emocion: (crudo.emocion as string | null) ?? null, luz: (crudo as { luz?: number }).luz, probs: crudo.extra?.probs, ojos: crudo.ojos, bostezo: crudo.bostezo, mirada: crudo.mirada };
    const f = S.filtro.procesar(simple, t);
    const l = { ...crudo, ...f.registro } as LecturaVision;
    for (const ev of f.eventos) {
      S.eventosExtra.push({ t, tipo: ev });
      if (ev === "senal_baja") anotar(S.filtro.motivoSenal === "luz" ? "Está muy oscuro: enciende una luz frente a su cara (no detrás)" : "Casi no se ve su cara: acerca la cámara o centra la pantalla");
      if (ev === "cansancio") {
        anotar(S.filtro.motivoCansancio === "ojos" ? "Párpados pesados varias veces: se le ofreció descansar"
          : S.filtro.motivoCansancio === "bostezos" ? "Bostezó varias veces: se le ofreció descansar"
          : "Su atención fue bajando durante la sesión: se le ofreció descansar");
        if (S.prefs.pausas_sugeridas) {
          setAyuda("descanso");
          void avisar("Llevas un buen rato trabajando. ¿Quieres descansar un momento?");
        }
      }
      if (ev === "frustracion") {
        anotar("Parece frustrado/a: expresión negativa y varios errores seguidos");
        if (S.prefs.apoyo_automatico && S.apoyo.nivel === 0) cambiarApoyo(1);
        if (S.prefs.juego_malestar) {
          setOfertaJuego(true);
          void decir("Esto parece difícil. ¿Descansamos un momento?");
          window.setTimeout(() => setOfertaJuego(false), 20000);
        }
      }
    }
    const atencion = l.atencion === null ? null : Math.round(l.atencion * 1000) / 1000;
    if (S.lecturas.length < 1500) S.lecturas.push({ t, rostro: l.rostro, atencion, emocion: l.emocion });
    S.emisor?.lectura({ t, rostro: l.rostro, atencion, emocion: l.emocion });
    setUltima(l);

    // Concentración sostenida → estrella de concentración (aparte de la nota)
    if (S.constancia.procesar(atencion, l.emocion, l.rostro)) {
      S.puntos = S.constancia.puntos;
      setPuntos(S.puntos);
      S.emisor?.setPuntos(S.puntos);
      S.emisor?.alertaPremio(t);
      S.eventosExtra.push({ t, tipo: "concentracion" });
      setPremio("¡Qué concentración! +1 estrella");
      sonido("estrella");
      anotar("Ganó 1 estrella de concentración");
      window.setTimeout(() => setPremio(null), 3500);
    }

    // Lo que decide el sistema: aviso con voz si se distrae, juego si parece decaído, pausa si persiste
    // Si está oscuro, la lectura no sirve para decidir: no es que se fue, es que no se ve
    if (S.filtro.oscuro(simple)) return;
    // El Monitor ya calibra y suaviza: recibe la lectura ORIGINAL (no la del filtro) para no retrasar los avisos
    const emoDecide = f.confianza !== null && f.confianza < 0.45 ? null : f.emocionMonitor; // si el modelo duda, la cara no decide
    // Atención para decidir = cabeza + mirada de los ojos (según el perfil del niño), sin suavizar: el Monitor suaviza
    const iv = S.monitor.procesar(t, combinarAtencion(crudo.atencion, crudo, S.filtro.perfil), emoDecide, crudo.rostro);
    if (!iv) return;
    if (S.intervenciones.length < 100) S.intervenciones.push(iv);
    const d = decidir(iv, S.nAvisos++);
    S.emisor?.alerta({ t: iv.t, motivo: iv.motivo, accion: d.accionPadres });
    // Fase D: si se distrae seguido, el apoyo sube a «práctica guiada»
    if ((iv.motivo === "atencion_baja" || iv.motivo === "ausente") && S.prefs.apoyo_automatico) {
      const n = S.apoyo.distraccion(t);
      if (n !== null) cambiarApoyo(n);
    }
    // Fase B: se respeta lo que decidió la familia (tipo de aviso, cada cuánto y cuántos por sesión)
    const P = S.prefs;
    const cfg = SENSIBILIDAD[P.sensibilidad] ?? SENSIBILIDAD.equilibrada;
    let permitido = true;
    if (d.tipo === "pausa") permitido = P.pausas_sugeridas;
    else if (d.tipo === "juego") permitido = P.juego_malestar;
    else {
      const quiere = iv.motivo === "ausente" ? P.voz_ausente : P.voz_distraccion;
      permitido = quiere && t - S.ultimaVozT >= cfg.espera_s && S.avisosVoz < cfg.max;
      if (permitido) {
        S.ultimaVozT = t;
        S.avisosVoz += 1;
      }
    }
    if (!permitido) {
      anotar("Se distrajo (sin aviso, por los ajustes de la familia)");
      return;
    }
    anotar(d.tipo === "pausa" ? "Se sugirió una pausa" : d.tipo === "juego" ? "Se ofreció un juego" : "Aviso con voz: mirar la pantalla");
    if (d.tipo === "pausa") acciones.current.empezarPausa("sugerida");
    else if (d.tipo === "juego") {
      setOfertaJuego(true);
      sonido("aviso");
      void decir("¿Quieres un juego para descansar un momento?");
      window.setTimeout(() => setOfertaJuego(false), 20000);
    } else {
      // La frase la elige el adulto en Zona de padres → Audio
      const a = leerAjustes();
      const frase = (iv.motivo === "ausente" ? a.fraseAusente : a.fraseDistraccion).trim() || d.texto;
      setAviso(frase);
      void avisar(frase);
      window.setTimeout(() => setAviso(null), 9000);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Solo en desarrollo: permite simular lecturas de la cámara para probar el recorrido completo
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const w = window as unknown as { __nbInyectar?: (l: Partial<LecturaVision>) => void };
    w.__nbInyectar = (l) => onLectura({ rostro: l.rostro ?? true, atencion: l.atencion ?? null, emocion: l.emocion ?? null });
    return () => {
      delete w.__nbInyectar;
    };
  }, [onLectura]);

  // El modo padres se cierra solo cuando vence la zona de padres
  useEffect(() => {
    if (!supervisando) return;
    const id = window.setInterval(() => {
      if (!hayZona()) setSupervisando(false);
    }, 1000);
    return () => window.clearInterval(id);
  }, [supervisando]);

  const camaraPermitida = !!sesion?.ajustes.camara && !camaraOmitida();
  const vision = useVision({
    activo: camaraPermitida && (fase === "jugando" || fase === "pausa"),
    pausado: fase === "pausa",
    intervaloMs: (sesion?.ajustes.atencion?.intervalo_s ?? 3) * 1000,
    videoRef,
    onLectura: (l) => {
      // Solo en desarrollo: las pruebas pueden silenciar la cámara real para inyectar sus propias lecturas
      if (import.meta.env.DEV && (window as unknown as { __nbSoloInyectadas?: boolean }).__nbSoloInyectadas) return;
      onLectura(l);
    },
  });

  // ---------- Cámara en vivo para la familia (solo con su PIN y su permiso) ----------
  const transmision = useTransmision({
    ninoId,
    activo: camaraPermitida && (fase === "jugando" || fase === "pausa"),
    videoRef,
    onFrase: (texto) => {
      setDeFamilia(texto);
      void avisar(texto);
      window.setTimeout(() => setDeFamilia((t) => (t === texto ? null : t)), 7000);
    },
  });
  const enviarVivo = transmision.enviar;
  useEffect(() => {
    if (!ultima) return;
    enviarVivo({
      t: "lectura",
      atencion: ultima.atencion,
      emocion: (ultima.emocion as string | null) ?? null,
      rostro: ultima.rostro,
      puntos,
      hechos: indice,
      total: ejercicios.length,
    });
  }, [ultima, puntos, indice, ejercicios.length, enviarVivo]);

  // ---------- Fase D: apoyo ----------
  function cambiarApoyo(n: NivelApoyo) {
    setNivelApoyo(n);
    S.eventosExtra.push({ t: segundos(), tipo: "apoyo" });
    anotar(n === 2 ? "Apoyo: ejemplo resuelto antes de responder" : n === 1 ? "Apoyo: pistas cuando le cuesta" : "Apoyo: vuelve al modo normal");
    if (n === 2) {
      const e = ejercicios[S.indice];
      if (e) {
        setEjemplo(ejemploParecido(habilidad ?? "", e.enunciado));
        detenerReloj();
      }
    }
  }

  async function pedirPista() {
    const e = ejercicios[S.indice];
    if (!sesion || !e || pidiendoPista || S.fase !== "jugando") return;
    const nivel = Math.min(3, S.ejActual.pistas + 1);
    S.ejActual.pistas = nivel;
    S.eventosExtra.push({ t: segundos(), tipo: "pista" });
    setAyuda(null);
    if (nivel === 3) {
      setEjemplo(ejemploParecido(habilidad ?? "", e.enunciado));
      detenerReloj();
      return;
    }
    setPidiendoPista(true);
    try {
      const r = await api<{ nivel: number; texto: string; descartar: number[] }>(`/apoyo/sesiones/${sesion.id}/ejercicios/${e.id}/pista`, { cuerpo: { nivel } });
      if (S.ejActual.n !== S.indice) return;
      setPista({ nivel, texto: r.texto });
      if (r.descartar.length) setDescartadas(r.descartar);
      void hablar(r.texto, true);
    } catch {
      setPista({ nivel, texto: "Lee la pregunta otra vez, despacio. Piensa qué te pide antes de elegir." });
    } finally {
      setPidiendoPista(false);
    }
  }

  // ---------- Respuestas ----------
  function avanzar() {
    setRetro(null);
    setIntentos([]);
    setAcertada(null);
    const sig = S.indice + 1;
    if (sig >= ejercicios.length) {
      void acciones.current.terminar();
      return;
    }
    S.indice = sig;
    setIndice(sig);
    S.ejActual = { n: sig, inicio_s: segundos(), pistas: 0 };
    setPista(null);
    setDescartadas([]);
    S.emisor?.setProgreso(sig, ejercicios.length);
    if (S.fase === "jugando") arrancarReloj();
  }

  async function elegir(i: number) {
    const ej = ejercicios[indice];
    if (!sesion || !ej || verificando || fase !== "jugando" || intentos.includes(i)) return;
    const elecciones = [...intentos, i];
    callarVoz();
    setAyuda(null);
    setVerificando(true);
    try {
      const r = await api<{ correcta: boolean }>(`/sesiones/${sesion.id}/ejercicios/${ej.id}/verificar`, {
        cuerpo: { eleccion: i },
      });
      if (r.correcta || elecciones.length >= MAX_INTENTOS) {
        S.respuestas.push({ ejercicio_id: ej.id, elecciones, ms: leerYReiniciarReloj() });
        S.filtro.respuesta(r.correcta && elecciones.length === 1, segundos());
        if (S.ejs.length < 25) {
          S.ejs.push({ n: S.indice, inicio_s: S.ejActual.inicio_s, fin_s: segundos(), intentos: elecciones.length, acerto: r.correcta, pistas: S.ejActual.pistas });
        }
        if (S.prefs.apoyo_automatico) {
          const n = S.apoyo.ejercicio(r.correcta && elecciones.length === 1);
          if (n !== null) cambiarApoyo(n);
        }
        if (r.correcta) {
          setAcertada(i);
          setIntentos(elecciones.slice(0, -1));
          setRetro({ tipo: "ok", texto: "¡Muy bien!" });
          sonido("acierto");
          if (audio.felicitarVoz) void decir("¡Muy bien!");
        } else {
          setIntentos(elecciones);
          setRetro({ tipo: "siguiente", texto: "Vamos con otro. ¡Tú puedes!" });
          sonido("siguiente");
          if (audio.felicitarVoz) void decir("Vamos con otro. ¡Tú puedes!");
        }
        await esperar(r.correcta ? 1300 : 1700);
        avanzar();
      } else {
        setIntentos(elecciones);
        S.filtro.respuesta(false, segundos());
        setRetro({ tipo: "reintento", texto: "Casi. Inténtalo otra vez" });
        // Práctica guiada: si falla, la pista llega sola (una vez por ejercicio)
        if (S.apoyo.nivel >= 1 && S.ejActual.pistas === 0 && S.prefs.apoyo_automatico) window.setTimeout(() => void pedirPista(), 900);
        sonido("intento");
        if (audio.felicitarVoz) void decir("Casi. Inténtalo otra vez.");
      }
    } catch {
      setRetro({ tipo: "reintento", texto: "Hubo un problema de conexión. Inténtalo otra vez." });
    } finally {
      setVerificando(false);
    }
  }

  // ---------- Lectura en voz alta (voz del equipo; el texto no sale del navegador) ----------
  const [hayVozEs, setHayVozEs] = useState(false);
  useEffect(() => {
    let vivo = true;
    void hayVoz().then((ok) => vivo && setHayVozEs(ok));
    return () => {
      vivo = false;
      callarVoz();
    };
  }, []);

  const leerEjercicio = (forzar = false) => void hablar(textosDe(ejercicios[indice]), forzar);

  const idActual = ejercicios[indice]?.id;
  useEffect(() => {
    if (fase !== "jugando" || !hayVozEs || !(audio.leerAutomatico || leerNino) || !idActual) return;
    const t = window.setTimeout(() => void hablar(textosDe(ejercicios[indice])), 450);
    return () => {
      window.clearTimeout(t);
      callarVoz();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idActual, fase, hayVozEs, audio.leerAutomatico, leerNino]);

  // Al pasar al siguiente ejercicio, los botones de respuesta se reemplazan y el foco caería al <body>:
  // se lleva a la nueva pregunta para que el teclado y el lector de pantalla sigan en su sitio.
  useEffect(() => {
    if (!idActual || indice === 0) return;
    const activo = document.activeElement;
    if (activo === document.body || activo === null || opcionesRef.current?.contains(activo)) enunciadoRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idActual]);

  // Al terminar la cuenta de la pausa, el foco pasa a «Continuar»
  useEffect(() => {
    if (pausa && !pausa.juego && pausa.restante === 0) continuarRef.current?.focus();
  }, [pausa]);

  // Si no responde en un rato, se le ofrece ayuda; si sigue sin responder, un descanso. No necesita cámara.
  useEffect(() => {
    setAyuda(null);
    if (fase !== "jugando" || !audio.ayudaInactividad || !idActual || acertada !== null) return;
    const ms = Math.max(10, audio.segundosInactividad) * 1000;
    const t1 = window.setTimeout(() => {
      setAyuda("leer");
      anotar("No respondía: se le ofreció ayuda");
      void avisar("¿Necesitas ayuda? Toca el altavoz y te leo la pregunta.");
    }, ms);
    const t2 = window.setTimeout(() => {
      setAyuda("descanso");
      anotar("Seguía sin responder: se le ofreció un descanso");
      void avisar("¿Quieres descansar un momento?");
    }, ms * 2);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idActual, intentos.length, fase, audio.ayudaInactividad, audio.segundosInactividad, acertada]);

  // Celebración al terminar
  useEffect(() => {
    if (fase !== "fin") return;
    sonido("fin");
    const resp = Number(resultado?.kpi.respondidas ?? 0);
    void decir(resp > 0 ? "¡Terminaste! Muy buen trabajo." : "¡Gracias por venir!");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase]);

  // ---------- Pantallas ----------
  if (fase === "iniciando") {
    return <main className="ss"><Cielo red={false} /><div data-testid="fase"><Cargando variante="pantalla" texto="Preparando tu actividad…" /></div></main>;
  }

  if (fase === "error") {
    return (
      <main className="ss">
        <div className="ss-centro">
          <div className="tarjeta ss-tarjeta-fin" style={{ maxWidth: 520 }} data-testid="fase-error">
            <span className="ss-fin-ico calma" aria-hidden="true"><Icono nombre="nube" tam={34} /></span>
            <h1>Algo no salió bien</h1>
            <p className="error" role="alert">{error}</p>
            <div className="fila" style={{ marginTop: 14 }}>
              {errorEnvio && (
                <button className="boton" onClick={() => { setError(null); cambiarFase("cerrando"); void acciones.current.enviar(); }}>
                  Reintentar
                </button>
              )}
              <button className="boton secundario" onClick={() => navegar("/")}>Volver al inicio</button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (fase === "cerrando") {
    return <main className="ss"><Cielo red={false} /><div data-testid="fase"><Cargando variante="pantalla" texto="Guardando tu trabajo…" /></div></main>;
  }

  if (fase === "fin") {
    const resp = Number(resultado?.kpi.respondidas ?? 0);
    const ok = Number(resultado?.kpi.correctas ?? 0);
    const estrellas = resp === 0 ? 0 : ok / resp >= 0.8 ? 3 : ok / resp >= 0.5 ? 2 : 1;
    return (
      <main className="ss">
        <Cielo red={false} />
        <div className="ss-centro">
          <div className="ss-fin ss-tarjeta-fin" data-testid="fase-fin">
            {estrellas === 0 && <span className="ss-fin-ico" aria-hidden="true"><Icono nombre="corazon" tam={34} /></span>}
            <h1 style={{ fontSize: "clamp(2rem,5vw,3rem)" }}>{resp === 0 ? "¡Gracias por venir!" : "¡Terminaste!"}</h1>
            {estrellas > 0 && (
              <div className="estrellas-fin" aria-label={`${estrellas} estrellas`}>
                {Array.from({ length: estrellas }, (_, i) => <Icono key={i} nombre="estrella" tam={64} relleno grosor={1.5} />)}
              </div>
            )}
            <p className="suave" style={{ fontSize: "1.15rem" }}>{resp > 0 ? `Respondiste ${resp} ${resp === 1 ? "ejercicio" : "ejercicios"}.` : "Vuelve cuando quieras."}</p>
            <button className="boton" style={{ minHeight: 52, padding: "0 28px", fontSize: "1.05rem" }} onClick={() => navegar("/")}>Volver al inicio</button>
          </div>
        </div>
      </main>
    );
  }

  const ej = ejercicios[indice];
  const avance = ejercicios.length ? (indice / ejercicios.length) * 100 : 0;
  return (
    <main className="ss" data-testid="sesion">
      <Cielo red={false} />
      {confirmaFin && (
        <div className="modal-fondo">
          <div className="modal ss-confirmar" role="dialog" aria-modal="true" aria-labelledby="fin-t" tabIndex={-1} ref={modalFin}>
            <span className="ss-confirmar-ico" aria-hidden="true"><Icono nombre="estrella" tam={30} relleno /></span>
            <h2 id="fin-t">¿Terminamos por hoy?</h2>
            <p className="suave">Lo que hiciste queda guardado. Puedes seguir otro día.</p>
            <div className="ss-confirmar-acc">
              <button className="boton secundario" autoFocus onClick={() => setConfirmaFin(false)}>Seguir jugando</button>
              <button className="boton" onClick={() => { setConfirmaFin(false); void terminar(); }} data-testid="confirmar-terminar">Sí, terminar</button>
            </div>
          </div>
        </div>
      )}
      <header className="ss-barra">
        <button className="boton fantasma pequeno" onClick={() => setConfirmaFin(true)}>
          <Icono nombre="x" tam={18} /> Terminar
        </button>
        <div className="ss-progreso" role="progressbar" aria-valuemin={0} aria-valuemax={ejercicios.length} aria-valuenow={indice + 1} aria-label={`Ejercicio ${indice + 1} de ${ejercicios.length}`}>
          <div className="ss-pista"><span style={{ width: `${Math.max(4, avance)}%` }} /></div>
          <span className="ss-contador">{indice + 1} de {ejercicios.length}</span>
        </div>
        <div className="ss-acciones">
          {puntos > 0 && (
            <span className="ss-estrellas" data-testid="puntos" aria-label={`${puntos} estrellas de concentración`}>
              <Icono nombre="estrella" tam={16} relleno /> {puntos}
            </span>
          )}
          <PanelAccesibilidad />
          <BotonPadres onClick={() => (supervisando ? setSupervisando(false) : setPidiendoPin(true))} />
          {camaraPermitida && (
            <span className="ss-camara" role="img" title="La cámara ayuda a cuidar tu atención. No se guardan imágenes." aria-label="Cámara activa. No se guardan imágenes.">
              <Icono nombre="camara" tam={18} />
            </span>
          )}
          <button className="boton secundario pequeno" onClick={() => empezarPausa("solicitada")} data-testid="pedir-pausa" aria-label="Necesito una pausa">
            <Icono nombre="pausa" tam={16} /> Pausa
          </button>
        </div>
      </header>

      <section className="ss-centro">
        <div className="ss-pregunta" key={ej.id}>
          {hayVozEs && (
            <button className={`ss-escuchar ${hablando ? "hablando" : ""} ${leerNino ? "grande" : ""}`} onClick={() => leerEjercicio(true)} data-testid="leer" aria-label="Escuchar la pregunta y las respuestas">
              <Icono nombre="audio" tam={28} />
            </button>
          )}
          <h1 className="ss-enunciado" data-testid="enunciado" ref={enunciadoRef} tabIndex={-1}>{ej.enunciado}</h1>
        </div>
        <div className="ss-opciones" role="group" aria-label="Respuestas" key={`op-${ej.id}`} ref={opcionesRef}>
          {ej.opciones.map((o, i) => {
            const estado = acertada === i ? "acierto" : intentos.includes(i) ? "fallo" : descartadas.includes(i) ? "descartada" : "";
            return (
              <button key={i} className={`ss-op ${estado}`} data-testid={`opcion-${i}`} disabled={verificando || fase !== "jugando" || estado !== "" || acertada !== null} onClick={() => void elegir(i)}>
                <span className="ss-letra">{estado === "acierto" ? <Icono nombre="check" tam={20} grosor={3} /> : LETRAS[i]}</span>
                <span>{o}</span>
                {estado && <span className="sr-only">{estado === "acierto" ? " (correcta)" : estado === "fallo" ? " (ya la probaste)" : " (descartada por la pista)"}</span>}
              </button>
            );
          })}
        </div>
        <p className={`ss-retro ${retro?.tipo ?? ""}`} aria-live="polite" data-testid="retro">{retro?.texto ?? ""}</p>
        {pista && acertada === null && (
          <div className="ss-pista-globo" role="status" data-testid="pista">
            <span className="ss-pista-ico"><Icono nombre="chispa" tam={20} /></span>
            <span>{pista.texto}</span>
          </div>
        )}
        {acertada === null && fase === "jugando" && (
          <div className="ss-ayudas">
            <button className={`ss-pista-btn ${nivelApoyo >= 1 && !pista ? "brilla" : ""}`} onClick={() => void pedirPista()} disabled={pidiendoPista || (pista?.nivel ?? 0) >= 3} data-testid="pedir-pista">
              <Icono nombre="chispa" tam={18} /> {!pista ? "Dame una pista" : pista.nivel === 1 ? "Otra pista" : "Ver un ejemplo"}
            </button>
            {nivelApoyo === 2 && (
              <button className="ss-pista-btn" onClick={() => { const e = ejercicios[indice]; if (e) { setEjemplo(ejemploParecido(habilidad ?? "", e.enunciado)); detenerReloj(); } }} data-testid="ver-ejemplo">
                <Icono nombre="libro" tam={18} /> Ver cómo se hace
              </button>
            )}
          </div>
        )}
      </section>

      {(camaraPermitida || supervisando) && (
        <div className={supervisando ? "visor-padres" : "visor-oculto"} data-testid="visor">
          {/* El vídeo solo se usa para analizar en este navegador. El niño no lo ve; el adulto sí, con su PIN. */}
          {camaraPermitida && <video ref={videoRef} muted playsInline aria-hidden="true" />}
          {supervisando && (
            <PanelSupervision
              sinCamara={!camaraPermitida}
              hechos={indice}
              total={ejercicios.length}
              lectura={ultima}
              visionEstado={vision.estado}
              visionError={vision.error}
              onReintentar={vision.reintentar}
              calibrado={!!S.monitor?.calibrado}
              puntos={puntos}
              bitacora={bitacora}
              onOcultar={() => setSupervisando(false)}
              onDecir={(t) => void hablar(t, true)}
              onRepetir={() => leerEjercicio(true)}
              silencio={audio.silencio}
              onSilencio={(v) => { if (v) callarVoz(); cambiarAudio({ silencio: v }); }}
            />
          )}
        </div>
      )}

      {pidiendoPin && (
        <PedirPin
          onOk={() => {
            setPidiendoPin(false);
            setSupervisando(true);
          }}
          onCancelar={() => setPidiendoPin(false)}
        />
      )}

      {premio && fase === "jugando" && (
        <div className="ss-premio" role="status" data-testid="premio"><Icono nombre="estrella" tam={18} relleno /> {premio}</div>
      )}

      {ofertaJuego && fase === "jugando" && (
        <div className="ss-flotante juego" role="status" data-testid="oferta-juego">
          <span className="ico-circ"><Icono nombre="corazon" tam={20} /></span>
          <span>¿Quieres un juego para descansar un momento?</span>
          <button className="boton pequeno" onClick={() => acciones.current.empezarPausa("sugerida", true)} data-testid="aceptar-juego">Sí, vamos</button>
          <button className="boton secundario pequeno" onClick={() => setOfertaJuego(false)}>Seguir</button>
        </div>
      )}

      {ayuda && !aviso && !ofertaJuego && fase === "jugando" && (
        <div className="ss-flotante aviso" role="status" data-testid="ayuda">
          <span className="ico-circ"><Icono nombre={ayuda === "leer" ? "audio" : "respirar"} tam={20} /></span>
          <span>{ayuda === "leer" ? "¿Necesitas ayuda? Te leo la pregunta." : "¿Quieres descansar un momento?"}</span>
          {ayuda === "leer" ? (
            <button className="boton pequeno" onClick={() => { setAyuda(null); leerEjercicio(true); }}>Escuchar</button>
          ) : (
            <button className="boton pequeno" onClick={() => { setAyuda(null); empezarPausa("solicitada"); }}>Descansar</button>
          )}
          <button className="boton secundario pequeno" onClick={() => setAyuda(null)}>Seguir</button>
        </div>
      )}

      {ejemplo && (
        <EjemploResuelto ejemplo={ejemplo} hablar={(t) => void hablar(t, true)} onCerrar={() => { setEjemplo(null); if (S.fase === "jugando") arrancarReloj(); }} />
      )}

      {transmision.mirando && (
        <div className="ss-acompanando" role="status" data-testid="acompanando">
          <Icono nombre="ojo" tam={16} /> Tu familia te está acompañando
        </div>
      )}
      {deFamilia && (
        <div className="ss-flotante familia" role="status" data-testid="frase-familia">
          <span className="ico-circ"><Icono nombre="corazon" tam={20} /></span>
          <span>{deFamilia}</span>
        </div>
      )}

      {aviso && fase === "jugando" && (
        <div className="ss-flotante aviso" role="status" data-testid="aviso">
          <span className="ico-circ"><Icono nombre="ojo" tam={20} /></span>
          <span>{aviso}</span>
          <button className="boton secundario pequeno" onClick={() => { setAviso(null); empezarPausa("solicitada"); }}>Descansar</button>
          <button className="boton pequeno" onClick={() => setAviso(null)}>Seguir</button>
        </div>
      )}

      {fase === "pausa" && pausa && (
        <div className="ss-capa" role="dialog" aria-modal="true" aria-label={pausa.juego ? "Juego para descansar" : "Pausa"} data-testid="pausa" ref={capaPausa} tabIndex={-1}>
          {pausa.juego ? (
            <MiniJuego onTerminar={reanudar} />
          ) : (
            <div>
              <h1>Hagamos una pausa</h1>
              <p className="suave" style={{ fontSize: "1.1rem" }}>Inhala cuando el círculo crece. Exhala cuando se achica.</p>
              <div className="ss-respira" aria-hidden="true" />
              <p className="ss-cuenta" aria-live="off">{pausa.restante > 0 ? pausa.restante : "¡Listo!"}</p>
              <button ref={continuarRef} className="boton" style={{ minHeight: 52, padding: "0 28px" }} disabled={pausa.restante > 0} onClick={reanudar} data-testid="continuar">
                Continuar
              </button>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
