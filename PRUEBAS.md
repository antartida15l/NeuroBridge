# Pruebas con datos reales · 26/11/2026

Cuenta usada: la demo (`demo.padre@example.com` / `demo.especialista@example.com`, PIN de la demo).
Rama: `seguridad-y-accesibilidad`.

> Es un **registro con fecha**: refleja el estado del 26/11/2026. Lo agregado después (mundos de fotos,
> compañero, metas, plan del especialista, álbum, cuentos, «Mi casa», modo aula) se probó en el commit
> `9432d70` y no está en esta tabla. Lo que sigue en ⬜ todavía hay que probarlo con una persona real.

Leyenda: ✅ funcionó · ❌ falló · ⚠️ funciona con reparos · ⬜ pendiente (necesita a una persona frente a la cámara)

---

## 0. Arranque (encontrado al preparar las pruebas)

| | Resultado |
|---|---|
| ❌→✅ | **El backend no conectaba a PostgreSQL.** Al dejar Postgres solo en `127.0.0.1`, `localhost` probaba primero IPv6 (`::1`) y cada conexión perdía ~8 s, hasta agotar el pool. **Arreglo:** `DATABASE_URL` y `DATABASE_URL_TEST` usan `127.0.0.1` en `.env` y `.env.example`. |
| ⚠️ | **Tu terminal exporta las variables del `.env`** (con el `localhost` viejo) y esas tienen prioridad sobre el archivo. Cierra y vuelve a abrir la terminal (o `unset DATABASE_URL DATABASE_URL_TEST`) antes de arrancar el backend. |
| ✅ | `docker compose up -d db`: Postgres queda en `127.0.0.1:5433` (antes `0.0.0.0`, visible en la red del congreso). |

---

## 1. Cámara real

Lo verifiqué sin cámara: la sesión arranca, no se desborda y todos los botones miden ≥ 44 px (ver sección 5).
**La detección necesita una cara real**, así que no la puedo hacer yo. Pasos:

1. Entra con la cuenta demo → elige a un niño → **Preparar cámara** → acepta el permiso del navegador → elige **Sumas**.
2. En la sesión, toca el **candado** (Modo padres) y escribe el PIN: verás la expresión, la atención y la **bitácora**.
3. Haz cada prueba ~30 s y anota lo que diga la bitácora.

| Prueba | Qué hacer | Qué debería pasar | Resultado |
|---|---|---|---|
| Atención | Mirar la pantalla 30 s, luego girar la cabeza 15 s | La atención baja; aviso con voz «mirar la pantalla» (según sensibilidad) | ⬜ |
| Ausente | Salir del cuadro 15 s | «Se distrajo» / aviso de ausencia | ⬜ |
| Emociones | Sonreír; luego cara de enojo/tristeza sostenida + fallar 2–3 respuestas | La expresión cambia en el panel; con errores seguidos: «Parece frustrado/a» y oferta de juego | ⬜ |
| Cansancio: párpados | Entrecerrar los ojos varias veces durante ~1 min | «Párpados pesados varias veces: se le ofreció descansar» | ⬜ |
| Cansancio: bostezos | Bostezar 2–3 veces (boca bien abierta 2–3 s) | «Bostezó varias veces: se le ofreció descansar» | ⬜ |
| Poca luz | Apagar la luz del cuarto o poner una luz detrás de ti | «Está muy oscuro: enciende una luz frente a su cara» y **sin** avisos de distracción mientras esté oscuro | ⬜ |
| Privacidad | DevTools → Red, durante toda la sesión | Ninguna petición lleva imágenes: solo números (`/latido`, `/emociones`) | ⬜ |

Prueba los tres perfiles (estándar / TDAH / TEA) en **Zona de padres → Avisos** y la sensibilidad tranquila/equilibrada/atenta: cambian cuándo aparecen los avisos.

---

## 2. Asistente con Gemini

