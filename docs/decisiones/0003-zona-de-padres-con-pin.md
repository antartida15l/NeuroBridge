# 0003 · Zona de padres con PIN y token propio

**Contexto.** El niño usa el mismo dispositivo que la familia y no debe entrar a ajustes, historial
ni mensajes.

**Decisión.** Las rutas sensibles exigen `padre_con_zona`, es decir, un token `X-Zona-Padres` de 5
minutos que se obtiene con el PIN. El PIN se guarda con hash y se bloquea tras varios fallos.

**Consecuencias.** Hay una fricción mínima para el adulto y el niño queda protegido aunque la sesión
siga abierta.
