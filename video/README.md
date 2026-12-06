# NeuroBridge · videos de los mundos

Videos-historia de los 9 mundos (≈30 s, 1280×720, **con narración, música y efectos propios**), hechos con
[Remotion](https://www.remotion.dev). También se pregraba aquí la **voz premium** de la app.
Se ven en el **Cine de mundos** de la zona de juegos (`frontend/src/aprendizaje/CineMundos.tsx`), y
sirven también para la presentación del congreso.

Cada historia tiene 6 escenas (`src/HistoriaMundo.tsx`): **Había una vez** (portal y título letra por
letra), **el guía** (la mascota se presenta y mueve la boca al hablar), **los habitantes** (cada foto
aparece cuando se nombra), **el problema** (se oscurece y tiembla), **la misión** (estrellas que se
encienden) y **¡A jugar!** (chispas). La música baja cuando alguien habla; subtítulos tipo karaoke.
La versión anterior, sin sonido, sigue como `Mundo-<mundo>` (`VIDEO=viejo npm run render`).

Reutiliza el frontend, así que el video y la app se ven igual:

- mascotas: `frontend/src/aprendizaje/Mascota.tsx`
- decoraciones: `DecoMundo.tsx`
- cuentos: `cuentos.ts`
- datos de los mundos: `mundosDatos.ts`
- fotos: `catalogo.json`

## Cómo se hace (de cero)

```bash
# 1) Guion, desde los datos de la app (frontend/)
cd ../frontend && npx vite-node scripts/exportar-historias.ts && cd ../video
# 2) Narración (Supertonic 3), música compuesta por código y efectos  → public/audio, src/audio.json
python audio/generar_audio.py            # o: python audio/generar_audio.py oceano
# 3) Render + masterización del audio       → frontend/public/videos/mundos/<mundo>.mp4 y .jpg
npm run render     # incluye audio/masterizar.py: sube el audio a volumen de video normal (~-16 dB)
```

Si se vuelven a renderizar los videos, cambia `VERSION` en `frontend/src/aprendizaje/CineMundos.tsx`
para que el navegador no use los guardados.

```bash
```

Python necesita `numpy` y `onnxruntime` (`pip install -r voz/requirements.txt`). El modelo Supertonic
(≈400 MB) se descarga solo a `voz/modelo/` y no se sube a Git.

## Voz premium de la app

```bash
cd ../frontend && npx vite-node scripts/exportar-frases.ts && cd ../video   # frases fijas → voz/frases.json
python voz/pregrabar.py --muestras      # una frase con cada una de las 10 voces, en voz/muestras/
python voz/pregrabar.py --voz F1        # todas las frases → frontend/public/audio/voz/F1 (incremental)
```

Para cambiar de voz: pregrabar con otra (`--voz F3`) y cambiar `VOZ_PREMIUM` en
`frontend/src/audio/premium.ts`. Supertonic 3 usa la licencia OpenRAIL-M: uso libre, con
restricciones de uso dañino; es voz generada por IA.

## Comandos

```bash
cd video
npm install
npm run dev                      # Remotion Studio: ver y ajustar los videos
npm run render                   # renderiza los 9 videos y sus portadas
npm run render -- oceano espacio # solo algunos
```

`npm run render` copia las fotos (`preparar.mjs`) y escribe en `frontend/public/videos/mundos/`
un `<mundo>.mp4` (H.264) y un `<mundo>.jpg` (portada). Tarda unos minutos.

## Notas

- El frontend usa React 18 y este proyecto React 19; `webpack-override.ts` obliga a usar una sola
  copia de React al importar componentes del frontend.
- Animaciones solo con `useCurrentFrame()` e `interpolate()`/`spring()`: las animaciones CSS de la
  mascota se apagan con la clase `quieta`.
- Sin música ni voz: la app narra el video con su voz al reproducirlo.
- Las fotos son de dominio público (`docs/legal/creditos_imagenes.md`). Las mascotas las dibujó el equipo.
- Licencia de Remotion: gratis para equipos de hasta 3 personas (https://www.remotion.dev/docs/license).
