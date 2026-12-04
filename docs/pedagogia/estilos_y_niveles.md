# Estilos de aprendizaje y niveles

Especificación de lo que hace el sistema con cada estilo y cómo avanza el niño. El código está en
`frontend/src/aprendizaje` (escenas, modos y mundos) y `backend/app/modules/aprendizaje` y `dominio`.

> Los estilos son una forma práctica de presentar la misma pregunta. No son un diagnóstico ni una
> etiqueta del niño: el sistema compara resultados reales y la familia o el especialista deciden.

## 1. Los cinco estilos

| Estilo | Modo que ve el niño | Qué cambia en la sesión |
|---|---|---|
| **Visual** | «Mirar y descubrir» (ojo, azul) | Escena dibujada desde el inicio: grupos de patitos, peces, manzanas o globos; filas de 10 con números grandes; objetos con su color; pasos numerados de las historias. |
| **Auditivo** | «Escuchar» (audio, violeta) | La voz lee pregunta y opciones al aparecer; botón grande para repetir. Dibujos ocultos hasta que falle o los pida. Felicitaciones habladas, sin confeti. |
| **Lectura y escritura** | «Leer y escribir» (libro, amarillo) | La operación en palabras («¿Cuánto es tres más dos?»), números y palabras clave resaltados, campo para escribir la respuesta (acepta tildes y mayúsculas). |
| **Movimiento** | «Tocar y moverse» (jugar, turquesa) | Toca cada figura para contarla; en restas con globos, revienta los que se van; palmadas por sílaba; cada 3 preguntas, pausa de movimiento de 15 s (6 rondas de retos tranquilos que se pueden hacer sentado). |
| **Mixto** | «Un poco de todo» (chispa, coral) | Escenas visibles e invitación a tocar; voz si la familia la activó. Es el punto de partida recomendado. |

En la primera pregunta aparece un cartel con el modo de hoy (se puede cerrar). Así la sesión es
predecible, algo que ayuda sobre todo a niños con TEA.

### Adaptaciones durante la sesión (cualquier estilo)
- **Falla un intento** → aparece el dibujo si no se veía.
- **Falla dos seguidas** → las siguientes preguntas llegan con dibujos (`forzarVisual`).
- **Frustración detectada** → apoyo visual y sube el nivel de apoyo a 1.
- **Apoyo ≥ 1 y falla** → la pista llega sola (una vez por ejercicio).
- Cada adaptación queda en `kpi.aprendizaje.adaptaciones` y alimenta las conclusiones.

### Cómo se elige el estilo
1. **Al registrar**, una sugerencia según la condición declarada (`SUGERENCIA_POR_CONDICION`):
   TDAH → movimiento o visual; TEA → visual o lectura; dislexia → auditivo o visual;
   discalculia → movimiento o visual; resto → mixto.
2. **Con «que el sistema elija»** (`estilo_auto`), el motor (`adaptativo.py`) prueba hasta 3 estilos,
   2 sesiones cada uno, en el orden que suele ayudar a su perfil. Después se queda con el de mayor
   puntaje: `0,6 × aciertos + 0,3 × atención − 0,3 × malestar`. No usa lectura y escritura con
   menores de 6 años ni si la familia activó la lectura en voz alta.
3. **El especialista** puede dejar una nota con `estilo_sugerido`, que la familia lee en el historial.

### Cantidad de preguntas
Según la edad (5 a 10) y menos si se cansa: −1 si la última sesión quedó corta y −2 si pasó dos veces seguidas
(mínimo 4).

## 2. Niveles: el camino de mundos

Cada habilidad (sumas, restas, sílabas y lectura) tiene 3 niveles de dificultad que el niño ve como mundos:

| Nivel | Mundo | Ícono | Cuándo sube | Cuándo baja |
|---|---|---|---|---|
| 1 | Jardín | hoja | — | — |
| 2 | Montaña | sol | ≥ 8 respuestas en su nivel, > 75 % de aciertos en las últimas 10 y 2 aciertos seguidos | 2 fallos seguidos |
| 3 | Espacio | cohete | igual que arriba | igual que arriba |

