# NeuroBridge · videos de los mundos

Videos de presentación de los 9 mundos (14 s, 1280×720, sin audio), hechos con [Remotion](https://www.remotion.dev).
Se ven en el **Cine de mundos** de la zona de juegos (`frontend/src/aprendizaje/CineMundos.tsx`), y
sirven también para la presentación del congreso.

Cada video tiene 4 escenas: **Portal** (el mundo y su frase), **¿Quién vive aquí?** (sus 5 fotos),
**Tu misión** (la mascota cuenta el cuento) y **¡A jugar!**.

Reutiliza el frontend, así que el video y la app se ven igual:

- mascotas: `frontend/src/aprendizaje/Mascota.tsx`
- decoraciones: `DecoMundo.tsx`
- cuentos: `cuentos.ts`
- datos de los mundos: `mundosDatos.ts`
- fotos: `catalogo.json`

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
