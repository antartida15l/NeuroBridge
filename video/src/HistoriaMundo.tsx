/**
 * Video-historia de un mundo (≈35 s, 1280×720) con narración, música y efectos propios:
 *   1. Apertura   «Había una vez, en el mundo…»      portal + título letra por letra + campana
 *   2. Guía       la mascota del mundo se presenta   entra de un salto y mueve la boca al hablar
 *   3. Habitantes desfile de fotos                   cada foto aparece cuando se nombra (pop)
 *   4. Problema   algo salió mal                     se oscurece, tiembla, la mascota se preocupa
 *   5. Misión     la mascota pide ayuda              estrellas que se encienden una a una
 *   6. Final      «¡Vamos! ¡A jugar!»                explosión de chispas
 * La duración de cada escena sale de su narración (src/audio.json, audio/generar_audio.py).
 * Todo se anima con el número de cuadro (useCurrentFrame), nada con CSS.
 */
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import Mascota, { type EstadoMascota } from "../../frontend/src/aprendizaje/Mascota";
import audioMeta from "./audio.json";
import historias from "../historias.json";
import { FUENTE, MUNDO_INFO, Particulas, type MundoId } from "./comun";

type Escena = { id: string; voz: string; texto: string; fotos?: { src: string; nombre: string }[] };
type Historia = { nombre: string; color: string; titulo: string; guia: { animal: string; nombre: string; etapa: number }; escenas: Escena[] };
type Meta = { escenas: Record<string, { duracion: number; boca: number[] }>; total: number };

export const FPS = 30;
const AIRE = 1.2;      // segundos de escena después de la narración
const INICIO_VOZ = 8;  // la narración empieza a los 8 cuadros de cada escena
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const suave = Easing.bezier(0.16, 1, 0.3, 1);

const H = historias as Record<string, Historia>;
const M = audioMeta as Record<string, Meta>;

/** Cuadros de cada escena (narración + aire) y su comienzo. */
export function linea(m: MundoId) {
  let desde = 0;
  return H[m].escenas.map((e) => {
    const dur = Math.ceil(((M[m]?.escenas[e.id]?.duracion ?? 2) + AIRE) * FPS) + (e.id === "final" ? FPS : 0);
    const r = { escena: e, desde, dur };
    desde += dur;
    return r;
  });
}
export const duracionTotal = (m: MundoId) => linea(m).reduce((s, x) => s + x.dur, 0);

/** Volumen de la voz en este cuadro (0 a 1): la mascota abre la boca. */
function useBoca(m: MundoId, id: string): number {
  const f = useCurrentFrame() - INICIO_VOZ;
  const b = M[m]?.escenas[id]?.boca ?? [];
  return f >= 0 && f < b.length ? b[f] : 0;
}

/** Fondo con profundidad: degradado del mundo, manchas de luz que flotan y decoraciones. */
function Fondo({ m, oscuro = 0 }: { m: MundoId; oscuro?: number }) {
  const f = useCurrentFrame();
  const c = MUNDO_INFO[m].color;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 35%, color-mix(in srgb, ${c} 45%, #fff) 0%, ${c} 55%, color-mix(in srgb, ${c} 65%, #000) 100%)` }} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} style={{ position: "absolute", width: 260 + i * 60, height: 260 + i * 60, borderRadius: "50%", filter: "blur(40px)",
          background: i % 2 ? "rgba(255,255,255,0.18)" : `color-mix(in srgb, ${c} 50%, #fff)`, opacity: 0.35,
          left: `${(i * 23 + Math.sin((f + i * 40) / 90) * 6) % 100}%`, top: `${(i * 37 + Math.cos((f + i * 30) / 80) * 8) % 90}%`,
          translate: "-50% -50%" }} />
      ))}
      <Particulas mundo={m} opacidad={0.75} />
      <AbsoluteFill style={{ background: "#0b0f24", opacity: oscuro }} />
    </AbsoluteFill>
  );
}