- **Solo cuenta acertar al primer intento.** Si falla y después acierta, la nota lo reconoce, pero para
  el nivel no cuenta como dominado: así no sube de mundo sin manejar el tema.
- **Barra de progreso** (`estimador.progreso`): 40 % por practicar lo suficiente y 60 % por acertar.
  Sin todas las condiciones de subida (8 respuestas, más del 75 % y una racha de 2) se queda en un 90 %, así la barra nunca promete una subida que
  no va a ocurrir. En el Espacio muestra cuánto lo domina.
- **Al subir**: el mundo nuevo aparece con una animación, suena una estrella y la voz lo anuncia.
- **Al bajar**: nunca se dice «bajaste». El mensaje es «Hoy practicamos en el Jardín».
- Las frases de ánimo cambian según el progreso: «¡Ya casi llegas a la Montaña!», «¡Vas avanzando por el camino!».

## 3. Mundos, compañero y dificultad que se adapta

### Mundos con fotos reales
Hay 9 mundos: Océano, Granja, Frutas, Espacio, Dinosaurios, Vehículos, Selva, Héroes y Deportes. Cada
uno tiene 5 fotos reales de dominio público (NASA, NOAA y Wikimedia, entre otras), revisadas una a una
antes de usarlas con niños. Al empezar, el niño elige su mundo y las escenas para contar se arman con
esas fotos: «3 delfines + 2 delfines». No se usan personajes con marca (Disney, Marvel, anime) por
derechos de autor; los mundos recogen esos gustos con animales, vehículos, espacio y héroes reales.

### Compañero que crece
El niño elige una mascota animada, dibujada para NeuroBridge (perrito, gatito, conejo, panda, búho,
pingüino, zorro o tortuga), y le pone nombre. Respira y parpadea; salta y dice «¡Bien!» con cada
acierto, inclina la cabeza y dice «¡Tú puedes!» cuando falla, y celebra con las rachas. Con cada etapa
gana un accesorio: pañuelo (Explorador), insignia (Aventurero), capa (Héroe) y corona con brillo (Leyenda). El compañero gana energía con su esfuerzo (10 por acierto y 5 por sesión) y pasa por
5 etapas: Bebé (0), Explorador (100), Aventurero (300), Héroe (700) y Leyenda (1500). **Nunca baja.**
Durante la sesión salta de alegría con cada acierto y al final se muestra cuánto creció.

### Entrada al mundo y aspecto de la sesión
Al elegir un mundo se abre un portal con su color y su foto, suben sus decoraciones (burbujas,
estrellas, hojas…) y la mascota entra saltando. Dura unos 3 segundos y se salta con «¡A jugar!».
Durante la sesión el fondo lleva el color del mundo y sus decoraciones **quietas**: nada se mueve
mientras el niño piensa. La pregunta va en una tarjeta con el color del mundo y cambia según el estilo:
la escena primero (visual), un botón grande de escuchar con ondas (auditivo), una hoja de cuaderno
(lectura y escritura) o respuestas grandes que se hunden al tocar (movimiento). Una etiqueta arriba
recuerda el modo de hoy. Con «animaciones calmadas» o `prefers-reduced-motion`, todo queda quieto y la
entrada es un fundido corto.

### Película del mundo y Cine de mundos
La primera vez que el niño entra a un mundo ve una película corta (unos 11 s): el portal, «¿Quién vive
aquí?» con las fotos del mundo y «Tu misión», donde su mascota cuenta el cuento con voz y subtítulo.
Las siguientes veces solo ve la entrada corta. En la zona de juegos, el **Cine de mundos** muestra un
video de cada mundo permitido por la familia (sin sonido; la app lo presenta con su voz).

### Juegos para responder
La misma pregunta se puede responder jugando. Se valida igual que con los botones:

