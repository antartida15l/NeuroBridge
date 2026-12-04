# Revisión docente de los ejercicios

Ningún ejercicio llega a un niño sin que una persona lo revise. Esta guía explica el flujo y lo que
debe comprobar el docente que revisa.

> Estado: los bancos de la demo los activó el script `cargar_demo --activar-contenido` para poder
> presentar. **Todavía falta la revisión de un docente real** antes de usarlos con familias.

## 1. Flujo

```
JSON en backend/seeds  ──►  borrador (activo = false)  ──►  revisión  ──►  activo
                                  ▲                                          │
                                  └──────── nueva versión ◄── corrección ◄───┘
```

1. **Carga.** `python seeds/cargar.py` valida cada ejercicio con el esquema (`EjercicioIn`) y lo crea
   como **borrador**. Si el código ya existe, no lo toca.
2. **Revisión.** El docente revisa cada borrador con la lista de la sección 3.
3. **Activación.** El admin pulsa *Activar* en el panel (*Ejercicios*) o llama a
   `POST /contenido/ejercicios/{id}/activar`. Queda registrado quién lo revisó
   (`revisado_por`) y cuándo (`revisado_en`), y la acción entra en la auditoría del admin.
4. **Corrección.** Para cambiar un ejercicio activo se crea una versión nueva con el mismo código.
   Al activarla, la anterior se desactiva sola. Nunca se edita un ejercicio que ya se jugó, así el
   historial sigue siendo fiel.
5. **Retiro.** *Desactivar* lo saca del juego sin borrarlo.

Una habilidad sin ejercicios activos no aparece para jugar.

## 2. Qué hay hoy

| Habilidad | Nivel 1 | Nivel 2 | Nivel 3 | Archivos |
|---|---|---|---|---|
| Sumas (`matematica_suma`) | 26 | 26 | 26 | `ejercicios_matematica`, `banco_matematica`, `banco_extra` |
| Restas (`matematica_resta`) | 25 | 25 | 25 | `banco_matematica`, `banco_extra` |
| Sílabas (`lectura_silabas`) | 25 | 25 | 25 | `banco_silabas`, `banco_extra` |
| Comprensión (`lectura_comprension`) | 26 | 26 | 26 | `ejercicios_lectura`, `banco_comprension`, `banco_extra` |

306 ejercicios en total. El formato de cada uno:

```json
{"codigo": "suma-n1-001", "habilidad": "matematica_suma", "nivel": 1,
 "contenido": {"tipo": "opcion_multiple", "enunciado": "2 + 3 = ?", "opciones": ["4", "5", "6"], "correcta": 1}}
```

`correcta` es la posición de la opción correcta, empezando en 0. El servidor nunca la envía al navegador.

## 3. Lista de revisión

**Corrección**
- [ ] La respuesta marcada como correcta lo es, y es la única correcta.
- [ ] Las opciones incorrectas son errores típicos (por ejemplo, contar uno de más), no números al azar.

**Nivel y edad**
- [ ] Encaja en su nivel: Jardín (1), Montaña (2) o Espacio (3). Ver [`estilos_y_niveles.md`](estilos_y_niveles.md).
- [ ] Se entiende a los 5–6 años en nivel 1 sin ayuda de un adulto.
- [ ] En sumas y restas con escena, la cantidad cabe en la pantalla (como máximo 10 objetos por fila).

**Lenguaje**
- [ ] Frases cortas, en presente y en positivo. Una sola instrucción por pregunta.
- [ ] Vocabulario de uso en Perú y sin regionalismos confusos.
- [ ] Suena bien leída en voz alta (el estilo auditivo la lee entera, con las opciones).
- [ ] Sin dobles negaciones ni preguntas trampa.

**Contenido sensible**
- [ ] Sin violencia, miedo, castigos, comida como premio ni estereotipos de género.
- [ ] Sin personajes con marca (Disney, Marvel, anime).
- [ ] En comprensión lectora, los textos no tratan temas que puedan angustiar (pérdidas, peligro).

**Pistas** (si el ejercicio tiene)
- [ ] La primera pista da una idea, no la respuesta. La última muestra un ejemplo parecido resuelto.
- [ ] Las pistas del admin tienen prioridad sobre las del banco y las automáticas (`modules/apoyo`).

## 4. Registro de la revisión

| Fecha | Docente | Archivos revisados | Activados | Devueltos con cambios | Notas |
|---|---|---|---|---|---|
| — | — | — | — | — | Pendiente |