/** Subtítulos tipo karaoke: cada palabra se enciende a su turno. */
function Subtitulo({ texto, duracion }: { texto: string; duracion: number }) {
  const f = useCurrentFrame() - INICIO_VOZ;
  const palabras = texto.split(/\s+/);
  const largo = palabras.reduce((s, p) => s + p.length + 1, 0);
  let acum = 0;
  return (
    <div style={{ position: "absolute", left: 120, right: 120, bottom: 40, display: "flex", justifyContent: "center" }}>
      <div style={{ padding: "14px 26px", borderRadius: 26, background: "rgba(10,14,36,0.6)", backdropFilter: "blur(6px)", fontFamily: FUENTE,
        fontSize: 40, fontWeight: 800, lineHeight: 1.3, textAlign: "center", color: "rgba(255,255,255,0.55)",
        opacity: interpolate(f, [-8, 2], [0, 1], clamp) }}>
        {palabras.map((p, i) => {
          const empieza = (acum / largo) * duracion * FPS;
          acum += p.length + 1;
          const on = f >= empieza;
          return <span key={i} style={{ color: on ? "#fff" : undefined, textShadow: on ? "0 0 18px rgba(255,255,255,0.45)" : undefined }}>{p} </span>;
        })}
      </div>
    </div>
  );
}

/** Cámara: acercamiento lento y un poco de giro durante toda la escena. */
function Camara({ dur, children, temblor = 0 }: { dur: number; children: ReactNode; temblor?: number }) {
  const f = useCurrentFrame();
  const tx = temblor ? Math.sin(f * 1.9) * temblor * interpolate(f, [0, 20, 45], [1, 1, 0], clamp) : 0;
  return (
    <AbsoluteFill style={{ scale: String(interpolate(f, [0, dur], [1, 1.07])), rotate: `${interpolate(f, [0, dur], [-0.6, 0.6])}deg`, translate: `${tx}px ${tx * 0.6}px` }}>
      {children}
    </AbsoluteFill>
  );
}

function Guia({ m, tam, estado = "quieto", boca, style }: { m: MundoId; tam: number; estado?: EstadoMascota; boca?: number; style?: CSSProperties }) {
  const g = H[m].guia;
  return <div style={style}><Mascota animal={g.animal} etapa={g.etapa} estado={estado} tam={tam} boca={boca} className="quieta" /></div>;
}

// ---------- Escenas ----------
function Apertura({ m, dur, texto, voz }: { m: MundoId; dur: number; texto: string; voz: number }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const abre = spring({ frame: f - 4, fps, config: { damping: 13 } });
  const nombre = MUNDO_INFO[m].nombre;
  return (
    <AbsoluteFill>
      <Fondo m={m} oscuro={interpolate(f, [0, 30], [0.7, 0], clamp)} />
      <Camara dur={dur}>
        <div style={{ position: "absolute", left: "50%", top: 240, width: 300, height: 300, translate: "-50% -50%", borderRadius: "50%", overflow: "hidden",
          border: "12px solid #fff", boxShadow: "0 0 0 20px rgba(255,255,255,0.22), 0 0 120px 30px rgba(255,255,255,0.5)",
          scale: String(abre), rotate: `${interpolate(abre, [0, 1], [-90, 0])}deg` }}>
          <Img src={staticFile(H[m].escenas[2].fotos![0].src)} style={{ width: "100%", height: "100%", objectFit: "cover", scale: String(interpolate(f, [0, dur], [1.5, 1.05], clamp)) }} />
        </div>
        <div style={{ position: "absolute", top: 400, width: "100%", textAlign: "center", fontFamily: FUENTE, fontSize: 104, fontWeight: 900, color: "#fff",
          textShadow: "0 8px 30px rgba(0,0,0,0.3)", letterSpacing: 2 }}>
          {[...nombre].map((l, i) => {
            const s = spring({ frame: f - 18 - i * 3, fps, config: { damping: 9, mass: 0.6 } });
            return <span key={i} style={{ display: "inline-block", scale: String(s), translate: `0px ${interpolate(s, [0, 1], [60, 0])}px` }}>{l}</span>;
          })}
        </div>
      </Camara>
      <Subtitulo texto={texto} duracion={voz} />
    </AbsoluteFill>
  );
}