| | Resultado |
|---|---|
| ✅ | **Causa de la demora medida con tu clave:** el «pensamiento» interno de `gemini-3.6-flash` (650–760 tokens por respuesta). Con él: 6–8 s y picos de **47 s**. Sin él: **3,3–4,0 s**. |
| ✅ | **Arreglo 1** (la única línea tocada en `proveedores.py`, con tu permiso): `thinkingConfig: {thinkingBudget: 0}`. Respuestas en español, completas y correctas. Test que lo protege. |
| ❌→✅ | **Gemini sobrecargado (lado de Google, ~23:00):** 4 de 5 claves devolvieron `503` o se cortaron a los 25 s. Como `proveedores.py` prueba clave por clave, el padre esperó **138 s** para terminar recibiendo la guía escrita. **Arreglo 2** (en `service.py`, fuera de proveedores): si la IA no responde en **20 s** (`ASISTENTE_ESPERA_MAX_S`), se responde al instante con la guía escrita. Test nuevo. |
| ✅ | Indicador en el chat: «Pensando…» → «Preparando una respuesta para ti…» → «Está tardando un poco más…» con los segundos. El lector de pantalla oye una sola vez «La guía está escribiendo». |
| ✅ | Con «Luis se distrae…», a Gemini le llega «mi hijo o hija se distrae…» (test automático). |
| ✅ | Fotos: apagadas. Corregí el texto de Permisos, que todavía decía que las fotos se enviaban a Gemini. |
| ⚠️ | Si Gemini está caído el día de la demo, la guía igual responde (escrita) en ≤ 20 s. Antes de presentar, haz una pregunta de prueba. |

---

## 3. Reunión con especialista por Jitsi

| | Resultado |
|---|---|
| ✅ | Flujo por la API: el padre propone una cita de video → el especialista la confirma → los dos reciben el **mismo enlace**. |
| ✅ | El enlace es `https://meet.jit.si/neurobridge-<24 hex al azar>` con `displayName="Familia"` o `"Especialista"`. **No** lleva el nombre del niño ni correos. |
| ✅ | Jitsi abre la pantalla previa con el nombre «Familia». |
| ⬜ | **Entrar a la sala:** se quedó en «Configurando dispositivos…» esperando el permiso de micrófono/cámara de Chrome, que no acepto por ti. Pruébalo con dos equipos (o PC + celular): padre en uno, especialista en otro. |
| ⬜ | **Ojo con `meet.jit.si`:** a veces exige que el primero en entrar inicie sesión (Google/GitHub) como moderador. Comprueba si te lo pide; si pasa, inicia sesión tú como especialista antes de la demo. |
| ⬜ | Modos **audio** (debe entrar sin video) y **externa** (abre el enlace que pegaste). |

---

## 4. Cámara en vivo desde la Zona de padres

Necesita dos pantallas y una cámara real. Pasos:

1. **Equipo A (el niño):** sesión con cámara, como en la sección 1.
2. **Equipo B (el adulto)**, misma cuenta: Zona de padres → PIN → **En vivo** → **Ver cámara**.
3. En A debe aparecer «Tu familia te está acompañando».

| Prueba | Resultado |
|---|---|
| Se ve el video en B en menos de ~5 s | ⬜ |
| B manda una frase («¡Vas muy bien!») y A la muestra y la dice en voz alta | ⬜ |
| «Terminar» en B corta el video y en A desaparece el aviso | ⬜ |
| Sin el permiso «Cámara en vivo» el botón no aparece | ⬜ |
| Entre dos redes distintas (celular con datos): si no conecta, falta un servidor STUN/TURN (`WEBRTC_STUN` en `.env`) | ⬜ |

---

## 5. Celular (375 px) y PC (1280 px)

Medido cargando cada pantalla en un marco de ese ancho exacto: desborde horizontal y botones < 44 px.

| Pantalla | 375 px | 1280 px |
|---|---|---|
| Inicio («¿Quién va a jugar hoy?») | ✅ | ✅ |
| Elegir actividad | ✅ | ✅ |
| Sesión del niño | ✅ | ✅ |
| Zona de padres: PIN | ✅ | ✅ |
| Resumen, Perfiles, En vivo, Avisos, Audio, Especialistas, Permisos, Historial, Mi cuenta | ✅ | ✅ |
| Reporte | ✅ La tabla tiene scroll horizontal propio (a propósito) | ✅ |
| Ayuda (guía) | ✅ Las sugerencias se desplazan de lado (a propósito) | ✅ |

| | Encontrado y arreglado |
|---|---|
| ❌→✅ | Botones de menos de 44 px: logo (36), «Cambiar de jugador» (28) y menú de la cuenta (40). |
| ❌→✅ | El Historial mostraba «lectura silabas» (el id interno): ahora dice «Sílabas» (y «Restas»). |
| ⬜ | Probar en un **celular de verdad**: el teclado en pantalla con el PIN, girar el celular durante la sesión y la cámara frontal. |

---

## Cómo arrancar para repetir las pruebas

Sigue los pasos de **«Levantar el proyecto»** en el [README principal](README.md) (base, backend y
frontend en tres terminales) y abre `http://localhost:5173/?sinintro`.

Para probar en el celular, el celular y la PC deben estar en la misma red, y la cámara del navegador
exige HTTPS: usa un túnel (`cloudflared tunnel --url http://localhost:5173`) con el frontend en modo
de un solo origen (ver [`frontend/README.md`](frontend/README.md)).
