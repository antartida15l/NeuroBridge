import { Composition, Folder } from "remotion";
import { MUNDO_IDS } from "../../frontend/src/aprendizaje/mundosDatos";
import { MundoVideo, TOTAL } from "./MundoVideo";
import { duracionTotal, FPS, HistoriaMundo } from "./HistoriaMundo";
import audioMeta from "./audio.json";

/**
 * Historia-<mundo>: video nuevo con narración, música y efectos (solo los mundos con audio generado).
 * Mundo-<mundo>: video anterior, sin sonido.
 */
export const RemotionRoot: React.FC = () => (
  <>
    <Folder name="Historias">
      {MUNDO_IDS.filter((m) => m in audioMeta).map((m) => (
        <Composition key={m} id={`Historia-${m}`} component={HistoriaMundo} width={1280} height={720} fps={FPS} durationInFrames={duracionTotal(m)} defaultProps={{ mundo: m }} />
      ))}
    </Folder>
    <Folder name="Mundos">
      {MUNDO_IDS.map((m) => (
        <Composition key={m} id={`Mundo-${m}`} component={MundoVideo} width={1280} height={720} fps={30} durationInFrames={TOTAL} defaultProps={{ mundo: m }} />
      ))}
    </Folder>
  </>
);
