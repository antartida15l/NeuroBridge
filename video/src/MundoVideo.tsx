/**
 * Video de presentación de un mundo (14 s, 1280×720): Portal → ¿Quién vive aquí? → Tu misión → Cierre.
 * Se renderiza a frontend/public/videos/mundos/<mundo>.mp4 con `npm run render` y se ve en el
 * «Cine de mundos» de la zona de juegos. Sin audio: la app ya narra con voz.
 */
import { Easing, Img, interpolate, Series, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CUENTOS, misionDelVideo } from "../../frontend/src/aprendizaje/cuentos";
import { Escena, fondoMundo, GUIA, itemsDe, MascotaVideo, MUNDO_INFO, Particulas, type MundoId } from "./comun";

export const DURACION = { portal: 105, recorrido: 150, mision: 120, cierre: 45 };
export const TOTAL = DURACION.portal + DURACION.recorrido + DURACION.mision + DURACION.cierre;
export type Props = { mundo: MundoId };

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const suave = Easing.bezier(0.16, 1, 0.3, 1);

function Portal({ mundo }: Props) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const info = MUNDO_INFO[mundo];
  const abre = spring({ frame: f, fps, config: { damping: 14, mass: 0.8 } });
  return (
    <Escena duracion={DURACION.portal} fondo={fondoMundo(mundo)}>
      <Particulas mundo={mundo} />
      <div style={{ position: "absolute", left: 120, top: 150, width: 420, height: 420, borderRadius: "50%", overflow: "hidden", border: "14px solid #fff",
        boxShadow: "0 0 0 18px rgba(255,255,255,0.25), 0 0 90px 20px rgba(255,255,255,0.45)", scale: String(abre), rotate: `${interpolate(abre, [0, 1], [-40, 0])}deg` }}>
        <Img src={staticFile(itemsDe(mundo)[0].src)} style={{ width: "100%", height: "100%", objectFit: "cover", scale: String(interpolate(f, [0, DURACION.portal], [1.45, 1.05], clamp)) }} />
      </div>
      <div style={{ position: "absolute", left: 620, right: 80, top: 210, color: "#fff" }}>
        <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: 3, whiteSpace: "nowrap", textTransform: "uppercase", opacity: interpolate(f, [12, 26], [0, 0.9], clamp) }}>Bienvenidos al mundo</div>
        <div style={{ fontSize: 118, fontWeight: 900, lineHeight: 1.05, textShadow: "0 6px 24px rgba(0,0,0,0.25)",
          translate: `0px ${interpolate(f, [16, 40], [50, 0], { ...clamp, easing: suave })}px`, opacity: interpolate(f, [16, 30], [0, 1], clamp) }}>{info.nombre}</div>
        <div style={{ fontSize: 46, fontWeight: 700, marginTop: 14, opacity: interpolate(f, [34, 50], [0, 1], clamp),
          translate: `0px ${interpolate(f, [34, 56], [30, 0], { ...clamp, easing: suave })}px` }}>{info.frase}</div>
      </div>
    </Escena>
  );
}

function Recorrido({ mundo }: Props) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const items = itemsDe(mundo).slice(0, 5);
  return (
    <Escena duracion={DURACION.recorrido} fondo={fondoMundo(mundo, true)}>
      <Particulas mundo={mundo} opacidad={0.45} />
      <div style={{ position: "absolute", top: 70, width: "100%", textAlign: "center", fontSize: 84, fontWeight: 900, color: "#1d2440",
        opacity: interpolate(f, [0, 14], [0, 1], clamp) }}>¿Quién vive aquí?</div>
      <div style={{ position: "absolute", top: 230, left: 60, right: 60, display: "flex", justifyContent: "center", gap: 26 }}>
        {items.map((it, i) => {
          const s = spring({ frame: f - 10 - i * 12, fps, config: { damping: 13 } });
          const giro = (i % 2 ? 1 : -1) * (3 + i);
          return (
            <div key={it.clave} style={{ width: 210, padding: 12, background: "#fff", borderRadius: 22, boxShadow: "0 20px 40px rgba(0,0,0,0.22)", textAlign: "center",
              translate: `0px ${interpolate(s, [0, 1], [420, 0])}px`, rotate: `${interpolate(s, [0, 1], [giro * 5, giro])}deg`, opacity: interpolate(s, [0, 0.3], [0, 1], clamp) }}>
              <div style={{ width: "100%", aspectRatio: "1", borderRadius: 14, overflow: "hidden" }}>
                <Img src={staticFile(it.src)} style={{ width: "100%", height: "100%", objectFit: "cover", scale: String(interpolate(f, [0, DURACION.recorrido], [1.3, 1], clamp)) }} />
              </div>
              <div style={{ marginTop: 10, fontSize: 38, fontWeight: 800, color: MUNDO_INFO[mundo].color }}>{it.plural[0].toUpperCase() + it.plural.slice(1)}</div>
            </div>
          );
        })}
      </div>
    </Escena>
  );
}