function Presentacion({ m, dur, texto, voz }: { m: MundoId; dur: number; texto: string; voz: number }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const salto = spring({ frame: f - 2, fps, config: { damping: 9, mass: 0.8 } });
  const boca = useBoca(m, "guia");
  return (
    <AbsoluteFill>
      <Fondo m={m} />
      <Camara dur={dur}>
        <Guia m={m} tam={380} estado={f < 20 ? "celebra" : "quieto"} boca={boca}
          style={{ position: "absolute", left: "50%", top: 120, translate: `-50% ${interpolate(salto, [0, 1], [520, 0])}px`,
            rotate: `${Math.sin(f / 9) * 3}deg` }} />
        <div style={{ position: "absolute", left: "50%", top: 28, translate: `-50% 0`, padding: "10px 28px", borderRadius: 999, background: "#fff",
          fontFamily: FUENTE, fontSize: 46, fontWeight: 900, color: MUNDO_INFO[m].color, boxShadow: "0 12px 30px rgba(0,0,0,0.2)",
          scale: String(spring({ frame: f - 14, fps, config: { damping: 12 } })) }}>{H[m].guia.nombre}</div>
      </Camara>
      <Subtitulo texto={texto} duracion={voz} />
    </AbsoluteFill>
  );
}

function Habitantes({ m, dur, escena, voz }: { m: MundoId; dur: number; escena: Escena; voz: number }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fotos = (escena.fotos ?? []).slice(0, 5);
  const paso = Math.max(10, Math.floor((voz * FPS) / Math.max(3, fotos.length)));
  return (
    <AbsoluteFill>
      <Fondo m={m} />
      <Camara dur={dur}>
        <div style={{ position: "absolute", top: 90, left: 40, right: 40, display: "flex", justifyContent: "center", gap: 22 }}>
          {fotos.map((p, i) => {
            const inicio = INICIO_VOZ + i * paso;
            const s = spring({ frame: f - inicio, fps, config: { damping: 10, mass: 0.7 } });
            const rebote = Math.sin(Math.max(0, f - inicio) / 6) * 6 * Math.exp(-Math.max(0, f - inicio) / 40);
            const giro = (i % 2 ? 1 : -1) * (4 + i);
            return (
              <div key={p.src} style={{ width: 200, padding: 10, background: "#fff", borderRadius: 24, textAlign: "center", boxShadow: "0 22px 44px rgba(0,0,0,0.25)",
                scale: String(s), translate: `0px ${interpolate(s, [0, 1], [300, 0]) + rebote}px`, rotate: `${interpolate(s, [0, 1], [giro * 6, giro])}deg` }}>
                <div style={{ aspectRatio: "1", borderRadius: 16, overflow: "hidden" }}>
                  <Img src={staticFile(p.src)} style={{ width: "100%", height: "100%", objectFit: "cover", scale: String(interpolate(f, [inicio, inicio + 90], [1.3, 1], clamp)) }} />
                </div>
                <div style={{ fontFamily: FUENTE, marginTop: 8, fontSize: 32, fontWeight: 900, color: MUNDO_INFO[m].color }}>{p.nombre[0].toUpperCase() + p.nombre.slice(1)}</div>
              </div>
            );
          })}
        </div>
        <Guia m={m} tam={190} estado="feliz" style={{ position: "absolute", left: 40, top: 430, rotate: `${Math.sin(f / 8) * 6}deg` }} />
      </Camara>
      {fotos.map((p, i) => <Sequence key={p.src} from={INICIO_VOZ + i * paso} durationInFrames={20} layout="none"><Audio src={staticFile("audio/sfx/pop.mp3")} volume={0.6} /></Sequence>)}
      <Subtitulo texto={escena.texto} duracion={voz} />
    </AbsoluteFill>
  );
}

