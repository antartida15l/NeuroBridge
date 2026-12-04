# NeuroBridge · Guion de la demo (5 minutos)

Demo **en local**, con datos inventados (familia demo: Luis, Sofía y Mateo).
Capturas de cada paso: [`docs/presentacion/capturas/`](../presentacion/capturas/) · Presentación: [`docs/presentacion/index.html`](../presentacion/index.html)

| Cuenta | Correo | Contraseña | PIN |
|---|---|---|---|
| Familia | `demo.padre@example.com` | `Demo-NeuroBridge-1` | `1234` |
| Especialista | `demo.especialista@example.com` | `Demo-NeuroBridge-1` | — |
| Admin | `demo.admin@example.com` | `Demo-NeuroBridge-1` | — |

Cómo organizar un perfil de Chrome por rol (padre + niño, especialista, admin): [`PREPARAR_DEMO.md`](PREPARAR_DEMO.md).

---

## Antes de exponer (15 minutos antes)

1. **Base de datos:** `docker compose up -d db`
2. **Terminal nueva** (Git Bash). Si tu Windows tiene la variable `DATABASE_URL` con `localhost`, el backend se cuelga:
   ```bash
   unset DATABASE_URL DATABASE_URL_TEST
   ```
3. **Demo lista** (borra la anterior, carga 6 semanas de historial, conversación y videollamada):
   ```bash
   cd backend
   python -m app.scripts.demo --cita-en 20
   ```
   Si algo falla, primero: `python -m app.scripts.demo --revisar` (dice qué falta, sin tocar nada).
4. **Backend:** `uvicorn app.main:app --reload`
5. **Frontend** (otra terminal): `cd frontend && npm run dev`
6. **Chrome** → `http://localhost:5173`:
   - Candado de la barra de direcciones → **Cámara: Permitir**. Si no, en *Zona de padres → Permisos* saldrá «Bloqueado».
   - Sube el volumen (el video de la intro y la lectura en voz alta tienen sonido).
   - Zoom al 100 % y pantalla completa (`F11`).
7. Si quedó una sesión abierta: menú de la cuenta → **Cerrar sesión**.

> Para repetir la demo entre una exposición y otra: vuelve a correr el paso 3 (tarda ~20 s).

---

## El guion, minuto a minuto

### 0:00 – 0:30 · Presentación
| Haz | Di |
|---|---|
| Abre `http://localhost:5173`. Corre el video de la intro (o **Saltar intro**). Aparece la bienvenida con la red de partículas. | «Niños con TDAH o TEA aprenden mejor con apoyo a su ritmo. NeuroBridge adapta los ejercicios, cuida la atención con la cámara **sin guardar imágenes**, y acompaña a la familia.» |
| Pulsa **Empezar**. | |

### 0:30 – 1:00 · Seguridad desde la puerta
| Haz | Di |
|---|---|
| Pestaña **Crear cuenta**. Correo `familia.nueva@ejemplo.pe`, contraseña `luna2026`. | «La contraseña se revisa en vivo: mayúscula, número, símbolo, que no sea conocida ni contenga el correo. El servidor aplica la misma regla.» |
| Cambia a `Luna-Verde.2026` → «Muy segura». **No pulses Crear cuenta.** | |
| Pulsa **Aviso importante (disclaimer)** → pestaña **Evaluación profesional** → **Entendido**. | «Es un prototipo: no diagnostica. Docentes, psicólogos, abogados y ciberseguridad lo revisarán; está en camino, nada está validado todavía.» |

### 1:00 – 1:30 · Entrar como familia
| Haz | Di |
|---|---|
| Pestaña **Entrar** → cuenta de la familia. | |
| Ventana **Antes de empezar**: marca la casilla → **Continuar**. | «Cada persona que entra confirma que es una demo.» |
| *Antes de empezar, tú decides*: **Guía con IA → Sí, acepto** → **Guardar y empezar**. | «Cada permiso dice qué hace y qué NO hace. Funciona aunque digas que no.» |

