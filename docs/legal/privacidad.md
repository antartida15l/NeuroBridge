# Política de privacidad · NeuroBridge

> **Borrador técnico, versión 2026-01.** Describe lo que el sistema hace hoy. Un abogado debe
> validarlo con la Ley 29733 de Protección de Datos Personales del Perú y su reglamento antes de
> usarlo con familias reales. Al cambiar el texto, sube la versión en
> `backend/app/modules/consentimientos/service.py` (`VERSIONES`) para que todos acepten de nuevo.

## 1. Quién trata los datos

NeuroBridge es un prototipo de investigación presentado en un congreso. Responsable: _[nombre,
dirección y correo de contacto, a completar]_.

## 2. Qué datos se recogen y para qué

| Dato | Para qué | Dónde se guarda |
|---|---|---|
| Correo, contraseña (con hash) y PIN (con hash) del adulto | Entrar y proteger la zona de padres | Servidor |
| Nombre o apodo y edad del niño | Personalizar las sesiones | Servidor |
| Condición declarada (TDAH, TEA u otra), opcional | Sugerir el estilo de aprendizaje inicial | Servidor, **cifrada** |
| Respuestas, aciertos, tiempos y pistas | Ajustar el nivel y mostrar el progreso | Servidor |
| Atención y emociones estimadas, en números | Avisos amables, pausas e informe para la familia | Servidor (solo con el permiso de cámara) |
| Notas de la familia y del especialista | Seguimiento | Servidor, **cifradas** |
| Fotos de «Mi casa» | Personalizar los ejercicios | **Solo en el navegador** de ese equipo |

**Imágenes de la cámara: nunca se guardan ni se envían.** La cámara se analiza dentro del navegador
y al servidor solo llegan números (por ejemplo, «atención 0,82»).

## 3. Con quién se comparten

- **Especialista**: solo si la familia le da acceso, con el alcance (resumen o completo) y los días
  que la familia elija. Cada consulta queda registrada y la familia la ve. El monitoreo en vivo está
  apagado por defecto.
- **Asistente con IA (Google Gemini)**: solo con el permiso `asistente_ia`. Se envía la pregunta y un
  resumen anónimo, **sin nombre, sin condición y sin correo**. Las preguntas sobre emergencias y
  diagnósticos nunca se envían.
- **Videollamadas (Jitsi)**: solo con el permiso `llamadas`. La sala tiene un nombre al azar y los
  participantes aparecen como «Familia» o «Especialista».
- **Investigación**: solo con el permiso `investigacion`. Ver [`consentimiento_investigacion.md`](consentimiento_investigacion.md).
- **Administrador**: solo ve datos agregados, nunca a un niño concreto.

No se venden datos ni se usan para publicidad.

## 4. Seguridad

Contraseñas y PIN con hash, condición cifrada con pgcrypto, notas cifradas con AES-256-GCM, sesiones
que caducan, zona de padres con PIN, familias aisladas entre sí, límite de peticiones y cabeceras de
seguridad. Detalle en [`docs/arquitectura.md`](../arquitectura.md).

## 5. Derechos de la familia (ARCO)

Desde *Zona de padres → Mi cuenta* el adulto puede:

- **Acceder y llevarse sus datos**: «Descargar mis datos» genera un archivo JSON (`GET /cuenta/exportar`).
- **Rectificar**: editar el perfil de cada niño.
- **Cancelar**: borrar el perfil de un niño o la cuenta entera (`DELETE /cuenta`, escribiendo ELIMINAR).
- **Oponerse**: retirar cualquier permiso en *Permisos*. La app sigue funcionando sin ellos.

Cada aceptación y cada retiro quedan registrados con fecha, hora y versión del texto.

## 6. Conservación

_[Plazo a definir con el abogado.]_ Mientras la cuenta exista. Al eliminarla se borran sus datos;
lo que ya se exportó para investigación no permite identificar a nadie.

## 7. Menores de edad

La cuenta la crea siempre un adulto responsable. El niño no tiene cuenta propia y juega dentro de la
cuenta de su familia.

## 8. Contacto

_[Correo del responsable y canal para reclamos ante la Autoridad Nacional de Protección de Datos Personales.]_
