# 0006 · Notas cifradas con AES-GCM en la aplicación

**Contexto.** Las notas del especialista y de la familia describen al niño con detalle.

**Decisión.** Se cifran con AES-256-GCM en `app/core/crypto.py` antes del INSERT. El id del niño va
como dato asociado, así que una nota copiada a otro niño no se puede descifrar. La clave sale de
`CIFRADO_KEY` o, si falta, se deriva de `CONDICION_KEY` con HKDF. La migración 0013 cifra las notas
que ya existían.

**Alternativas.** Con pgcrypto, que es lo que se usa para la condición, la clave viaja dentro de la
consulta SQL y puede acabar en los registros de PostgreSQL.

**Consecuencias.** No se puede buscar dentro del texto de las notas desde SQL. Si se pierde la
clave, se pierden las notas, así que conviene guardar el `.env` con cuidado.