| Juego | Para qué preguntas | Cómo se juega |
|---|---|---|
| Arrastra y cuenta | Sumas y restas hasta 10 | Pone (suma) o saca (resta) objetos del mundo en la canasta y responde «¡Son N!» |
| Arma la palabra | «¿Con qué sílaba empieza/termina…?» | Lleva la sílaba al hueco de la palabra; al acertar, la palabra se arma entera |
| Atrapa la respuesta | Cualquiera | Las respuestas flotan despacio como burbujas, planetas o globos; se toca la correcta |
| Memoria del mundo | Pausas | Parejas de fotos del mundo, sin tiempo ni errores que cuenten |

Cuál toca depende del estilo y nunca del azar. En movimiento se juega siempre. En visual, una pregunta
sí y otra no. En mixto, por turnos. En auditivo y en lectura y escritura se usan los botones. Todo se
puede arrastrar o tocar (también con teclado), y «Prefiero responder con botones» vuelve a los botones
de siempre por el resto de la sesión. Con «animaciones calmadas», siempre botones.

### Dificultad dentro de la sesión
- **Le cuestan 2 seguidas** (no acierta o necesita 2 intentos o más) o **se detecta frustración** → las preguntas que faltan pasan a un nivel más sencillo.
- **Acierta 4 seguidas al primer intento** → las preguntas que faltan pasan a un nivel más retador
  («¡Ahora vienen retos especiales!»).
- Como mucho 3 cambios por sesión y al menos 3 preguntas entre un cambio y otro.
- Es temporal: el nivel que queda para las próximas sesiones lo decide el cierre (sección 2).
- Cada cambio, del momento o del cierre, queda en **Cambios de nivel** con su motivo en palabras,
  por ejemplo: «Restas: durante la sesión bajó de nivel 2 (Montaña) a nivel 1 (Jardín) porque falló
  varias seguidas. Acertó 3 de 7». Lo ven la familia y el especialista. **Al niño nunca se le dice que bajó.**

### Lo que decide la familia
Mundos permitidos, mundo fijo, compañero sí o no, animaciones calmadas (sin saltos ni confeti) y si la
dificultad se adapta durante la sesión.

## 3b. Capa de juego
- **Racha**: contador con cohete desde 2 aciertos; celebración a los 3, 5 y 8.
- **Colección del día**: cada acierto deja su figura (patito, pez, objeto) en la pantalla final.
- **Estrellas finales**: 3 con ≥ 80 % de aciertos, 2 con ≥ 50 % y 1 si lo intentó.
- **Estrellas de concentración**: premio por mantener la atención (cámara).

## 3c. Calma antes de seguir
Cuando se detecta frustración, o cuando el adulto envía «Respirar juntos», aparece una burbuja de
respiración guiada (inhalar 4 s y exhalar 5 s). Con cámara, vuelve a la pregunta cuando su cara se ve
tranquila 3 lecturas seguidas, tras al menos 2 respiraciones. Sin cámara, tras 3 respiraciones. El
niño siempre puede decir «Ya estoy bien». Nunca se le dice «estás enojado».

## 3d. Momento de oro
Con 3 sesiones o más, el historial sugiere la franja del día y la duración en que rinde mejor
(puntaje = 0,6 × aciertos + 0,4 × atención). Si su atención cae en un minuto concreto, no recomienda
sesiones más largas que eso. Indica la confianza según cuántas sesiones hay.

## 3e. Metas con recompensa
La familia pone hasta 3 metas a la vez (sesiones, aciertos o minutos en 3 a 30 días) con un premio que
sea una experiencia juntos. El niño ve su avance al terminar cada sesión y una celebración al cumplirla.

## 3f. Plan del especialista
Con acceso vigente, el especialista fija por actividad el estilo, el nivel máximo, las preguntas por
sesión, las sesiones por semana y una indicación (que se guarda cifrada). El sistema lo aplica solo al
abrir cada sesión: el plan manda sobre la elección automática. La familia lo ve y lo puede quitar.