function Problema({ m, dur, texto, voz }: { m: MundoId; dur: number; texto: string; voz: number }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill>
      <Fondo m={m} oscuro={interpolate(f, [0, 15], [0, 0.5], clamp)} />
      <Camara dur={dur} temblor={14}>
        <div style={{ position: "absolute", left: "50%", top: 120, translate: "-50% 0", width: 200, height: 200, borderRadius: "50%", background: "#ffcf3f",
          display: "grid", placeItems: "center", fontFamily: FUENTE, fontSize: 150, fontWeight: 900, color: "#7a3d00",
          boxShadow: `0 0 0 ${16 + Math.sin(f / 4) * 8}px rgba(255,207,63,0.3)`, scale: String(spring({ frame: f, fps, config: { damping: 8 } })) }}>!</div>
        <Guia m={m} tam={260} estado="animo" style={{ position: "absolute", left: "50%", top: 300, translate: "-50% 0", rotate: `${Math.sin(f / 5) * 4}deg` }} />
      </Camara>
      <AbsoluteFill style={{ boxShadow: `inset 0 0 ${160 + Math.sin(f / 6) * 40}px rgba(200,40,40,0.45)` }} />
      <Subtitulo texto={texto} duracion={voz} />
    </AbsoluteFill>
  );
}

function Mision({ m, dur, texto, voz }: { m: MundoId; dur: number; texto: string; voz: number }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const boca = useBoca(m, "mision");
  return (
    <AbsoluteFill>
      <Fondo m={m} oscuro={interpolate(f, [0, 20], [0.5, 0], clamp)} />
      <Camara dur={dur}>
        <Guia m={m} tam={340} boca={boca} style={{ position: "absolute", left: 80, top: 130, translate: `0 ${Math.abs(Math.sin(f / 7)) * -14}px` }} />
        <div style={{ position: "absolute", left: 500, right: 70, top: 120, fontFamily: FUENTE, color: "#fff" }}>
          <div style={{ display: "inline-block", padding: "8px 22px", borderRadius: 999, border: "3px solid rgba(255,255,255,0.7)", background: "rgba(255,255,255,0.2)",
            fontSize: 32, fontWeight: 900, letterSpacing: 3 }}>TU MISIÓN</div>
          <div style={{ fontSize: 80, fontWeight: 900, lineHeight: 1.05, margin: "16px 0 28px", textShadow: "0 6px 24px rgba(0,0,0,0.25)",
            translate: `0 ${interpolate(f, [4, 24], [40, 0], { ...clamp, easing: suave })}px`, opacity: interpolate(f, [4, 18], [0, 1], clamp) }}>{H[m].titulo}</div>
          <div style={{ display: "flex", gap: 18 }}>
            {[0, 1, 2, 3, 4].map((i) => {
              const on = spring({ frame: f - 25 - i * 9, fps, config: { damping: 10 } });
              return (
                <svg key={i} viewBox="0 0 24 24" width={84} height={84} style={{ scale: String(0.6 + on * 0.4), filter: on > 0.5 ? "drop-shadow(0 0 16px rgba(255,220,80,0.9))" : undefined }}>
                  <path d="M12 2l2.9 6.2 6.8.8-5 4.6 1.3 6.7L12 17l-6 3.3 1.3-6.7-5-4.6 6.8-.8z" fill={on > 0.5 ? "#ffd84d" : "rgba(255,255,255,0.3)"} />
                </svg>
              );
            })}
          </div>
        </div>
      </Camara>
      <Subtitulo texto={texto} duracion={voz} />
    </AbsoluteFill>
  );
}

