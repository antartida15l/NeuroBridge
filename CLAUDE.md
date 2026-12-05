# NeuroBridge

Demo para un congreso: apoyo emocional y académico para niños con TDAH/TEA, basado en la detección de atención y emociones por cámara. Todo corre en local.

## Stack
- **Backend** (`backend/`): FastAPI + PostgreSQL + Alembic.
  - SQL crudo con `text()`; esquemas pydantic v2 estrictos; tests con pytest.
  - Va en la migración 0017 (`album`).
  - Seguridad: `core/cabeceras.py` (CSP y demás cabeceras) y `core/crypto.py` (AES-GCM para las notas; `CIFRADO_KEY` es opcional).
- **Frontend** (`frontend/`): React + Vite + TypeScript.
  - Sistema de diseño en `src/tema.css` (se importa después de `styles.css`).
  - Íconos con el componente `Icono` (`src/marca/Iconos`). Nunca emojis.
- **Figma**: archivo «NeuroBridge · Sistema de diseño», con variables, estilos y el componente Botón sacados de `tema.css`.

## Roles y permisos
- Roles: `padre`, `especialista` y `admin`.
- La zona de padres se protege con PIN y el token `X-Zona-Padres`. Las dependencias son `padre` / `padre_con_zona` (`app/modules/zona.py`), `requiere_rol` y `usuario_actual`.
- Consentimientos: `consentimiento_vigente` (tipos `asistente_ia`, `llamadas`, `video_en_vivo`).
- El especialista solo ve a un niño si la familia le da acceso. El monitoreo en vivo (`monitoreo_vivo` en el acceso, módulo `monitoreo`) está apagado por defecto y lo activa la familia; cada vista y cada ayuda quedan en `auditoria_accesos`.
- El admin solo ve datos agregados. Tiene un dataset de investigación con seudónimos (`admin/investigacion.py`), solo con el consentimiento `investigacion` y un mínimo de 3 familias.
- Ayudas en vivo (`TipoAyuda` en `supervision/webrtc.ts`): pista, dibujo, pausa, respirar y estrella. Se mandan por el canal WebRTC y el niño las recibe en `ayudaAdulto` (`PantallaSesion`).

## Cámara e IA (en el navegador)
- MediaPipe FaceLandmarker, con 478 puntos y 52 blendshapes, más un clasificador de emociones de 224×224 con EMA 0.4.
- **Nunca se guardan ni se envían imágenes del niño.**
- Archivos principales:
  - `src/ia/vision.ts`, `src/ia/useVision.ts`, `src/ia/monitor.ts`.
  - `src/emociones/filtroSenales.ts`: perfiles estandar/tdah/tea, frustración, cansancio (párpados y bostezos) y señal baja. El perfil sale de la condición declarada (backend `ninos/service.py` `CAMARA_POR_CONDICION`; frontend `avisos/condiciones.ts`): TDAH→tdah, TEA→tea (+ animaciones calmadas), el resto→estandar. Se pueden declarar varias condiciones (`condiciones` en `POST/PATCH /ninos`): TEA manda en la cámara y se usa el ritmo más corto.
