# Consentimiento para investigación · NeuroBridge

> **Borrador técnico, versión 2026-01** (permiso `investigacion`). Opcional. Debe validarlo un
> abogado y, antes de cualquier estudio, un comité de ética.

## Para qué

Para mejorar NeuroBridge: comprobar si los estilos de aprendizaje, los niveles y los avisos ayudan
de verdad, y ajustar sus umbrales con datos reales en lugar de suposiciones.

## Qué se usa

Solo números de las sesiones:

- actividad, nivel, estilo y cantidad de preguntas,
- aciertos, intentos, tiempos y pistas,
- atención media y emociones en porcentaje,
- pausas, adaptaciones y cambios de nivel.

## Cómo se protege

- El niño aparece con un **seudónimo** (HMAC con una clave secreta): no se puede volver al nombre.
- La edad va por **franjas** y las fechas por **semana**; la hora, por franja del día.
- **Nunca** salen el nombre, la condición, el correo, las notas ni imágenes (no existen imágenes guardadas).
- Si hay **menos de 3 familias** con este permiso, no se exporta nada, para que nadie sea reconocible.
- Cada descarga del dataset queda registrada.

Código: `backend/app/modules/admin/investigacion.py`.

## Qué no se hace

- No se venden ni se ceden los datos a terceros con fines comerciales.
- No se usan para publicidad.
- No se publican resultados que permitan reconocer a una familia.

## Retirar el permiso

En *Zona de padres → Permisos*, cuando quieras. Desde ese momento tus datos dejan de entrar en las
exportaciones nuevas. Lo ya exportado está seudonimizado y no se puede asociar a tu cuenta.

---

Acepto que los datos de las sesiones, seudonimizados, se usen para investigación como se describe arriba.

Fecha y versión: quedan registradas automáticamente al aceptar.