function Final({ m, dur }: { m: MundoId; dur: number; texto: string; voz: number }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: f - 4, fps, config: { damping: 7, mass: 0.7 } });
  return (
    <AbsoluteFill>
      <Fondo m={m} />
      <Camara dur={dur}>
        {Array.from({ length: 28 }, (_, i) => {
          const ang = (i / 28) * Math.PI * 2;
          const r = interpolate(f, [4, 40], [0, 560 + (i % 4) * 60], { ...clamp, easing: suave });
          return <div key={i} style={{ position: "absolute", left: 640 + Math.cos(ang) * r, top: 330 + Math.sin(ang) * r, width: 18, height: 18, borderRadius: i % 3 ? "50%" : 4,
            background: ["#ffd84d", "#ff7aa2", "#5fd1c4", "#ffffff"][i % 4], opacity: interpolate(f, [30, 60], [1, 0], clamp), rotate: `${f * 6}deg` }} />;
        })}
        <Guia m={m} tam={230} estado="celebra" style={{ position: "absolute", left: "50%", top: 60, translate: `-50% ${-Math.abs(Math.sin(f / 5)) * 30}px` }} />
        <div style={{ position: "absolute", top: 330, width: "100%", textAlign: "center", fontFamily: FUENTE, fontSize: 150, fontWeight: 900, color: "#fff",
          textShadow: "0 10px 40px rgba(0,0,0,0.3)", scale: String(s), rotate: `${Math.sin(f / 6) * 3}deg` }}>¡A jugar!</div>
        <div style={{ position: "absolute", top: 530, width: "100%", textAlign: "center", fontFamily: FUENTE, fontSize: 36, fontWeight: 700, color: "rgba(255,255,255,0.85)" }}>
          NeuroBridge · Mundo {MUNDO_INFO[m].nombre}
        </div>
      </Camara>
    </AbsoluteFill>
  );
}

export function HistoriaMundo({ mundo }: { mundo: MundoId }) {
  const partes = linea(mundo);
  const total = duracionTotal(mundo);
  // La música baja mientras alguien habla y sube en los silencios
  const hablando = (fr: number) => partes.some((p) => fr >= p.desde + INICIO_VOZ && fr < p.desde + INICIO_VOZ + (M[mundo]?.escenas[p.escena.id]?.duracion ?? 0) * FPS);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Audio src={staticFile(`audio/${mundo}/musica.mp3`)} volume={(fr) => interpolate(fr, [0, 15, total - 30, total], [0, 1, 1, 0], clamp) * (hablando(fr) ? 0.22 : 0.55)} />
      {partes.map(({ escena, desde, dur }) => {
        const voz = M[mundo]?.escenas[escena.id]?.duracion ?? 2;
        const props = { m: mundo, dur, texto: escena.texto, voz };
        return (
          <Sequence key={escena.id} from={desde} durationInFrames={dur} name={escena.id}>
            {escena.id === "apertura" && <Apertura {...props} />}
            {escena.id === "guia" && <Presentacion {...props} />}
            {escena.id === "habitantes" && <Habitantes m={mundo} dur={dur} escena={escena} voz={voz} />}
            {escena.id === "problema" && <Problema {...props} />}
            {escena.id === "mision" && <Mision {...props} />}
            {escena.id === "final" && <Final {...props} />}
            <Sequence from={INICIO_VOZ} layout="none"><Audio src={staticFile(`audio/${mundo}/${escena.id}.mp3`)} /></Sequence>
            {escena.id === "apertura" && <Audio src={staticFile("audio/sfx/campana.mp3")} volume={0.5} />}
            {escena.id !== "apertura" && <Audio src={staticFile("audio/sfx/whoosh.mp3")} volume={0.35} />}
            {escena.id === "problema" && <Audio src={staticFile("audio/sfx/golpe.mp3")} volume={0.5} />}
            {escena.id === "final" && <><Audio src={staticFile("audio/sfx/chispas.mp3")} volume={0.6} /><Audio src={staticFile("audio/sfx/golpe.mp3")} volume={0.4} /></>}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
