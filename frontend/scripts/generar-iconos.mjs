// Genera los íconos de la app (PNG) sin dependencias: un cuadrado azul con una «N» blanca.
// Uso:  npm run iconos      (se ejecuta una sola vez; los archivos quedan en public/icons)
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const AZUL = [0x2f, 0x6f, 0xed], BLANCO = [255, 255, 255];

const crcTabla = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTabla[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const trozo = (tipo, datos) => {
  const t = Buffer.from(tipo), largo = Buffer.alloc(4), crc = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length);
  crc.writeUInt32BE(crc32(Buffer.concat([t, datos])));
  return Buffer.concat([largo, t, datos, crc]);
};
function png(ancho, alto, rgba) {
  const filas = Buffer.alloc((ancho * 4 + 1) * alto);
  for (let y = 0; y < alto; y++) {
    filas[y * (ancho * 4 + 1)] = 0;
    rgba.copy(filas, y * (ancho * 4 + 1) + 1, y * ancho * 4, (y + 1) * ancho * 4);
  }
  const cab = Buffer.alloc(13);
  cab.writeUInt32BE(ancho, 0); cab.writeUInt32BE(alto, 4); cab[8] = 8; cab[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo("IHDR", cab), trozo("IDAT", deflateSync(filas)), trozo("IEND", Buffer.alloc(0))]);
}

const distSegmento = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};

/** `redondeado`: esquinas redondas (íconos normales). Sin redondear = a sangre, para íconos «maskable» y de iOS. */
function icono(tam, { redondeado, margen }) {
  const buf = Buffer.alloc(tam * tam * 4), S = 3; // supermuestreo 3x3 para bordes suaves
  const m = tam * margen, a = tam - 2 * m, grosor = a * 0.17, radio = tam * 0.22;
  const x0 = m + a * 0.22, x1 = m + a * 0.78, y0 = m + a * 0.2, y1 = m + a * 0.8;
  for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) {
    let fondo = 0, letra = 0;
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const px = x + (sx + 0.5) / S, py = y + (sy + 0.5) / S;
      const dentro = !redondeado || (() => {
        const cx = Math.min(Math.max(px, radio), tam - radio), cy = Math.min(Math.max(py, radio), tam - radio);
        return Math.hypot(px - cx, py - cy) <= radio;
      })();
      if (!dentro) continue;
      fondo++;
      const d = Math.min(distSegmento(px, py, x0, y0, x0, y1), distSegmento(px, py, x1, y0, x1, y1), distSegmento(px, py, x0, y0, x1, y1));
      if (d <= grosor / 2) letra++;
    }
    const n = S * S, i = (y * tam + x) * 4, f = fondo / n, l = letra / n;
    for (let c = 0; c < 3; c++) buf[i + c] = Math.round(AZUL[c] * (1 - l / Math.max(f, 1e-9)) + BLANCO[c] * (l / Math.max(f, 1e-9)));
    buf[i + 3] = Math.round(255 * f);
  }
  return png(tam, tam, buf);
}

mkdirSync("public/icons", { recursive: true });
const salida = {
  "icon-192.png": icono(192, { redondeado: true, margen: 0.08 }),
  "icon-512.png": icono(512, { redondeado: true, margen: 0.08 }),
  "icon-maskable-512.png": icono(512, { redondeado: false, margen: 0.2 }), // zona segura para recortes circulares
  "apple-touch-icon.png": icono(180, { redondeado: false, margen: 0.12 }),
};
for (const [nombre, datos] of Object.entries(salida)) writeFileSync(`public/icons/${nombre}`, datos);
console.log("Íconos creados en public/icons:", Object.keys(salida).join(", "));