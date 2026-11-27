# NeuroBridge

Demo para un congreso: apoyo emocional y académico para niños con TDAH/TEA, basado en la detección de atención y emociones por cámara. Todo corre en local.

## Stack
- **Backend** (`backend/`): FastAPI + PostgreSQL + Alembic.
  - SQL crudo con `text()`; esquemas pydantic v2 estrictos; tests con pytest.
  - Va en la migración 0011 (`pistas_ejercicio`).
- **Frontend** (`frontend/`): React + Vite + TypeScript.
  - Sistema de diseño en `src/tema.css` (se importa después de `styles.css`).
  - Íconos con el componente `Icono` (`src/marca/Iconos`). Nunca emojis.
- **Figma**: archivo «NeuroBridge · Sistema de diseño», con variables, estilos y el componente Botón sacados de `tema.css`.

## Roles y permisos
- Roles: `padre`, `especialista` y `admin`.
- La zona de padres se protege con PIN y el token `X-Zona-Padres`. Las dependencias son `padre` / `padre_con_zona` (`app/modules/zona.py`), `requiere_rol` y `usuario_actual`.
- Consentimientos: `consentimiento_vigente` (tipos `asistente_ia`, `llamadas`, `video_en_vivo`).
- El especialista solo ve a un niño si la familia le da acceso. El admin solo ve datos agregados.

## Cámara e IA (en el navegador)
- MediaPipe FaceLandmarker, con 478 puntos y 52 blendshapes, más un clasificador de emociones de 224×224 con EMA 0.4.
- **Nunca se guardan ni se envían imágenes del niño.**
- Archivos principales:
  - `src/ia/vision.ts`, `src/ia/useVision.ts`, `src/ia/monitor.ts`.
  - `src/emociones/filtroSenales.ts`: perfiles estandar/tdah/tea, frustración, cansancio (párpados y bostezos) y señal baja.
- Sensibilidad tranquila/equilibrada/atenta en `src/avisos/preferencias.ts`.
- Apoyo en niveles 0/1/2/3. Prioridad de las pistas: las del admin, luego las del banco y al final las automáticas (`backend/app/modules/apoyo`).
- Asistente: Gemini por REST (`asistente/proveedores.py`). Filtra las partes `thought` y las respuestas en inglés o cortadas.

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
