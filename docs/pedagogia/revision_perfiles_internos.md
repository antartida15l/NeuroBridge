# Revisión de los perfiles internos (estándar, TDAH y TEA)

Los perfiles cambian **cómo se interpreta la cámara**, no lo que se le pide al niño. Esta hoja reúne
todos los umbrales en un solo lugar para que un psicólogo o especialista los revise.

> Estado: los valores son una primera propuesta del equipo, probada solo con adultos frente a la
> cámara. **Ningún especialista los ha validado todavía.**

El perfil se pone solo según la condición que declara la familia al registrar al niño (o al cambiarla
después). Lo hace el backend, en `ninos/service.py` (`CAMARA_POR_CONDICION`):

| Condición declarada | Filtro de la cámara | Ritmo (perfil de apoyo) | Además |
|---|---|---|---|
| TDAH | TDAH | 10 min, pausa cada 5 | — |
| TEA | TEA | 15 min, pausa cada 10 | Animaciones calmadas |
| Dislexia | Estándar | 15 min, pausa cada 8 | — |
| Discalculia | Estándar | 15 min, pausa cada 8 | — |
| Ninguna, otra o prefiero no decirlo | Estándar | 15 min, pausa cada 10 | — |

**Varias condiciones a la vez** (por ejemplo TDAH y dislexia): la familia puede marcar más de una.
- Cámara: si está TEA, filtro TEA (el más prudente); si no y está TDAH, filtro TDAH; si no, estándar.
- Ritmo: el más corto de todas (TDAH + TEA → 10 min con pausa cada 5; TEA + dislexia → pausa cada 8).
- Animaciones calmadas si está TEA.
- Estilo sugerido: primero el que sirve para todas (TDAH + dislexia → visual).
«Ninguna» y «Prefiero no decirlo» no se combinan con otras. Se guarda cifrada como «tdah,dislexia»
(sin migración). Código: `normalizar`, `perfil_para` y `camara_para` en `ninos/service.py`, y
`ajustesDeVarias` en `frontend/src/avisos/condiciones.ts`.

La dislexia y la discalculia afectan la lectura y los números, no cómo mira ni cómo se expresa el
niño: por eso usan el filtro estándar y cambian el ritmo y el estilo sugerido. La familia ve todo esto
antes de crear el perfil y puede cambiar el filtro en *Zona de padres → Avisos*, donde se marca el
recomendado. Cambiar solo el nombre o la edad no toca el filtro.

## 1. Qué cambia cada perfil

Código: `frontend/src/emociones/filtroSenales.ts` y `frontend/src/avisos/preferencias.ts`.

| | Estándar | TDAH | TEA |
|---|---|---|---|
| Peso de la mirada de los ojos en la atención (`PESO_MIRADA`) | 0,5 | 0,3 | 0 (no cuenta) |
| Lecturas seguidas antes de avisar «mira la pantalla» | 2 | 3 | 2 |
| Lecturas seguidas antes de avisar «se fue» | 3 | 4 | 3 |
| La expresión puede decidir avisos (frustración) | Sí | Sí | **No** (se registra, pero no decide) |

**Por qué.** Un niño con TDAH a menudo se mueve y mira alrededor sin dejar de trabajar, así que la
mirada pesa menos y el sistema confirma una vez más. En TEA el contacto visual y la expresión pueden
ser distintos sin que signifiquen distracción ni malestar, así que no se usan para avisar.

## 2. Sensibilidad (se combina con el perfil)

| | Tranquila | Equilibrada (por defecto) | Atenta |
|---|---|---|---|
| Espera mínima entre avisos de voz | 90 s | 40 s | 15 s |
| Avisos como máximo por sesión | 3 | 6 | 12 |
| Lecturas para confirmar distracción / ausencia | 3 / 5 | 2 / 3 | 2 / 3 |
| Tiempo mínimo entre intervenciones | 90 s | 60 s | 30 s |

Con el perfil TDAH se suma una confirmación más a lo que diga la sensibilidad.

## 3. Umbrales comunes a todos los perfiles

| Regla | Valor | Dónde |
|---|---|---|
| Lecturas de la cámara | una cada 3 s | `useVision.ts` |
| Calibración personal (su «normal» pasa a ser el 100 %) | primeras 5 lecturas | `monitor.ts` |
| Zona muerta de giro de cabeza | 12° | `atencion.ts` |
| Confianza mínima para aceptar una expresión | 45 % (si no, «sin dato») | `UMBRAL_CONFIANZA` |
| Expresión estable | 2 de las últimas 3 lecturas | `filtroSenales.ts` |
| Frustración | expresión negativa estable **y** 2 errores recientes; como mucho una vez cada 2 min | `filtroSenales.ts` |
| Luz mínima | 0,12 (por debajo avisa «enciende una luz» y no hay avisos de distracción) | `LUZ_MINIMA` |
| Ojos cerrados | cierre de párpados > 0,7 reduce la atención a la mitad | `combinarAtencion` |
| Cansancio por párpados | cierre > 0,45 en 4 de las últimas 6 lecturas | `filtroSenales.ts` |
| Cansancio por bostezos | 2 bostezos en 3 minutos | `filtroSenales.ts` |
| Cansancio por tendencia | tras 6 min, atención de los últimos 2 min < 75 % de la del inicio | `filtroSenales.ts` |

## 3b. Ritmo de la sesión por perfil de apoyo

Aparte del perfil de la cámara, cada niño tiene un perfil de apoyo (tabla `perfiles_apoyo`, copia en
`backend/seeds/perfiles_apoyo.json`) que fija la duración y las pausas. Son valores provisionales:

| Perfil | Sesión (min) | Pausa cada (min) | Pausa (s) |
|---|---|---|---|
| general | 15 | 10 | 30 |
| tdah | 10 | 5 | 30 |
| tea | 15 | 10 | 30 |
| dislexia | 15 | 8 | 30 |
| discalculia | 15 | 8 | 30 |

Para cambiarlos hace falta una migración nueva que actualice la tabla, más el JSON y el test
`test_perfiles_apoyo_json_coincide_con_la_base`.

## 4. Lo que el sistema nunca hace

- Decir al niño cómo se siente («estás enojado»). Solo ofrece una pausa o un juego de calma.
- Diagnosticar ni sugerir una condición. Los informes hablan de observaciones.
- Castigar la distracción. Los avisos son recordatorios con voz amable y tienen un tope por sesión.
- Guardar o enviar imágenes. Solo viajan números.

## 5. Preguntas para el especialista

1. ¿Son razonables 3 s entre lecturas y 2–3 confirmaciones antes de avisar en niños de 5 a 10 años?
2. En TDAH, ¿conviene también un tope de avisos más bajo, o basta con la confirmación extra?
3. En TEA, ¿es correcto ignorar la mirada por completo, o debería pesar un poco con la familia de acuerdo?
4. La frustración exige cara negativa y errores. ¿Hay señales mejores que no dependan de la cara?
5. ¿El texto de los avisos de voz es adecuado? (están en `frontend/src/avisos/preferencias.ts`)
6. ¿Qué umbral de cansancio (bostezos, tendencia) es demasiado sensible en sesiones cortas?

## 6. Registro de la revisión

| Fecha | Especialista | Perfil revisado | Cambios propuestos | Aplicado en |
|---|---|---|---|---|
| — | — | — | — | Pendiente |

Al cambiar un valor, actualiza esta tabla, el código y el test que lo cubre (`frontend/src/**/*.test.ts`).
