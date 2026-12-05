// Renderiza los 9 videos de los mundos y sus portadas en frontend/public/videos/mundos/.
// Uso: npm run render            (todos)
//      npm run render -- oceano  (solo algunos)
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { mkdirSync } from "node:fs";
import path from "node:path";

const { webpackOverride } = await import("./webpack-override.ts").catch(() => import("./webpack-override.mjs"));
const salida = path.resolve("../frontend/public/videos/mundos");
mkdirSync(salida, { recursive: true });

const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), bundlerOverride: webpackOverride, rspack: true });
const todos = ["oceano", "granja", "frutas", "espacio", "dinos", "vehiculos", "selva", "heroes", "deportes"];
const pedidos = process.argv.slice(2).filter((a) => todos.includes(a));
for (const m of pedidos.length ? pedidos : todos) {
  const inputProps = { mundo: m };
  const id = process.env.VIDEO === "viejo" ? `Mundo-${m}` : `Historia-${m}`; // las historias con sonido son los videos nuevos
  const composition = await selectComposition({ serveUrl, id, inputProps });
  const t = Date.now();
  await renderMedia({ composition, serveUrl, codec: "h264", crf: 26, audioBitrate: "128k", inputProps, imageFormat: "jpeg", jpegQuality: 85,
    outputLocation: path.join(salida, `${m}.mp4`) });
  await renderStill({ composition, serveUrl, inputProps, frame: 60, imageFormat: "jpeg", jpegQuality: 82, scale: 0.5,
    output: path.join(salida, `${m}.jpg`) });
  console.log(`${m}: listo en ${((Date.now() - t) / 1000).toFixed(0)} s`);
}
