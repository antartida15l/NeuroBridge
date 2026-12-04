# NeuroBridge · frontend

React 18 + Vite 5 + TypeScript. La IA de visión corre **en el navegador**: ninguna imagen sale del
equipo. Arranque completo (base, backend y frontend) en el [README principal](../README.md).

## Arranque

```bash
cd frontend
npm install                 # copia los WASM de MediaPipe y descarga el modelo de rostro (postinstall)
# copia a mano public/models/enet_b0_8_best_vgaf.onnx  (ver public/models/LEEME.txt)
cp .env.example .env        # VITE_API_URL=http://localhost:8000
npm run dev                 # http://localhost:5173   (?sinintro salta el video de la intro)
```

El backend tiene que estar corriendo en el puerto 8000. Usa `localhost` en el navegador (no
`127.0.0.1`): la cookie de refresco es `SameSite=Strict`.

**Con un solo origen** (túnel para el celular o pruebas): Vite reenvía `/api` al backend
(`BACKEND_URL`, por defecto `http://127.0.0.1:8000`). En Git Bash hay que evitar que convierta `/api`
en una ruta de Windows:

```bash
MSYS_NO_PATHCONV=1 VITE_API_URL=/api npm run dev
cloudflared tunnel --url http://localhost:5173     # la cámara del celular exige HTTPS
```

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm test` | Pruebas con Vitest (monitor, atención, preprocesado, filtro, niveles, álbum…) |
| `npm run build` | `tsc` + `vite build` + service worker que cachea los modelos de IA |
| `npm run preview` | Sirve el build con su propia CSP (como en producción) |
| `npm run preparar-ia` | Vuelve a copiar los WASM y el modelo de rostro |
| `npm run iconos` | Regenera los íconos de la PWA |

## Rutas

| Ruta | Quién | Qué |
|---|---|---|
| `/entrar` | todos | Iniciar sesión o crear cuenta (de padre) |
| `/` | familia | Elegir quién juega |
| `/jugar/:ninoId` | familia | Elegir mundo y actividad |
| `/sesion/:ninoId?h=habilidad` | familia | Ejercicios, pausas, calma, cámara y ayudas del adulto |
| `/album/:ninoId` | familia | Álbum permanente de cartas |
| `/padres` | familia + PIN | Resumen, Perfiles, En vivo, Avisos, Aprendizaje (con metas, informe y cambios de nivel), Reporte, Audio, Ayuda, Especialistas, Permisos, Historial, Mi cuenta |
| `/especialista` | especialista | Niños compartidos: reporte, aprendizaje, plan, notas, conversación, llamadas, monitoreo y modo aula |
| `/laboratorio` | público | Prueba la cámara, el modelo y las reglas, sin backend |

El admin entra por `/` y ve su panel (datos agregados, cuentas, ejercicios y pistas).

## Carpetas de `src/`

| Carpeta | Contenido |
|---|---|
| `ia/` | Cámara y modelos: `vision.ts`, `useVision.ts`, `monitor.ts`, `atencion.ts`, `emociones.ts`, `ia.worker.ts` |
| `emociones/` | `filtroSenales.ts`: perfiles estándar/TDAH/TEA, frustración, cansancio y señal baja |
| `avisos/` | `preferencias.ts`: sensibilidad tranquila/equilibrada/atenta y textos de voz |
| `sesion/` | `PantallaSesion` y la lógica de la sesión del niño |
| `aprendizaje/` | Escenas, mundos (`mundos.ts`, `niveles.ts`, `ViajeNiveles.tsx`), compañero, `Calma.tsx`, cuentos, álbum y «Mi casa» (`miMundo.ts`) |
| `padres/` | Zona de padres: permisos, informe para el colegio, metas, mi cuenta |
| `especialista/` | Portal del especialista |
| `supervision/` | WebRTC para ver la cámara en vivo y mandar ayudas (`TipoAyuda` en `webrtc.ts`) |
| `admin/`, `apoyo/`, `asistente/`, `comunicacion/`, `reportes/` | Panel del admin, pistas, guía con IA, mensajes y citas, reportes |
| `marca/` | Logo, `Iconos` (el componente `Icono`) y aviso de demo |
| `tema.css` | Sistema de diseño; se importa después de `styles.css` |

## IA en el navegador

| Archivo | Función |
|---|---|
| `vision.ts` | MediaPipe FaceLandmarker (478 puntos, 52 blendshapes): pose de la cabeza, mirada, párpados, bostezo; recorta la cara a 224×224 |
| `atencion.ts` | Atención por la orientación de la cabeza (zona muerta de 12°) |
| `emociones.ts` | Preprocesado (ImageNet), softmax, suavizado EMA 0,4 y orden de clases |
| `ia.worker.ts` + `clasificador.ts` | Ejecutan el ONNX con onnxruntime-web (WASM) en un Web Worker |
| `monitor.ts` | Reglas de intervención (calibración de 5 lecturas, confirmaciones, tiempo entre avisos) |
| `useVision.ts` | Abre la cámara y emite una lectura cada 3 s |

Solo se envían números y etiquetas; el servidor rechaza cualquier otro campo. Sin el permiso de
cámara la sesión funciona igual, sin detección. Umbrales por perfil:
[`docs/pedagogia/revision_perfiles_internos.md`](../docs/pedagogia/revision_perfiles_internos.md).

## Voz natural (gratuita y sin internet)

La app lee en voz alta con **Piper**, generado en el propio navegador (`src/audio/piper.worker.ts`):

| Voz | Calidad | Licencia |
|---|---|---|
| Clara (`es_MX-claude-high`) | Alta | Apache 2.0 |
| Aldo (`es_MX-ald-medium`) | Media, más rápida | Unlicense (dominio público) |

`npm install` las descarga una sola vez (unos 63 MB cada una) a `public/models/voces/`, y el fonetizador
espeak-ng a `public/piper/`. Para volver a prepararlas: `npm run preparar-ia`. La familia elige la voz
en **Zona de padres → Audio** («Probar voz»). Si la voz natural no está o falla, se usa la voz del
navegador. El texto, que puede llevar el nombre del niño, nunca sale del equipo.

## Privacidad

- Los tokens viven solo en memoria (no en `localStorage`); el de refresco es una cookie `httpOnly`.
- La condición declarada se escribe al crear el perfil y nunca se muestra en las pantallas del niño.
- La zona de padres exige PIN; su token dura 5 minutos y se pierde al recargar.
- Las fotos de «Mi casa» se guardan solo en este navegador; si tienen una cara, se rechazan.

## Diseño

- Sin desbordes a 375 px ni a 1280 px; objetivos táctiles de 44 px o más.
- `prefers-reduced-motion` apaga las animaciones de escenas, mundos y carteles.
- Íconos con `Icono` (`src/marca/Iconos`), nunca emojis.
- El sistema de diseño también está en Figma («NeuroBridge · Sistema de diseño»).

## Pendiente

- Cuantizar el modelo a INT8 (16 MB → ~4 MB). Ver [`ml/README.md`](../ml/README.md).
- Evaluar el modelo por edad y con expresiones atípicas antes de abrirlo al público.
- Textos legales validados por un abogado (Ley 29733). Borradores en [`docs/legal/`](../docs/legal/).
