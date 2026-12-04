# Arquitectura de NeuroBridge

Apoyo emocional y académico para niños con TDAH o TEA. Todo corre en local: la cámara se procesa
en el navegador y el servidor solo recibe números (atención, emociones agregadas, respuestas).

```
┌──────────────────────── Navegador (React + Vite + TS) ────────────────────────┐
│ Cámara → MediaPipe FaceLandmarker (478 puntos, 52 blendshapes)                │
│        → clasificador de emociones 224×224 (ONNX, EMA 0.4)                    │
│        → filtroSenales (perfiles estándar/TDAH/TEA, frustración, cansancio)   │
│        → monitor de atención → avisos, pausas, apoyo y estilo de aprendizaje  │
│ Ninguna imagen sale de aquí. Solo viajan números por /api.                    │
└──────────────────────────────────┬────────────────────────────────────────────┘
                                   │ HTTPS (proxy /api de Vite, mismo origen)
┌──────────────────────────────────▼────────────────────────────────────────────┐
│ FastAPI: auth JWT · roles · límite de peticiones · cabeceras de seguridad     │
│ Módulos (backend/app/modules): ver la tabla más abajo                         │
└───────────────┬───────────────────────────────┬───────────────────────────────┘
                │ SQL crudo (text())            │ REST, sin nombre ni condición
        ┌───────▼────────┐              ┌───────▼────────┐
        │ PostgreSQL     │              │ Gemini (opcional, con consentimiento)
        │ Alembic 0001–17│              └────────────────┘
        └────────────────┘
```

## Módulos del backend

| Módulo | Responsabilidad | Quién lo usa |
|---|---|---|
| `cuentas` | Registro, inicio de sesión, Google, verificación de correo, recuperación, PIN | todos |
| `consentimientos` | `terminos`, `camara`, `investigacion`, `especialista`, `asistente_ia`, `llamadas`, `video_en_vivo`; versión y fecha de cada aceptación | padre |
| `ninos` | Perfil del niño; la condición se guarda cifrada con pgcrypto (`CONDICION_KEY`) | padre |
| `preferencias` | Sensibilidad de avisos, estilo de aprendizaje, `estilo_auto`, lectura en voz | padre |
| `contenido` | Banco de ejercicios: borrador → revisión docente → activo (auditado) | admin |
| `sesiones` | Abre la sesión, congela los ajustes, cierra con KPI y actualiza el dominio | padre |
| `dominio` | Nivel 1–3 por habilidad y progreso hacia el siguiente (`estimador.py`) | sistema |
| `atencion`, `emociones` | Resumen de atención y emociones por sesión (solo números) | sistema, padre |
| `apoyo`, `admin_apoyo`, `perfiles_apoyo` | Niveles de apoyo 0–3 y pistas (admin → banco → automáticas) | sistema, admin |
| `aprendizaje` | Historial, conclusiones por reglas, motor adaptativo (`adaptativo.py`), notas cifradas, momento de oro, ficha «Así aprende», álbum (`album.py`) | padre, especialista |
| `metas` | Metas con recompensa que pone la familia; el avance sale de las sesiones | padre |
| `planes` | Plan del especialista por actividad (estilo, `nivel_max`, preguntas); indicación cifrada; la familia lo puede quitar | especialista, padre |
| `asistente` | Guía para padres; Gemini por REST con filtros | padre |
| `reportes` | Informes de progreso | padre, especialista |
| `especialistas` | Acceso que da la familia (alcance `resumen`/`completo`, caduca) | padre, especialista |
| `supervision`, `video_vivo`, `comunicacion` | Supervisión en vivo, videollamada WebRTC, mensajes y citas | padre, especialista |
| `monitoreo` | Monitoreo en vivo del especialista: estado, avisos, cámara y ayudas, solo si la familia lo activa; modo aula (`/especialista/monitoreo/aula`) | especialista |
| `admin/investigacion` | Dataset con seudónimos para investigación y entrenamiento (consentimiento `investigacion`, mínimo 3 familias) | admin |
| `admin`, `gestion` | Panel con datos agregados, cuentas, ejercicios y pistas | admin |
| `operacion` | La familia descarga sus datos (`GET /cuenta/exportar`) o elimina su cuenta (`DELETE /cuenta`) | padre |

