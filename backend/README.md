# NeuroBridge · backend

FastAPI + PostgreSQL 16 + Alembic. SQL crudo con `text()` y esquemas pydantic v2 estrictos
(`extra="forbid"`). Arranque completo en el [README principal](../README.md).

## Comandos (desde `backend/`, con el venv activo)

```bash
source .venv/Scripts/activate
unset DATABASE_URL DATABASE_URL_TEST       # que manden las del .env

uvicorn app.main:app --reload              # API en http://localhost:8000 (Swagger en /docs)
alembic upgrade head                       # migraciones 0001 → 0017
pytest                                     # tests (la suite completa tarda ~16 min)
pytest tests/test_album_aula.py -q         # un archivo
```

Base de datos de test (una vez, o tras una migración nueva):
```bash
DATABASE_URL=$(grep ^DATABASE_URL_TEST ../.env | cut -d= -f2-) alembic upgrade head
```

## Scripts (`app/scripts`)

| Comando | Qué hace |
|---|---|
| `python -m app.scripts.demo` | Revisa, limpia y carga la demo (3 cuentas, 6 semanas de historial). `--revisar` solo revisa; `--cita-en 20` agenda una videollamada |
| `python -m app.scripts.limpiar_demo` | Borra la demo por completo |
| `python -m app.scripts.cargar_demo --activar-contenido` | Carga la demo en la base que diga `DATABASE_URL` (útil para la de test) |
| `python -m app.scripts.cuentas` | Lista los admins y cuántas cuentas hay de cada rol |
| `python -m app.scripts.cuentas clave EMAIL` | Cambia la contraseña de una cuenta |
| `python -m app.scripts.crear_admin` | Crea una cuenta de admin |
| `python -m app.scripts.diagnostico` | Comprueba base, migraciones, contenido y servicios |
| `python -m app.scripts.probar_gemini` | Prueba las claves de Gemini y mide el tiempo de respuesta |

## Estructura

| Ruta | Contenido |
|---|---|
| `app/main.py` | Crea la app, registra routers, CORS, cabeceras y límite de peticiones |
| `app/config.py` | Todas las variables del `.env` con sus valores por defecto |
| `app/core/` | `cabeceras.py` (CSP y demás), `crypto.py` (AES-GCM), `claves.py` (política de contraseñas), `rate_limit.py` |
| `app/deps.py`, `app/modules/zona.py` | `usuario_actual`, `requiere_rol`, `padre`, `padre_con_zona` |
| `app/modules/` | Un módulo por dominio (`router.py`, `service.py`, `schemas.py`). Tabla en [`docs/arquitectura.md`](../docs/arquitectura.md) |
| `migrations/versions/` | Migraciones Alembic 0001–0017 |
| `seeds/` | Bancos de ejercicios en JSON (entran como borrador; ver [`revision_contenido.md`](../docs/pedagogia/revision_contenido.md)) |
| `seeds/perfiles_apoyo.json` | Copia legible del catálogo de perfiles que carga la migración 0001 (un test comprueba que coinciden) |
| `tests/` | pytest, con aislamiento entre familias y permisos por rol |

## Migraciones

| N.º | Qué agrega |
|---|---|
| 0001 | Esquema inicial: usuarios, niños, sesiones, ejercicios, consentimientos |
| 0002 | Revisión de contenido (borrador → activo) |
| 0003 | `auditoria_accesos` |
| 0004 | Verificación de correo y Google |
| 0005 | Consentimiento de especialista y auditoría del admin |
| 0006 | Supervisión en vivo |
| 0007 | Asistente (guía para padres) |
| 0008 | Comunicación: mensajes y citas |
| 0009 | Video en vivo |
| 0010 | Avisos, emociones y niveles de apoyo |
| 0011 | Pistas por ejercicio |
| 0012 | Notas de aprendizaje |
| 0013 | Notas cifradas con AES-GCM |
| 0014 | Monitoreo en vivo del especialista |
| 0015 | Compañero y `cambios_nivel` |
| 0016 | Metas y planes del especialista |
| 0017 | Álbum permanente |

Para crear una nueva: `alembic revision -m "descripcion"`, renómbrala con el número siguiente
(`0018_...`) y súbela también en la base de test.
