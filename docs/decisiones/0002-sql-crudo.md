# 0002 · SQL crudo con `text()`

**Contexto.** Hay consultas con JSONB, pgcrypto y agregados por ventana de tiempo.

**Decisión.** SQLAlchemy solo como conexión; todas las consultas con `text()` y parámetros ligados.
Las entradas se validan con esquemas pydantic v2 estrictos (`extra="forbid"`).

**Consecuencias.** Las consultas se leen tal como corren y no hay inyección SQL, porque siempre van
con parámetros. Cada módulo es dueño de sus consultas y los tests cubren el aislamiento entre familias.
