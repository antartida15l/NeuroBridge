# 0004 · El especialista entra solo con el acceso que le da la familia

**Decisión.** La familia crea el acceso con un alcance (`resumen` o `completo`), los días que dura y
un consentimiento explícito, y puede revocarlo cuando quiera. Cada consulta o nota del especialista
queda en `auditoria_accesos` y la familia la ve. Sin un acceso vigente, la respuesta es 404 y no 403,
para no revelar que el niño existe.

**Consecuencias.** No existe un acceso global de especialista y el admin solo ve datos agregados.