### 1:30 – 2:45 · El niño juega
| Haz | Di |
|---|---|
| **Preparar cámara** (si aparece) → **Luis** → **Sumas**. | «Pantalla tranquila a propósito: nada se mueve mientras piensa.» |
| Toca el **altavoz** junto a la pregunta. | «Lee en voz alta para quien aún no lee.» |
| **Dame una pista** → responde la correcta. | «Las pistas suben de nivel: primero una idea, luego un ejemplo resuelto.» |
| Toca el **candado** de arriba → PIN `1234`. | «Solo el adulto ve la atención y la expresión estimadas, en números. La imagen nunca sale del navegador.» |
| **Terminar** → **Sí, terminar**. | |

### 2:45 – 3:45 · La familia acompaña
| Haz | Di |
|---|---|
| **Zona de padres** → PIN `1234`. | «La zona de adultos va con PIN y se cierra sola.» |
| **Reporte** → Luis → cambia a **90 días**. | «Aciertos, nota, dominio por habilidad, atención media y observaciones. Siempre con el aviso de que no es un diagnóstico.» |
| **Avisos** → muestra Estándar / TDAH / TEA. | «El perfil cambia cómo se interpreta la cámara, no al niño.» |
| **Permisos** → baja a *Permisos de este navegador*. | «Cámara, micrófono y notificaciones, con su estado real y cómo desbloquearlos.» |

### 3:45 – 4:30 · El especialista
| Haz | Di |
|---|---|
| Menú de la cuenta → **Cerrar sesión** → entra como especialista (vuelve a salir el aviso: márcalo). | |
| Luis → **Reporte** (solo lectura) → **Conversación** → **Llamadas**. | «El especialista ve solo lo que la familia compartió y por un tiempo. Cada consulta queda registrada.» |
| Señala **Unirme** (no lo abras si no hay internet). | «La videollamada es en una sala privada; no se graba y no se envían nombres reales.» |

### 4:30 – 5:00 · Cierre
«Tres ideas: **aprende a su ritmo**, **la familia decide** y **ninguna imagen del niño sale del equipo**. Siguiente paso: la revisión de profesionales antes de probarlo con familias reales.»

---

## Extras, si sobra tiempo o hay preguntas

| Qué | Dónde | Idea clave |
|---|---|---|
| Mundos con fotos reales y compañero | Al elegir actividad, el niño elige su mundo | 9 mundos con fotos de dominio público, sin personajes con marca. El compañero crece y nunca baja |
| Dificultad que se adapta en plena sesión | Durante la sesión; luego *Zona de padres → Aprendizaje → Cambios de nivel* | Cada cambio queda con su motivo en palabras. Al niño nunca se le dice que bajó |
| Calma guiada | Al detectarse frustración o con la ayuda «Respirar» | Respiración 4 s / 5 s; nunca le dice «estás enojado» |
| Álbum permanente | `http://localhost:5173/album/<id de Luis>` o al terminar la sesión | Las cartas nunca se pierden y el servidor no acepta más cartas que aciertos |
| Momento de oro y ficha «Así aprende» | *Zona de padres → Aprendizaje* | La hora y la duración en que mejor rinde, con su nivel de confianza |
| Metas con recompensa | *Zona de padres → Aprendizaje* | El premio es una experiencia juntos, no una compra |
| Informe para el colegio | *Zona de padres → Aprendizaje* | La familia elige qué incluir; nunca la condición ni imágenes |
| Plan del especialista y modo aula | Portal del especialista | El plan manda sobre la elección automática y la familia lo puede quitar |

Detalle de cada función: [`docs/pedagogia/estilos_y_niveles.md`](../pedagogia/estilos_y_niveles.md).

---

## Plan B

| Si pasa esto | Haz esto |
|---|---|
| La cámara no funciona o está bloqueada | **Jugar sin cámara esta vez** y sigue el guion; muestra el aviso de desbloqueo en *Permisos*. |
| No hay internet | Todo funciona en local. La guía con IA responde con la guía escrita; no uses *Continuar con Google* ni *Unirme*. |
| El login se queda en «Un momento…» | La terminal tiene otro `DATABASE_URL`: ciérrala, abre otra, `unset DATABASE_URL DATABASE_URL_TEST` y arranca de nuevo el backend. |
| La página quedó rara | Recarga con `?sinintro` al final de la dirección para saltar la intro. |
| Quieres empezar de cero | `python -m app.scripts.demo --cita-en 20` y recarga. |
