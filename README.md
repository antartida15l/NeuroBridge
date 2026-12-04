# NeuroBridge

Apoyo emocional y académico para niños con TDAH o TEA. La cámara estima la atención y la expresión
**dentro del navegador**: ninguna imagen del niño se guarda ni se envía. Al servidor solo llegan números.

Es un prototipo para un congreso. **No diagnostica** y todavía no lo han validado docentes,
psicólogos ni abogados. Todo corre en local.

---

## Levantar el proyecto (Windows + Git Bash)

Necesitas Docker Desktop abierto, Python 3.11 y Node 18 o más reciente. Usa **tres terminales** de Git Bash.

### Primera vez

```bash
cd /c/proyectos/NeuroBridge
cp .env.example .env                       # rellena las claves (ver «Variables» abajo)

cd backend
python -m venv .venv
source .venv/Scripts/activate
pip install -r requirements.txt -r requirements-dev.txt

cd ../frontend
npm install                                # también descarga el modelo de rostro (postinstall)
cp .env.example .env                       # VITE_API_URL=http://localhost:8000
# Copia a mano public/models/enet_b0_8_best_vgaf.onnx (ver public/models/LEEME.txt)
```

### Cada vez

**Terminal 1 · base de datos y migraciones**
```bash
cd /c/proyectos/NeuroBridge
docker compose up -d db                    # PostgreSQL en 127.0.0.1:5433
cd backend
source .venv/Scripts/activate
unset DATABASE_URL DATABASE_URL_TEST       # importante: ver «Problemas comunes»
alembic upgrade head                       # deja la base en la última migración (0017)
python -m app.scripts.demo                 # opcional: carga la familia demo con 6 semanas de historial
```

**Terminal 2 · backend**
```bash
cd /c/proyectos/NeuroBridge/backend
source .venv/Scripts/activate
unset DATABASE_URL DATABASE_URL_TEST
uvicorn app.main:app --reload              # http://localhost:8000  (documentación: /docs)
```

**Terminal 3 · frontend**
```bash
cd /c/proyectos/NeuroBridge/frontend
npm run dev                                # http://localhost:5173   (?sinintro salta el video)
```

Entra con la cuenta demo: `demo.padre@example.com` / `Demo-NeuroBridge-1`, PIN `1234`.
Las demás cuentas están en [`docs/demo/GUION_DEMO.md`](docs/demo/GUION_DEMO.md).

Para comprobar que todo responde: `python -m app.scripts.diagnostico` (desde `backend/`).

### Problemas comunes

| Síntoma | Causa | Arreglo |
|---|---|---|
| El login se queda en «Un momento…» | Windows tiene una variable `DATABASE_URL` con `localhost`, que pisa el `.env` y cuelga la conexión | `unset DATABASE_URL DATABASE_URL_TEST` antes de arrancar el backend |
| «No se pudo conectar» | El backend no está corriendo o el puerto no es el 8000 | Revisa la terminal 2 |
| La sesión se cierra al recargar | Es a propósito: el token vive en memoria | Vuelve a entrar |
| Cookies que no se guardan | Mezclaste `localhost` y `127.0.0.1` | Usa siempre `localhost` en el navegador |
| La cámara aparece «Bloqueada» | Permiso del navegador | Candado de la barra → Cámara → Permitir |
| Probar en el celular | La cámara exige HTTPS | `cloudflared tunnel --url http://localhost:5173` |

---

## Estructura

| Carpeta | Qué hay |
|---|---|
| `backend/` | FastAPI + PostgreSQL + Alembic. Ver [`backend/README.md`](backend/README.md) |
| `frontend/` | React + Vite + TypeScript, con la IA de visión. Ver [`frontend/README.md`](frontend/README.md) |
| `ml/` | Scripts para evaluar y cuantizar el modelo de emociones. Ver [`ml/README.md`](ml/README.md) |
| `video/` | Videos de presentación de los mundos con Remotion (`npm run render`). Ver [`video/README.md`](video/README.md) |
| `ops/` | Extensiones de PostgreSQL (`postgres/init`), nginx para servir el build con HTTPS (`nginx/nginx.conf`) y respaldo cifrado (`backup/respaldo_cifrado.sh`) |
| `scripts/` | `imagenes_libres.py`: descarga las fotos de dominio público de los mundos |
| `docs/` | Documentación (índice abajo) |
| `poster_finesi/` | Póster y resumen para el congreso FINESI 2026 |
| `frontend_vieja/` | Versión anterior del frontend. No se usa; se conserva solo como referencia |
| `parche_*.py` | Parches de una etapa anterior, ya aplicados. No hace falta correrlos |

