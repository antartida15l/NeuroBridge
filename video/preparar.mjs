// Copia las fotos de los mundos del frontend a public/ (Remotion las sirve con staticFile).
import { cpSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

const origen = path.resolve("../frontend/public/imagenes");
const destino = path.resolve("public/imagenes");
const cat = JSON.parse(readFileSync(path.join(origen, "catalogo.json"), "utf8"));
let n = 0;
for (const tema of Object.values(cat.temas)) {
  for (const it of tema.items) {
    const de = path.resolve("../frontend/public", it.src);
    const a = path.resolve("public", it.src);
    if (!existsSync(de)) continue;
    mkdirSync(path.dirname(a), { recursive: true });
    cpSync(de, a);
    n++;
  }
}
console.log(`Fotos copiadas: ${n} -> ${destino}`);