## 3g. Informe para el colegio
Desde Aprendizaje, la familia genera un informe listo para imprimir o guardar en PDF. Elige qué
incluir (atención, emociones, cambios de nivel, notas del especialista). Nunca incluye la condición ni
imágenes.

## 3h. Álbum permanente
Cada acierto en un mundo de fotos le da la carta de esa foto. Las cartas no se pierden nunca y hay 45
para coleccionar. Pueden ser **doradas** (si la gana en una racha de 5 o más) o **brillantes** (con 3
o más estrellas de concentración). El servidor valida cada carta contra el catálogo y nunca acepta
más cartas que aciertos.

## 3i. Cuentos donde el niño es protagonista
Cada mundo tiene una misión, por ejemplo encender el faro del arrecife o llegar a Saturno. Cada acierto
avanza un paso del cuento y el final se celebra al terminar. El niño y su compañero son los
protagonistas. El cuento nunca retrocede.

## 3j. Mi casa (fotos propias)
La familia agrega hasta 8 fotos de sus cosas (mascota, juguetes). Se reducen y se guardan **solo en
ese dispositivo**, nunca en el servidor. Si el detector encuentra una cara en la foto, la rechaza.

## 3k. Ficha «Así aprende» y modo aula
La ficha reúne en una sola vista el estilo que mejor le funciona, el mejor momento, el mundo favorito,
qué le ayuda (dibujos, pistas, pausas…), las distracciones y el nivel por actividad. El modo aula
muestra al especialista, en un panel, a todos los niños cuya familia activó el monitoreo en vivo.
Aparecen primero los que necesitan atención.

## 4. Ayuda de un adulto durante la sesión
Además de hablarle (frases que se leen en voz alta), el adulto que lo acompaña puede:
- **Darle una pista**: aparece la siguiente pista del ejercicio.
- **Mostrar el dibujo**: abre la escena para ver y tocar.
- **Respirar juntos**: pausa con el juego de calma.
- **Pausa corta**: descanso breve; después sigue donde iba.
- **Mandar una estrella**: celebración con sonido (funciona incluso en pausa).

Puede hacerlo la familia desde el mismo equipo (panel con PIN) o a distancia con la cámara en vivo.
También puede hacerlo el especialista, si la familia activó su monitoreo en vivo.

## 5. Datos que se guardan para mejorar
Por sesión: actividad, nivel, estilo, adaptaciones, cada respuesta (acierto, intentos, tiempo, pistas),
atención media y minuto a minuto, emociones en porcentaje, distracciones (atención baja o fuera de
cámara), pausas, frustración, cansancio y momento del día. Con estos datos el historial saca
conclusiones como «se distrae unas 4 veces por sesión» o «le va mejor por la mañana». El motor
adaptativo elige el estilo y la cantidad de preguntas. Con permiso de la familia, alimentan el dataset
de investigación.

## 6. Niveles de apoyo (0 a 3)
0 = sin ayuda · 1 = práctica guiada (pista automática al fallar) · 2 = ejemplo parecido resuelto ·
3 = ejemplo completo. Las pistas salen del admin, luego del banco y al final se generan solas.

## 7. Accesibilidad
Objetivos táctiles de 44 px o más, sin desbordes a 375 px, `prefers-reduced-motion` apaga las animaciones
de escenas, mundos y carteles, y todas las escenas tienen texto alternativo y región `aria-live`.

## Ver también
- [`revision_contenido.md`](revision_contenido.md): cómo revisa un docente los ejercicios.
- [`revision_perfiles_internos.md`](revision_perfiles_internos.md): umbrales de la cámara por perfil.
- [`docs/decisiones/0005`](../decisiones/0005-reglas-explicables.md) y [`0007`](../decisiones/0007-niveles-como-mundos.md): por qué reglas explicables y por qué mundos.