/** Las dos primeras frases del cuento, con la mascota del mundo como compañera. */
export const mision = (m: MundoId) => misionDelVideo(m);

function Mision({ mundo }: Props) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const globo = spring({ frame: f - 12, fps, config: { damping: 14 } });
  return (
    <Escena duracion={DURACION.mision} fondo={fondoMundo(mundo)}>
      <Particulas mundo={mundo} opacidad={0.55} />
      <MascotaVideo mundo={mundo} tam={380} style={{ position: "absolute", left: 90, top: 190 }} />
      <div style={{ position: "absolute", left: 120, top: 560, width: 320, textAlign: "center", fontSize: 44, fontWeight: 900, color: "#fff" }}>{GUIA[mundo].nombre}</div>
      <div style={{ position: "absolute", left: 540, right: 80, top: 120, color: "#fff" }}>
        <span style={{ display: "inline-block", padding: "8px 22px", borderRadius: 999, border: "3px solid rgba(255,255,255,0.7)", background: "rgba(255,255,255,0.2)",
          fontSize: 34, fontWeight: 800, letterSpacing: 3 }}>TU MISIÓN</span>
        <div style={{ fontSize: 80, fontWeight: 900, lineHeight: 1.08, margin: "18px 0 26px", opacity: interpolate(f, [4, 18], [0, 1], clamp) }}>{CUENTOS[mundo].titulo}</div>
        <div style={{ background: "#fff", color: "#1d2440", borderRadius: "34px 34px 34px 8px", padding: "26px 32px", fontSize: 44, fontWeight: 700, lineHeight: 1.3,
          boxShadow: "0 20px 44px rgba(0,0,0,0.25)", scale: String(globo), transformOrigin: "0% 100%" }}>{mision(mundo)}</div>
      </div>
    </Escena>
  );
}

function Cierre({ mundo }: Props) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: f, fps, config: { damping: 12 } });
  return (
    <Escena duracion={DURACION.cierre} fondo={fondoMundo(mundo)}>
      <Particulas mundo={mundo} />
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#fff", gap: 12 }}>
        <MascotaVideo mundo={mundo} tam={200} estado="celebra" />
        <div style={{ fontSize: 96, fontWeight: 900, scale: String(s) }}>¡A jugar!</div>
        <div style={{ fontSize: 40, fontWeight: 700, opacity: 0.9 }}>NeuroBridge · Mundo {MUNDO_INFO[mundo].nombre}</div>
      </div>
    </Escena>
  );
}

export function MundoVideo({ mundo }: Props) {
  return (
    <Series>
      <Series.Sequence name="Portal" durationInFrames={DURACION.portal}><Portal mundo={mundo} /></Series.Sequence>
      <Series.Sequence name="Recorrido" durationInFrames={DURACION.recorrido}><Recorrido mundo={mundo} /></Series.Sequence>
      <Series.Sequence name="Misión" durationInFrames={DURACION.mision}><Mision mundo={mundo} /></Series.Sequence>
      <Series.Sequence name="Cierre" durationInFrames={DURACION.cierre}><Cierre mundo={mundo} /></Series.Sequence>
    </Series>
  );
}