- Sensibilidad tranquila/equilibrada/atenta en `src/avisos/preferencias.ts`.
- Voz natural gratuita y local: Piper en el navegador (`src/audio/piper.worker.ts` + `piper.ts`, integrada en `voz.ts`). Voces es_MX «claude» (Apache 2.0) y «ald» (Unlicense) en `public/models/voces/`; fonetizador espeak-ng en `public/piper/` (los dos los deja `scripts/preparar-ia.mjs`). Si falla, usa la voz del navegador. El texto nunca sale del equipo.
- Voz premium pregrabada (Supertonic 3, OpenRAIL-M): 1.495 frases fijas (banco de ejercicios, pistas, felicitaciones, avisos, cuentos) en `public/audio/voz/F1/` (`audio/premium.ts`); lo demás lo dice Piper. El texto se normaliza antes de hablar (`audio/normalizar.ts`: «3 + 2 = ?» → «¿Cuánto es 3 más 2?»). Regenerar: `npx vite-node scripts/exportar-frases.ts` (frontend) y `python voz/pregrabar.py --voz F1` (video/).
- Aprendizaje (`src/aprendizaje`, `backend/app/modules/aprendizaje`): 5 estilos visual/auditivo/lectoescritura/movimiento/mixto (en preferencias, con `estilo_auto`), juegos para contar (patos, peces, manzanas, globos), rachas y colección, preguntas por edad (5/6/8/10) y desempeño, estilo sugerido por condición al registrar, motor adaptativo en `adaptativo.py`, historial con conclusiones por reglas y notas del especialista. Modos para el niño y niveles como mundos (Jardín, Montaña, Espacio) en `niveles.ts` y `ViajeNiveles.tsx`. Especificación en `docs/pedagogia/estilos_y_niveles.md`.
- Mundos con fotos reales de dominio público (9 mundos × 5 fotos) en `frontend/public/imagenes` (`catalogo.json`), obtenidas con `scripts/imagenes_libres.py`. Los 8 compañeros son mascotas animadas en SVG (`aprendizaje/Mascota.tsx` + `mascota.css`), con accesorios por etapa; la entrada al mundo es `EntradaMundo.tsx` (película de 3 escenas la primera vez por mundo y niño; después, entrada corta) y las decoraciones `DecoMundo.tsx` (quietas durante la sesión). Juegos para responder en `aprendizaje/juegos/` (arrastrar y contar, atrapa la respuesta, arma la palabra; `modoJuego.ts` los elige por estilo) y «Memoria del mundo» en las pausas. Videos MP4 de los mundos: historias con narración, música y efectos propios (proyecto Remotion `video/`, composición `HistoriaMundo.tsx`; guion `npx vite-node scripts/exportar-historias.ts`, audio `python audio/generar_audio.py`, render `npm run render` → `frontend/public/videos/mundos`), vistos en el «Cine de mundos» de `ElegirActividad` (cartelera que se reproduce sola) y a pantalla completa antes de cada práctica (`VideoMundo.tsx`; la voz lee la misión del video con `misionDelVideo`). `mundosDatos.ts` no depende de Vite para poder importarse desde `video/`. Revisar siempre las fotos a mano antes de usarlas. Nunca personajes con marca (Disney, Marvel, anime). Créditos en `docs/legal/creditos_imagenes.md`.
- La familia decide los mundos, el mundo fijo, el compañero, las animaciones calmadas y `adaptar_en_sesion`. La dificultad cambia en plena sesión (`POST /sesiones/{id}/ajustar-nivel`, máximo 3 veces) y cada cambio queda en `cambios_nivel` con su motivo.
- Metas con recompensa (`modules/metas`): las pone la familia con PIN y el avance se calcula de las sesiones. Plan del especialista (`modules/planes`): se aplica al congelar los ajustes (estilo, preguntas, `nivel_max`), la indicación va cifrada y la familia lo puede quitar. Momento de oro: `momento_oro()` en `aprendizaje/service.py`. Calma guiada: `aprendizaje/Calma.tsx`. Informe para el colegio: `padres/InformeColegio.tsx`.
- Álbum permanente (`aprendizaje/album.py`, `/album/:ninoId`): las cartas se validan contra `catalogo.json` y nunca hay más cartas que aciertos. Cuentos por mundo: `aprendizaje/cuentos.ts`. Ficha «Así aprende»: `ficha()` en `service.py`. Modo aula: `GET /especialista/monitoreo/aula`. «Mi casa»: `aprendizaje/miMundo.ts`, fotos propias guardadas solo en el navegador; las fotos con caras se rechazan con MediaPipe en modo IMAGE.
- Apoyo en niveles 0/1/2/3. Prioridad de las pistas: las del admin, luego las del banco y al final las automáticas (`backend/app/modules/apoyo`).
- Asistente: Gemini por REST (`asistente/proveedores.py`). Filtra las partes `thought` y las respuestas en inglés o cortadas. «¿Cómo le va?» (`progreso.py`) y «¿qué estilo le funciona?» (`perfil.py`) se responden sin IA, con datos reales (origen `datos`). `perfil.para_ia` le da a la IA el perfil anónimo (estilo medido, qué le ayuda, mejor momento, niveles, plan). `formato.limpiar` normaliza el Markdown y el chat lo pinta con `asistente/TextoGuia.tsx` (máximo 90 palabras y viñetas «- »).

## Reglas
- Las claves solo van en `.env`. Nunca hagas commit de `.env`.
- Ni el nombre del niño ni su condición salen hacia la IA o Jitsi.
- Diseño multiplataforma: sin desbordes a 375 px ni a 1280 px; objetivos táctiles de 44 px o más; respetar `prefers-reduced-motion`.
- La usuaria trabaja en Windows, en `C:\proyectos\NeuroBridge`, con Git Bash. Respóndele en español, breve y directo.

## Comandos útiles (desde `backend/`)
- Tests: `pytest`. Base de datos de test: `DATABASE_URL=$(grep ^DATABASE_URL_TEST ../.env | cut -d= -f2-) alembic upgrade head`.
- Demo: `python -m app.scripts.demo` (revisa, limpia, carga y prepara; `--revisar` solo revisa). Guion: `docs/demo/GUION_DEMO.md`; presentación: `docs/presentacion/index.html`.
- Cuentas: `python -m app.scripts.cuentas` (lista) y `python -m app.scripts.cuentas clave EMAIL` (cambia la contraseña).
- Diagnóstico: `python -m app.scripts.diagnostico`.
