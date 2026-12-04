import { Composition, Folder } from "remotion";
import { MUNDO_IDS } from "../../frontend/src/aprendizaje/mundosDatos";
import { MundoVideo, TOTAL } from "./MundoVideo";

/** Un video por mundo: Mundo-oceano, Mundo-granja… (1280×720, 30 fps, 14 s). */
export const RemotionRoot: React.FC = () => (
  <Folder name="Mundos">
    {MUNDO_IDS.map((m) => (
      <Composition key={m} id={`Mundo-${m}`} component={MundoVideo} width={1280} height={720} fps={30} durationInFrames={TOTAL} defaultProps={{ mundo: m }} />
    ))}
  </Folder>
);