## Documentación

| Documento | Para qué sirve |
|---|---|
| [`docs/arquitectura.md`](docs/arquitectura.md) | Cómo encaja todo, módulos del backend y seguridad por capas |
| [`docs/decisiones/`](docs/decisiones/README.md) | Por qué se eligió cada cosa (ADR 0001–0007) |
| [`docs/pedagogia/estilos_y_niveles.md`](docs/pedagogia/estilos_y_niveles.md) | Estilos de aprendizaje, mundos, niveles, álbum, metas y plan del especialista |
| [`docs/pedagogia/revision_contenido.md`](docs/pedagogia/revision_contenido.md) | Cómo revisa un docente los ejercicios antes de activarlos |
| [`docs/pedagogia/revision_perfiles_internos.md`](docs/pedagogia/revision_perfiles_internos.md) | Umbrales de los perfiles estándar/TDAH/TEA para que los revise un especialista |
| [`docs/demo/PREPARAR_DEMO.md`](docs/demo/PREPARAR_DEMO.md) | Preparar las ventanas y las cuentas de la demo |
| [`docs/demo/GUION_DEMO.md`](docs/demo/GUION_DEMO.md) | Guion de 5 minutos y plan B |
| [`docs/presentacion/index.html`](docs/presentacion/index.html) | Presentación del congreso |
| [`docs/legal/`](docs/legal/) | Borradores de privacidad, términos y consentimientos; créditos de las imágenes |
| [`PRUEBAS.md`](PRUEBAS.md) | Registro de las pruebas con datos reales (26/11/2026) y lo que falta probar |

## Variables (`.env` en la raíz)

Las claves van **solo** en `.env`, que nunca se sube a Git. Las principales:

| Variable | Para qué |
|---|---|
| `POSTGRES_*`, `DATABASE_URL`, `DATABASE_URL_TEST` | Base de datos (usa `127.0.0.1:5433`, no `localhost`) |
| `CONDICION_KEY` | Cifra la condición del niño (pgcrypto) |
| `CIFRADO_KEY` | Opcional. Cifra las notas (AES-GCM); si falta, se deriva de `CONDICION_KEY` |
| `JWT_SECRET`, `JWT_ACCESS_MINUTES`, `JWT_REFRESH_DAYS` | Sesiones |
| `GEMINI_API_KEY` o `GEMINI_API_KEYS` | Opcional. Guía para padres con IA; sin ella responde la guía escrita |
| `ASISTENTE_PROVEEDOR` | `local` (solo guía escrita) o `gemini` (usa la IA si hay clave) |
| `ASISTENTE_ESPERA_MAX_S`, `ASISTENTE_IMAGENES` | Espera máxima de la IA (25 s) y fotos al asistente (apagadas) |
| `GOOGLE_CLIENT_ID` | Opcional. «Continuar con Google» |
| `EMAIL_MODO`, `SMTP_*` | Envío de correos (en local se muestran en la consola) |
| `JITSI_DOMINIO`, `WEBRTC_STUN` | Videollamadas y cámara en vivo |
| `RESPALDO_CLAVE`, `RESPALDO_DIAS` | Respaldo cifrado de la base |

`.env.example` trae todas, con sus valores por defecto (los mismos de `backend/app/config.py`).

## Respaldo de la base

```bash
bash ops/backup/respaldo_cifrado.sh                     # crea ops/backup/respaldos/neurobridge_FECHA.dump.gpg
bash ops/backup/respaldo_cifrado.sh verificar ARCHIVO   # comprueba que se descifra
bash ops/backup/respaldo_cifrado.sh restaurar ARCHIVO   # reemplaza la base (pide escribir RESTAURAR)
```

Necesita `RESPALDO_CLAVE` en el `.env`. Guarda aparte una copia del `.env`: sin `CONDICION_KEY` y
`CIFRADO_KEY` no se pueden leer la condición ni las notas de un respaldo.

## Reglas del proyecto

- **Nunca se guardan ni se envían imágenes del niño.**
- Ni el nombre del niño ni su condición salen hacia la IA (Gemini) o Jitsi.
- El especialista solo ve lo que la familia le comparte; el admin solo ve datos agregados.
- Sin desbordes a 375 px ni a 1280 px, objetivos táctiles de 44 px o más y `prefers-reduced-motion`.
- Íconos con el componente `Icono`, nunca emojis. Fotos solo de dominio público y revisadas a mano.
