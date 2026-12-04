# Consentimiento para usar la cámara · NeuroBridge

> **Borrador técnico, versión 2026-01** (permiso `camara`). El texto corto que ve la familia está en
> `frontend/src/padres/textosConsentimiento.ts` y debe decir lo mismo que este documento.

## Qué hace la cámara

Mientras el niño juega, la cámara se analiza **dentro del navegador**, una vez cada 3 segundos, para
estimar:

- hacia dónde mira (orientación de la cabeza y de los ojos),
- su expresión (alegre, neutral, triste, enojado…),
- señales de cansancio (párpados pesados, bostezos) y si hay poca luz.

Con eso el sistema puede:

- recordarle con voz amable que vuelva a la pantalla,
- ofrecerle una pausa o un juego de respiración si parece frustrado o cansado,
- premiar su concentración con estrellas,
- mostrar a la familia, en la zona de padres, cómo fue la sesión.

## Qué NO hace

- **No guarda ni envía imágenes ni video.** Al servidor solo llegan números y etiquetas.
- No reconoce quién es el niño.
- No diagnostica ni le dice al niño cómo se siente.
- No graba sonido.

## Cámara en vivo (permiso aparte: `video_en_vivo`)

Si la familia lo activa, un adulto puede ver la cámara **en directo** desde otro equipo para
acompañar al niño, sin grabar. El niño ve el aviso «Tu familia te está acompañando». El monitoreo en
vivo de un especialista necesita, además, que la familia lo active en su acceso. Cada vista queda
registrada.

## Retirar el permiso

En *Zona de padres → Permisos*. Se aplica desde la próxima sesión. Sin cámara, las sesiones funcionan
igual, sin avisos ni estrellas de concentración.

---

Acepto que NeuroBridge use la cámara como se describe arriba.

Fecha y versión: quedan registradas automáticamente al aceptar.