## Seguridad por capas

1. **Identidad.** JWT HS256 de 15 min + refresh de 30 días en cookie `HttpOnly`. Cada token lleva
   `token_version`: al cambiar la contraseña se invalidan todas las sesiones. La zona de padres usa un
   token aparte (`X-Zona-Padres`, 5 min) que se obtiene con el PIN; el PIN se bloquea tras varios fallos.
2. **Secretos.** Contraseñas y PIN con hash. Política de claves: 10–128 caracteres, sin claves
   comunes ni partes del correo (`core/claves.py`).
3. **Autorización.** `requiere_rol`, `padre_con_zona`, `usuario_actual`. Las familias están aisladas
   (cada consulta filtra por `padre_id`). El especialista necesita un acceso vigente dado por la
   familia; cada consulta suya queda en `auditoria_accesos`. El admin solo ve datos agregados.
4. **Datos en reposo.** Condición del niño: pgcrypto (`CONDICION_KEY`). Notas de aprendizaje e
   indicaciones del plan: AES-256-GCM en la aplicación (`core/crypto.py`, `CIFRADO_KEY` opcional),
   atadas al id del niño; la clave nunca viaja en una consulta SQL. Las fotos de «Mi casa» se guardan
   solo en el navegador.
5. **Transporte y navegador.** CORS cerrado a los orígenes del `.env`. Cabeceras en la API
   (`core/cabeceras.py`): CSP `default-src 'none'`, `X-Frame-Options: DENY`, `nosniff`,
   `no-referrer`, `Cache-Control: no-store`, `Permissions-Policy` y HSTS con HTTPS. El frontend
   compilado (`vite preview`) envía su propia CSP, que solo permite la cámara en el mismo origen.
6. **Abuso.** Límite de peticiones por IP (slowapi) en cuentas, asistente, aprendizaje, comunicación,
   supervisión, gestión, operación y admin.
7. **Monitoreo del especialista.** Está apagado por defecto. La familia lo activa acceso por acceso y
   lo apaga cuando quiera, y al apagarlo se corta cualquier video abierto. Cada vista y cada ayuda quedan
   en la auditoría de la familia.
8. **Investigación.** Solo entran las familias con el consentimiento `investigacion` vigente. Los
   identificadores son HMAC irreversibles, la edad va por franjas y las fechas por semana. Nunca salen
   nombre, condición, notas ni imágenes. Con menos de 3 familias no se exporta nada, y cada descarga
   queda registrada.
9. **Privacidad con IA.** Ni el nombre ni la condición del niño salen hacia Gemini o Jitsi. Las fotos
   al asistente están apagadas por defecto (`ASISTENTE_IMAGENES`). Sin consentimiento no hay IA.

## Flujo de una sesión

1. El padre abre la sesión → `sesiones` congela ajustes (habilidad, nivel, estilo, n.º de preguntas).
2. El navegador muestra el «modo de juego» del estilo y las escenas; la cámara alimenta el monitor.
3. Si hay frustración, cansancio o fallos seguidos, el frontend se adapta (dibujos, voz, pista, pausa,
   calma guiada) y lo anota en `adaptaciones`. Si la familia lo permite (`adaptar_en_sesion`), la
   dificultad cambia en plena sesión (`POST /sesiones/{id}/ajustar-nivel`, máximo 3 veces) y queda en
   `cambios_nivel` con su motivo. Un adulto puede mandar ayudas (pista, dibujo, pausa, respirar, estrella).
4. Al cerrar, el backend calcula KPI, actualiza el dominio (nivel y progreso), el compañero, las metas
   y el álbum (nunca más cartas que aciertos) y devuelve el avance.
5. El niño ve su camino de mundos; la familia ve el historial, las conclusiones y la próxima sesión.

Más detalle:
- Decisiones razonadas: [`docs/decisiones/`](decisiones/README.md).
- Estilos, niveles, mundos y álbum: [`docs/pedagogia/estilos_y_niveles.md`](pedagogia/estilos_y_niveles.md).
- Umbrales de la cámara por perfil: [`docs/pedagogia/revision_perfiles_internos.md`](pedagogia/revision_perfiles_internos.md).
- Privacidad y consentimientos: [`docs/legal/`](legal/privacidad.md).
