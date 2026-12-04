import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ApiError, api, hayZona } from "../api/cliente";
import type { CierreEnvio, CierreResultado, Ejercicio, PausaEnvio, RespuestaEnvio, LecturaEnvio, Sesion } from "../api/tipos";
import PanelAccesibilidad from "../accesibilidad/PanelAccesibilidad";
import { useDialogo } from "../accesibilidad/useDialogo";
import { leerAjustes, useAjustesAudio } from "../audio/ajustes";
import { sonido } from "../audio/efectos";
import { avisar, callarVoz, decir, hayVoz, precargarVoz } from "../audio/voz";
import { Monitor, type Intervencion } from "../ia/monitor";
import { camaraOmitida } from "../ia/camara";
import { useVision, type LecturaVision } from "../ia/useVision";
import { Icono } from "../marca/Iconos";
import Cielo from "../ninos/Cielo";
import { Constancia } from "../supervision/constancia";
import { decidir } from "../supervision/decisiones";
import { EmisorLatidos } from "../supervision/latido";
import MiniJuego from "../supervision/MiniJuego";
import { useTransmision, type TipoAyuda } from "../supervision/webrtc";
import { ajusteNino, cargarPreferencias, PARAMS_MONITOR, paramsPerfil, PREF_INICIAL, SENSIBILIDAD } from "../avisos/preferencias";
import { combinarAtencion } from "../emociones/filtroSenales";
import { ejemploParecido, MotorApoyo, type Ejemplo, type NivelApoyo } from "../apoyo/apoyo";
import EjemploResuelto from "../apoyo/EjemploResuelto";
import { construirResumen, type EventoSesion, type RegistroEjercicio } from "../emociones/resumen";
import { FiltroSenales } from "../emociones/filtroSenales";
import { BotonPadres, PanelSupervision, PedirPin } from "../supervision/SupervisionPadres";
import Cargando from "../marca/Cargando";
import Escena from "../aprendizaje/Escena";
import Muevete from "../aprendizaje/Muevete";
import Calma from "../aprendizaje/Calma";
import { Dibujo, Figura, Patito } from "../aprendizaje/Dibujos";
import ApoyoLectura from "../aprendizaje/ApoyoLectura";
import { ModoDeHoy, ViajeNiveles } from "../aprendizaje/ViajeNiveles";
import { fraseAvance, leerAvance, MODOS } from "../aprendizaje/niveles";
import { escenaDe, escenaVisibleAlInicio, invitaATocar, type Adaptacion, type Estilo, type Objeto, type Tema } from "../aprendizaje/escenas";

import ElegirMundo from "../aprendizaje/ElegirMundo";
import { BurbujaCompanero, TarjetaCompanero } from "../aprendizaje/Companero";
import EntradaMundo, { colorMundo, marcarPelicula, peliculaVista } from "../aprendizaje/EntradaMundo";
import DecoMundo from "../aprendizaje/DecoMundo";
import VideoMundo, { pedirPantallaCompleta, salirPantallaCompleta } from "../aprendizaje/VideoMundo";
import { leerCuenta, leerHueco, modoJuego, NOMBRE_JUEGO } from "../aprendizaje/juegos/modoJuego";
import ArrastrarContar from "../aprendizaje/juegos/ArrastrarContar";
import AtrapaRespuesta from "../aprendizaje/juegos/AtrapaRespuesta";
import ArmaPalabra from "../aprendizaje/juegos/ArmaPalabra";
import MemoriaMundo from "../aprendizaje/juegos/MemoriaMundo";
import { itemDe, portada, urlFoto, useCatalogo, type EstadoCompanero, type MundoId } from "../aprendizaje/mundos";
import type { Meta } from "../padres/Metas";
import { CUENTOS, pasoDe } from "../aprendizaje/cuentos";
import { comoItems, leerMiMundo } from "../aprendizaje/miMundo";
import type { ItemFoto } from "../aprendizaje/mundos";
import type { Nino } from "../api/tipos";

type Premio = { tema: Tema; i: number } | { objeto: Objeto } | { src: string };
const premioDe = (e: ReturnType<typeof escenaDe>, i: number): Premio => {
  if (e && (e.tipo === "suma" || e.tipo === "resta")) return { tema: e.tema ?? "patos", i };
  if (e && e.tipo === "palabra" && e.objeto) return { objeto: e.objeto };
  if (e && e.tipo === "objetos") {
    const o = e.items.find((x) => x.objeto)?.objeto;
    if (o) return { objeto: o };
  }
  return { tema: "patos", i };
};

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
  const [pausa, setPausa] = useState<{ motivo: PausaEnvio["motivo"]; restante: number; juego?: boolean; mover?: boolean; calma?: boolean } | null>(null);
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
  // Estilo de aprendizaje (lo elige la familia) y escena de la pregunta actual
  const [estilo, setEstilo] = useState<Estilo>("mixto");
  const [verEscena, setVerEscena] = useState(false);
  const [invitar, setInvitar] = useState(false);
  const [fiesta, setFiesta] = useState(0);
  // Capa de juego: racha de aciertos y colección de premios del día
  const [racha, setRacha] = useState(0);
  const [avisoRacha, setAvisoRacha] = useState<number | null>(null);
  const [coleccion, setColeccion] = useState<Premio[]>([]);
  // Cartel del modo de juego de hoy (solo en la primera pregunta)
  const [verModo, setVerModo] = useState(true);
  // Mundo de fotos, compañero y lo que decidió la familia para la experiencia del niño
  const catalogo = useCatalogo();
  const [mundo, setMundo] = useState<MundoId | "casa" | null>(null);
  const [propias] = useState<ItemFoto[]>(() => (ninoId ? comoItems(leerMiMundo(ninoId)) : []));
  // Cuento donde el niño es protagonista (su nombre se queda en esta pantalla)
  const [nombreNino, setNombreNino] = useState("");
  const [aciertosCuento, setAciertosCuento] = useState(0);
  const [verCuento, setVerCuento] = useState(true);
  const [eligiendo, setEligiendo] = useState<{ permitidos: MundoId[]; pedirCompanero: boolean } | null>(null);
  const [preparandoMundo, setPreparandoMundo] = useState(true);
  const [companero, setCompanero] = useState<EstadoCompanero | null>(null);
  const [companeroFin, setCompaneroFin] = useState<EstadoCompanero | null>(null);
  const [felizComp, setFelizComp] = useState(0);
  const [animoComp, setAnimoComp] = useState(0);
  // El niño puede pedir responder con botones en vez de jugar (vale para toda la sesión)
  const [soloBotones, setSoloBotones] = useState(false);
  // Voz natural: se carga mientras se prepara la sesión (ver audio/piper.ts)
  useEffect(() => { void precargarVoz(); }, []);
  // Entrada animada al mundo elegido (portal, decoraciones y la mascota)
  // completa = película entera (primera vez que este niño entra a este mundo)
  const [entrando, setEntrando] = useState<{ mundo: MundoId | "casa"; amigo: string; completa: boolean } | null>(null);
  // Antes de cada práctica, el video del mundo a pantalla completa (si no carga, la entrada animada)
  const [videoFallo, setVideoFallo] = useState(false);
  // La pantalla completa termina con la sesión
  useEffect(() => () => salirPantallaCompleta(), []);
  useEffect(() => { if (fase === "fin" || fase === "error") salirPantallaCompleta(); }, [fase]);
  const [calmado, setCalmado] = useState(false);
  // Metas que puso la familia: se ven al terminar, con su avance
  const [metasAntes, setMetasAntes] = useState<Meta[]>([]);
  const [metasFin, setMetasFin] = useState<Meta[] | null>(null);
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
    // Aprendizaje: cómo se adaptó la sesión a lo que pasaba
    estilo: "mixto" as Estilo,
    forzarVisual: false,
    fallosSeguidos: 0,
    // Dificultad que se adapta en la misma sesión
    adaptarEnSesion: true,
    nivelSesion: 1,
    facilesSeguidos: 0,
    dificilesSeguidos: 0,
    ultimoAjuste: -10,
    ajustando: false,
    mundo: null as MundoId | "casa" | null,
    sesionId: null as string | null,
    premios: [] as { carta: string; rareza: "normal" | "dorada" | "brillante" }[],
    desdeMovimiento: 0,
    rondasMovimiento: 0,
    adaptaciones: [] as Adaptacion[],
    toques: 0,
    escenas: 0,
    lote: [] as Ejercicio[],
  }).current;

  /** Deja constancia de un cambio que hizo el sistema para ayudarle (una vez por tipo). */
  const adaptar = (a: Adaptacion, nota?: string) => {
    if (!S.adaptaciones.includes(a)) S.adaptaciones.push(a);
    if (nota) anotar(nota);
  };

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
  function empezarPausa(motivo: PausaEnvio["motivo"], juego = false, mover = false, calma = false) {
    if (S.fase !== "jugando") return;
    detenerReloj();
    callarVoz();
    S.pausaActual = { motivo, inicioS: segundos(), desde: performance.now() };
    if (motivo === "sugerida") adaptar("pausa");
    setPausa({ motivo, restante: sesion?.ajustes.pausa_seg ?? 30, juego, mover, calma });
    setAviso(null);
    setOfertaJuego(false);
    cambiarFase("pausa");
    if (mover) S.ultimaPausaProgS = S.activoS;
    if (!juego && !mover && !calma) {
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
      aprendizaje: { estilo: S.estilo, adaptaciones: S.adaptaciones.slice(0, 30), toques_conteo: Math.min(2000, S.toques), escenas: Math.min(100, S.escenas), mundo: S.mundo ?? undefined, premios: S.premios.slice(0, 40) },
    };
    try {
      setResultado(await api<CierreResultado>(`/sesiones/${sesion.id}/cerrar`, { cuerpo }));
      void api<Meta[]>(`/metas/ninos/${ninoId}/vigentes`).then((m) => {
        setMetasFin(m);
        const nueva = m.find((x) => x.cumplida && !metasAntes.find((a) => a.id === x.id)?.cumplida);
        if (nueva) {
          sonido("estrella");
          void decir(`¡Cumpliste tu meta! Ganaste: ${nueva.recompensa}`);
        }
      }).catch(() => undefined);
      if (companero?.animal && ninoId) void api<EstadoCompanero>(`/aprendizaje/ninos/${ninoId}/companero`).then(setCompaneroFin).catch(() => undefined);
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
        S.estilo = (s.ajustes.estilo as Estilo | undefined) ?? "mixto";
        setEstilo(S.estilo);
        void cargarPreferencias().then((p) => {
          S.prefs = p;
          S.filtro.usarExpresion = p.usar_expresion !== false;
          // Ajustes de ESTE niño: perfil de detección (estándar, TDAH, TEA) y lectura en voz alta
          const an = ajusteNino(p, ninoId);
          S.filtro.perfil = an.perfil;
          setLeerNino(an.leer_en_voz);
          S.adaptarEnSesion = an.adaptar_en_sesion !== false;
          setCalmado(an.animaciones === "calmadas");
          void prepararMundo(an.mundos?.length ? (an.mundos as MundoId[]) : [], (an.mundo_fijo as MundoId | null) ?? null, an.companero !== false);
          // La sensibilidad y el perfil ajustan el Monitor (si aún no terminó de calibrar, se rehace)
          const conSensibilidad = { ...paramsBase, ...PARAMS_MONITOR[p.sensibilidad] } as Record<string, number>;
          if (S.monitor && !S.monitor.calibrado) S.monitor = new Monitor({ ...conSensibilidad, ...paramsPerfil(an.perfil, conSensibilidad), ...ajustesPrueba });
        });
        // Siempre avisa que sigue jugando y su avance; las lecturas de cámara solo existen si hay permiso
        S.emisor = new EmisorLatidos(s.id);
        S.emisor.setProgreso(0, lote.length);
        S.emisor.arrancar();
        setSesion(s);
        S.lote = lote;
        S.nivelSesion = lote[0]?.nivel ?? 1;
        S.sesionId = s.id;
        void api<Meta[]>(`/metas/ninos/${ninoId}/vigentes`).then(setMetasAntes).catch(() => undefined);
        // Si las preferencias tardan, la sesión no se queda esperando (sigue con los dibujos clásicos)
        window.setTimeout(() => setPreparandoMundo(false), 6000);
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
        // El sistema se adapta: desde aquí, cada pregunta llega con su dibujo y se invita a tocar para contar
        S.forzarVisual = true;
        mostrarEscena("Se frustró: se pasó a apoyo visual con dibujos para tocar");
        void ajustarNivel("bajar", "frustracion");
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
      adaptar("voz");
      // Si hay dibujo, se le invita a tocarlo: moverse un poco ayuda a volver a la tarea
      if (escenaDe(S.lote[S.indice])) setInvitar(true);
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
    onAyuda: (tipo) => ayudaAdulto(tipo),
  });
  // Ayudas del adulto que lo acompaña (familia a su lado, o en vivo la familia o un especialista con permiso)
  function ayudaAdulto(tipo: TipoAyuda) {
    const aviso = (t: string) => {
      setDeFamilia(t);
      window.setTimeout(() => setDeFamilia((x) => (x === t ? null : x)), 5000);
    };
    if (tipo === "estrella") {
      setFiesta((f) => f + 1);
      sonido("estrella");
      aviso("¡Te mandaron una estrella!");
      void decir("¡Te mandaron una estrella!");
      return;
    }
    if (S.fase !== "jugando") return;
    if (tipo === "pista") {
      aviso("Te mandaron una pista");
      void pedirPista();
    } else if (tipo === "dibujo") {
      aviso("Mira el dibujo");
      mostrarEscena("Quien lo acompaña le mostró el dibujo");
    } else if (tipo === "pausa") {
      aviso("Vamos a descansar un momento");
      empezarPausa("sugerida");
    } else if (tipo === "respirar") {
      aviso("Vamos a respirar juntos");
      empezarPausa("sugerida", false, false, true);
    }
  }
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
    adaptar("pista");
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

  // ---------- Mundo y compañero ----------
  async function prepararMundo(permitidos: MundoId[], fijo: MundoId | null, conCompanero: boolean) {
    let comp: EstadoCompanero | null = null;
    if (conCompanero && ninoId) {
      comp = await api<EstadoCompanero>(`/aprendizaje/ninos/${ninoId}/companero`).catch(() => null);
      if (comp && !comp.permitido) comp = null;
      setCompanero(comp);
    }
    const pedirCompanero = !!comp && !comp.animal;
    if (ninoId) void api<Nino[]>("/ninos").then((l) => setNombreNino(l.find((n) => n.id === ninoId)?.nombre ?? "")).catch(() => undefined);
    const hayCasa = propias.length > 0;
    const elegido = fijo ?? (permitidos.length === 1 && !hayCasa ? permitidos[0] : null);
    if (elegido && !pedirCompanero) {
      S.mundo = elegido;
      setMundo(elegido);
      setEntrando({ mundo: elegido, amigo: comp?.nombre || "tu amigo", completa: !!ninoId && !peliculaVista(ninoId, elegido) });
    } else if (permitidos.length > 0 || pedirCompanero || hayCasa) {
      setEligiendo({ permitidos: fijo ? [fijo] : permitidos, pedirCompanero });
    }
    setPreparandoMundo(false);
  }

  function listoMundo(r: { mundo: MundoId | "casa"; companero?: { animal: string; nombre: string } }) {
    S.mundo = r.mundo;
    setMundo(r.mundo);
    setEligiendo(null);
    pedirPantallaCompleta(); // dentro del toque del niño: el navegador lo permite
    setEntrando({ mundo: r.mundo, amigo: r.companero?.nombre || companero?.nombre || "tu amigo", completa: !!ninoId && !peliculaVista(ninoId, r.mundo) });
    // El tiempo del primer ejercicio empieza ahora, no mientras elegía
    S.ejActual = { ...S.ejActual, inicio_s: segundos() };
    if (r.companero && ninoId) {
      void api<EstadoCompanero>(`/aprendizaje/ninos/${ninoId}/companero`, { metodo: "PUT", cuerpo: r.companero })
        .then((c) => setCompanero({ ...c, permitido: true })).catch(() => undefined);
    }
  }

  /**
   * Dificultad al momento: si le cuestan 2 seguidas (2 intentos o más) o se frustra, el resto de la sesión baja un nivel;
   * si acierta 4 seguidas al primer intento, sube uno. Máximo 3 cambios por sesión y nunca dos
   * cambios con menos de 3 preguntas entre medio. Al niño no se le dice «bajaste».
   */
  async function ajustarNivel(direccion: "bajar" | "subir", motivo: "fallos" | "frustracion" | "muy_bien") {
    if (!S.sesionId || !S.adaptarEnSesion || S.ajustando || S.indice - S.ultimoAjuste < 3) return;
    const restantes = S.lote.length - (S.indice + 1);
    if (restantes < 2) return;
    S.ajustando = true;
    S.ultimoAjuste = S.indice;
    try {
      const resp = S.ejs.length;
      const r = await api<{ cambiado: boolean; nivel: number; ejercicios: Ejercicio[]; mensaje: string }>(
        `/sesiones/${S.sesionId}/ajustar-nivel`,
        { cuerpo: { direccion, motivo, nivel_actual: S.nivelSesion, cantidad: restantes, excluir: S.lote.map((e) => e.id),
                    aciertos: S.ejs.filter((x) => x.acerto && x.intentos === 1).length, respondidas: resp } },
      );
      if (!r.cambiado || r.ejercicios.length === 0) return;
      S.nivelSesion = r.nivel;
      // Se reemplazan las preguntas que faltan (el total no cambia)
      const nuevo = [...S.lote.slice(0, S.indice + 1), ...r.ejercicios, ...S.lote.slice(S.indice + 1 + r.ejercicios.length)].slice(0, S.lote.length);
      S.lote = nuevo;
      setEjercicios(nuevo);
      adaptar(direccion === "bajar" ? "baja_nivel" : "sube_nivel", r.mensaje);
      if (direccion === "subir") void decir("¡Ahora vienen retos especiales!");
    } catch {
      /* sin red: sigue con las preguntas que tenía */
    } finally {
      S.ajustando = false;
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
        S.fallosSeguidos = r.correcta ? 0 : S.fallosSeguidos + 1;
        S.facilesSeguidos = r.correcta && elecciones.length === 1 ? S.facilesSeguidos + 1 : 0;
        // «Le costó»: no acertó, o necesitó 2 intentos o más (con 3 opciones siempre termina acertando)
        S.dificilesSeguidos = !r.correcta || elecciones.length >= 2 ? S.dificilesSeguidos + 1 : 0;
        if (S.dificilesSeguidos >= 2) { S.dificilesSeguidos = 0; void ajustarNivel("bajar", "fallos"); }
        else if (S.facilesSeguidos >= 4) { S.facilesSeguidos = 0; void ajustarNivel("subir", "muy_bien"); }
        if (S.fallosSeguidos >= 2 && !S.forzarVisual) {
          S.forzarVisual = true;
          adaptar("visual", "Falló dos seguidas: las próximas preguntas llegan con dibujos");
        }
        S.desdeMovimiento += 1;
        const nuevaRacha = r.correcta ? racha + 1 : 0;
        setRacha(nuevaRacha);
        if (r.correcta && [3, 5, 8].includes(nuevaRacha)) {
          setAvisoRacha(nuevaRacha);
          sonido("estrella");
          void decir(`¡Racha de ${nuevaRacha}!`);
          window.setTimeout(() => setAvisoRacha(null), 2600);
        }
        if (r.correcta) {
          const f = itemDe(catalogo, S.mundo, ej.id, propias);
          setColeccion((c) => [...c, f ? { src: f.src } : premioDe(escenaDe(ej), S.indice)].slice(-20));
          setFelizComp((n) => n + 1);
          setAciertosCuento((n) => n + 1);
          // Carta para el álbum permanente (solo fotos del catálogo; las propias no salen del equipo)
          if (f && S.mundo && S.mundo !== "casa") {
            const rareza = nuevaRacha >= 5 ? "dorada" : puntos >= 3 ? "brillante" : "normal";
            S.premios.push({ carta: `${S.mundo}/${f.clave}`, rareza });
          }
        }
        if (r.correcta) {
          setAcertada(i);
          if (S.estilo !== "auditivo" && !calmado) setFiesta((f) => f + 1);
          setIntentos(elecciones.slice(0, -1));
          setRetro({ tipo: "ok", texto: "¡Muy bien!" });
          sonido("acierto");
          if (audio.felicitarVoz) void decir("¡Muy bien!");
        } else {
          setIntentos(elecciones);
          setAnimoComp((n) => n + 1);
          setRetro({ tipo: "siguiente", texto: "Vamos con otro. ¡Tú puedes!" });
          sonido("siguiente");
          if (audio.felicitarVoz) void decir("Vamos con otro. ¡Tú puedes!");
        }
        await esperar(r.correcta ? 1300 : 1700);
        avanzar();
        // Estilo «movimiento»: cada 3 preguntas, una pausa corta para moverse
        if (S.estilo === "movimiento" && S.desdeMovimiento >= 3 && S.indice < ejercicios.length - 1 && S.indice > 0 && !S.cerrando) {
          S.desdeMovimiento = 0;
          S.rondasMovimiento += 1;
          acciones.current.empezarPausa("programada", false, true);
        }
      } else {
        setIntentos(elecciones);
        S.filtro.respuesta(false, segundos());
        setAnimoComp((n) => n + 1);
        setRetro({ tipo: "reintento", texto: "Casi. Inténtalo otra vez" });
        // Si la pregunta tiene dibujo y no lo estaba viendo, aparece para ayudarle
        if (!verEscena && escenaDe(ej)) mostrarEscena("Falló un intento: se le mostró el dibujo");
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
    if (fase !== "jugando" || !hayVozEs || !(audio.leerAutomatico || leerNino || estilo === "auditivo") || !idActual) return;
    const t = window.setTimeout(() => void hablar(textosDe(ejercicios[indice])), 450);
    return () => {
      window.clearTimeout(t);
      callarVoz();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idActual, fase, hayVozEs, audio.leerAutomatico, leerNino, estilo]);

  // Escena de cada pregunta: según el estilo, o porque el sistema decidió ayudarle con dibujos
  useEffect(() => {
    const e = escenaDe(ejercicios[indice]);
    // Si el dibujo muestra la respuesta (objetos de una historia), solo aparece como ayuda
    const visible = !!e && e.tipo !== "objetos" && (escenaVisibleAlInicio(estilo) || S.forzarVisual);
    setVerEscena(visible);
    setInvitar(invitaATocar(estilo) || S.forzarVisual);
    if (visible) S.escenas += 1;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idActual, estilo]);

  function mostrarEscena(nota?: string) {
    if (!escenaDe(S.lote[S.indice])) return;
    setVerEscena((v) => {
      if (!v) S.escenas += 1;
      return true;
    });
    setInvitar(true);
    adaptar("visual", nota);
  }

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
    if (pausa && !pausa.juego && !pausa.mover && pausa.restante === 0) continuarRef.current?.focus();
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
    const av = leerAvance(resultado?.kpi);
    const subio = !!av && av.nivel_despues > av.nivel_antes;
    if (subio) sonido("estrella");
    void decir(resp > 0 ? `¡Terminaste! Muy buen trabajo.${subio && av ? ` ${fraseAvance(av)}` : ""}` : "¡Gracias por venir!");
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
    const avance = resp > 0 ? leerAvance(resultado?.kpi) : null;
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
            {mundo && resp > 0 && aciertosCuento > 0 && (
              <p className="cuento-final" data-testid="cuento-final">{CUENTOS[mundo].final(nombreNino || "Tú", companero?.nombre || "tu amigo")}</p>
            )}
            {Array.isArray(resultado?.kpi.album_nuevas) && (resultado?.kpi.album_nuevas as string[]).length > 0 && (
              <section className="album-nuevas" data-testid="album-nuevas">
                <strong>¡{(resultado?.kpi.album_nuevas as string[]).length === 1 ? "Una carta nueva" : `${(resultado?.kpi.album_nuevas as string[]).length} cartas nuevas`} para tu álbum!</strong>
                <div>{(resultado?.kpi.album_nuevas as string[]).slice(0, 6).map((c) => <img key={c} className="esc-foto" src={urlFoto(`imagenes/${c}.webp`)} alt="" />)}</div>
              </section>
            )}
            {companeroFin && <TarjetaCompanero antes={companero} despues={companeroFin} />}
            {metasFin?.slice(0, 2).map((m) => {
              const recien = m.cumplida && !metasAntes.find((a) => a.id === m.id)?.cumplida;
              return (
                <section key={m.id} className={`meta-nino ${m.cumplida ? "cumplida" : ""}`} data-testid="meta-nino">
                  <strong role="status">{recien ? `¡Cumpliste tu meta! Ganaste: ${m.recompensa}` : m.cumplida ? `Meta cumplida: ${m.recompensa}` : `Tu meta: ${m.texto}`}</strong>
                  {!m.cumplida && <>
                    <div className="viaje-barra" role="progressbar" aria-valuemin={0} aria-valuemax={m.objetivo} aria-valuenow={m.avance} aria-label={`Llevas ${m.avance} de ${m.objetivo}`}>
                      <span style={{ width: `${Math.max(4, (m.avance / m.objetivo) * 100)}%` }} />
                    </div>
                    <small>Llevas {m.avance} de {m.objetivo} · Premio: {m.recompensa}</small>
                  </>}
                </section>
              );
            })}
            {avance && <ViajeNiveles avance={avance} />}
            {coleccion.length > 0 && (
              <div className="coleccion" data-testid="coleccion">
                <h2>Tu colección de hoy</h2>
                <div className="coleccion-fila" aria-label={`Ganaste ${coleccion.length} premios`}>
                  {coleccion.map((c, k) => (
                    <span key={k} style={{ animationDelay: `${k * 80}ms` }}>
                      {"src" in c ? <img className="esc-foto" src={urlFoto(c.src)} alt="" style={{ width: 44, height: 44 }} /> : "objeto" in c ? <Dibujo objeto={c.objeto} tam={40} /> : <Figura tema={c.tema} i={c.i} tam={40} />}
                    </span>
                  ))}
                </div>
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
  const cuento = mundo ? CUENTOS[mundo] : null;
  const escena = escenaDe(ej);
  // Juego para responder esta pregunta (según el estilo; ver aprendizaje/juegos/modoJuego.ts)
  const modoResp = ej ? modoJuego({ enunciado: ej.enunciado, opciones: ej.opciones, estilo, indice, calmado, soloBotones }) : "botones";
  const cuentaJuego = ej ? leerCuenta(ej.enunciado, ej.opciones) : null;
  const huecoJuego = ej ? leerHueco(ej.enunciado, ej.opciones) : null;
  const avance = ejercicios.length ? (indice / ejercicios.length) * 100 : 0;
  const modo = MODOS[estilo];
  const mEntrada = entrando?.mundo;
  const fotoEntrada = mEntrada === "casa" ? propias[0]?.src ?? null
    : mEntrada ? (portada(catalogo, mEntrada) ? urlFoto(portada(catalogo, mEntrada)!.src) : null) : null;
  const fotosEntrada = mEntrada === "casa" ? propias : mEntrada ? catalogo?.temas[mEntrada]?.items ?? [] : [];
  return (
    <main className={`ss estilo-${estilo} ${mundo ? "con-mundo" : ""} ${companero?.animal ? "con-companero" : ""} ${calmado ? "calmado" : ""}`}
      style={mundo ? ({ "--mundo": colorMundo(mundo) } as CSSProperties) : undefined} data-testid="sesion">
      <Cielo red={false} />
      {/* Fondo del mundo: decoraciones QUIETAS (nada se mueve mientras el niño piensa) */}
      {mundo && !eligiendo && <DecoMundo mundo={mundo} n={12} className="ss-deco" />}
      {entrando && entrando.mundo !== "casa" && !calmado && !videoFallo && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? (
        <VideoMundo mundo={entrando.mundo} animal={companero?.animal} etapa={companero?.etapa ?? 0} nombreNino={nombreNino || "amigo"}
          decir={(t) => void decir(t)}
          onFallo={() => setVideoFallo(true)}
          onFin={() => {
            if (ninoId) marcarPelicula(ninoId, entrando.mundo);
            setEntrando(null);
            S.ejActual = { ...S.ejActual, inicio_s: segundos() };
          }} />
      ) : entrando && (
        <EntradaMundo mundo={entrando.mundo} foto={fotoEntrada} fotos={fotosEntrada} animal={companero?.animal} etapa={companero?.etapa ?? 0}
          subtitulo={CUENTOS[entrando.mundo].titulo} narracion={CUENTOS[entrando.mundo].intro(nombreNino || "Tú", entrando.amigo)}
          completa={entrando.completa} calmado={calmado} decir={(t) => void decir(t)}
          onFin={() => {
            if (ninoId) marcarPelicula(ninoId, entrando.mundo);
            setEntrando(null);
            S.ejActual = { ...S.ejActual, inicio_s: segundos() };
          }} />
      )}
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
        <span className={`ss-modo-chip ${modo.clase}`} data-testid="modo-chip" title={modo.frase}>
          <Icono nombre={modo.icono} tam={16} /> <span>{modo.titulo}</span>
        </span>
        <div className="ss-acciones">
          {racha >= 2 && (
            <span className="ss-racha" data-testid="racha" aria-label={`Racha de ${racha} aciertos`}>
              <Icono nombre="cohete" tam={15} /> {racha}
            </span>
          )}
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

      {(preparandoMundo || eligiendo) && (
        <section className="ss-centro">
          {eligiendo
            ? <ElegirMundo permitidos={eligiendo.permitidos} pedirCompanero={eligiendo.pedirCompanero} onListo={listoMundo} decir={(t) => void decir(t)} casa={propias}
                companero={companero?.animal ? { animal: companero.animal, nombre: companero.nombre, etapa: companero.etapa } : null} />
            : <Cargando variante="pantalla" texto="Preparando tu mundo…" />}
        </section>
      )}
      {companero?.animal && !eligiendo && !entrando && <BurbujaCompanero c={companero} feliz={felizComp} animo={animoComp} racha={racha} />}
      <section className="ss-centro" hidden={preparandoMundo || !!eligiendo}>
        {verModo && indice === 0 && acertada === null && (
          <ModoDeHoy modo={modo} onCerrar={() => setVerModo(false)}
            mascota={companero?.animal ? { animal: companero.animal, etapa: companero.etapa } : null} />
        )}
        {cuento && verCuento && (
          <div className="cuento" data-testid="cuento" role="note">
            <span className="cuento-titulo">{cuento.titulo}</span>
            <p aria-live="polite">{pasoDe(cuento, aciertosCuento) ?? cuento.intro(nombreNino || "Tú", companero?.nombre || "tu amigo")}</p>
            <button type="button" className="modo-cerrar" onClick={() => setVerCuento(false)} aria-label="Ocultar el cuento"><Icono nombre="x" tam={16} /></button>
          </div>
        )}
        {/* Tarjeta de la pregunta: color del mundo y forma según el estilo (ver aprendizaje.css) */}
        <div className="ss-tarjeta-preg" key={`tp-${ej.id}`} data-testid="tarjeta-pregunta">
        <div className="ss-pregunta">
          {hayVozEs && (
            <button className={`ss-escuchar ${hablando ? "hablando" : ""} ${leerNino || estilo === "auditivo" ? "grande" : ""}`} onClick={() => leerEjercicio(true)} data-testid="leer" aria-label="Escuchar la pregunta y las respuestas">
              <Icono nombre="audio" tam={estilo === "auditivo" ? 36 : 28} />
              {estilo === "auditivo" && <span className="ss-escuchar-txt" aria-hidden="true">{hablando ? "Escuchando…" : "Escuchar"}</span>}
            </button>
          )}
          <h1 className="ss-enunciado" data-testid="enunciado" ref={enunciadoRef} tabIndex={-1}>{ej.enunciado}</h1>
        </div>
        {estilo === "lectoescritura" && acertada === null && (
          <ApoyoLectura key={`lec-${ej.id}`} enunciado={ej.enunciado} opciones={ej.opciones} bloqueado={verificando || fase !== "jugando"}
            onRespuesta={(k) => { if (!intentos.includes(k)) void elegir(k); }} />
        )}
        {/* En «Arrastra y cuenta» los objetos del juego ya son la escena: no se repite */}
        {escena && verEscena && modoResp !== "arrastrar" && (
          <Escena key={`esc-${ej.id}`} escena={escena} invitar={invitar} decir={(t) => void decir(t)} onToque={() => { S.toques += 1; }} foto={itemDe(catalogo, mundo, ej.id, propias)} />
        )}
        {escena && !verEscena && acertada === null && modoResp !== "arrastrar" && (
          <button type="button" className="esc-ver" onClick={() => mostrarEscena()} data-testid="ver-dibujo">
            <Icono nombre="ojo" tam={18} /> Ver con dibujos
          </button>
        )}
        </div>
        {modoResp !== "botones" ? (
          <div className="ss-juego" key={`jg-${ej.id}`} ref={opcionesRef} data-modo={modoResp}>
            <span className="juego-titulo"><Icono nombre="jugar" tam={14} /> {NOMBRE_JUEGO[modoResp]}</span>
            {modoResp === "arrastrar" && cuentaJuego && (
              <ArrastrarContar cuenta={cuentaJuego} opciones={ej.opciones} intentos={intentos} acertada={acertada} bloqueado={verificando || fase !== "jugando"}
                onElegir={(i) => void elegir(i)} foto={itemDe(catalogo, mundo, ej.id, propias)} decir={(t) => void decir(t)} />
            )}
            {modoResp === "palabra" && huecoJuego && (
              <ArmaPalabra hueco={huecoJuego} opciones={ej.opciones} intentos={intentos} acertada={acertada} descartadas={descartadas}
                bloqueado={verificando || fase !== "jugando"} onElegir={(i) => void elegir(i)} decir={(t) => void decir(t)} />
            )}
            {modoResp === "atrapa" && (
              <AtrapaRespuesta opciones={ej.opciones} intentos={intentos} acertada={acertada} descartadas={descartadas}
                bloqueado={verificando || fase !== "jugando"} onElegir={(i) => void elegir(i)} mundo={mundo} />
            )}
            {acertada === null && (
              <button type="button" className="juego-cambiar" onClick={() => setSoloBotones(true)} data-testid="solo-botones">
                Prefiero responder con botones
              </button>
            )}
          </div>
        ) : (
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
        )}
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
              onAyuda={(t) => { ayudaAdulto(t); if (t !== "estrella") setSupervisando(false); }}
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

      {fiesta > 0 && acertada !== null && (
        <div className="esc-fiesta" aria-hidden="true" key={fiesta}>
          <div>{[0, 1, 2].map((k) => <Patito key={k} tam={k === 1 ? 84 : 64} />)}</div>
        </div>
      )}

      {avisoRacha && fase === "jugando" && (
        <div className="esc-racha" role="status" data-testid="aviso-racha"><Icono nombre="cohete" tam={18} /> ¡Racha de {avisoRacha}!</div>
      )}

      {premio && fase === "jugando" && (
        <div className="ss-premio" role="status" data-testid="premio"><Icono nombre="estrella" tam={18} relleno /> {premio}</div>
      )}

      {ofertaJuego && fase === "jugando" && (
        <div className="ss-flotante juego" role="status" data-testid="oferta-juego">
          <span className="ico-circ"><Icono nombre="corazon" tam={20} /></span>
          <span>¿Quieres un juego para descansar un momento?</span>
          <button className="boton pequeno" onClick={() => acciones.current.empezarPausa("sugerida", false, false, true)} data-testid="aceptar-calma">Respirar conmigo</button>
          <button className="boton pequeno" onClick={() => acciones.current.empezarPausa("sugerida", true)} data-testid="aceptar-juego">Un juego</button>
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
        <div className="ss-capa" role="dialog" aria-modal="true" aria-label={pausa.calma ? "Respirar con calma" : pausa.mover ? "Pausa para moverse" : pausa.juego ? "Juego para descansar" : "Pausa"} data-testid="pausa" ref={capaPausa} tabIndex={-1}>
          {pausa.calma ? (
            <Calma emocion={ultima?.emocion as string | null | undefined} rostro={ultima?.rostro} decir={(t) => void decir(t)} onListo={reanudar} />
          ) : pausa.mover ? (
            <Muevete ronda={S.rondasMovimiento} decir={(t) => void decir(t)} onListo={reanudar} />
          ) : pausa.juego ? (
            (() => {
              // Con fotos del mundo (o de «Mi casa»), el juego de la pausa es «Memoria del mundo»
              const fotos = mundo === "casa" ? propias : mundo ? catalogo?.temas[mundo]?.items ?? [] : [];
              return mundo && fotos.length >= 3
                ? <MemoriaMundo fotos={fotos} onTerminar={reanudar} decir={(t) => void decir(t)} color={colorMundo(mundo)} />
                : <MiniJuego onTerminar={reanudar} />;
            })()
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
