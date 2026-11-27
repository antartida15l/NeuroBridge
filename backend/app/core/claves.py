"""Política de contraseñas de NeuroBridge (la misma regla que muestra el frontend en src/auth/reglasClave.ts).

Una contraseña es válida si:
- tiene entre 10 y 128 caracteres,
- mezcla minúsculas, mayúsculas, números y símbolos,
- no repite el mismo carácter 4 veces seguidas (aaaa, 1111),
- no es una de las contraseñas más usadas,
- no contiene la parte del correo antes de la @ (si tiene 4 o más letras).
"""

import re

MINIMO = 10
MAXIMO = 128

# Las más usadas (y sus variantes típicas en español). Se comparan sin mayúsculas ni símbolos.
_COMUNES = {
    "password", "contrasena", "contraseña", "qwerty", "abc123", "123456", "1234567890", "iloveyou", "admin",
    "bienvenido", "neurobridge", "teamo", "futbol", "superman", "dragon", "monkey", "letmein", "welcome",
}
_BASE = re.compile(r"[^a-zñ]")


def problemas(clave: str, email: str | None = None) -> list[str]:
    """Devuelve la lista de reglas que la contraseña NO cumple (vacía = válida)."""
    faltan: list[str] = []
    if len(clave) < MINIMO:
        faltan.append(f"al menos {MINIMO} caracteres")
    if len(clave) > MAXIMO:
        faltan.append(f"como máximo {MAXIMO} caracteres")
    if not re.search(r"[a-zñáéíóúü]", clave):
        faltan.append("una letra minúscula")
    if not re.search(r"[A-ZÑÁÉÍÓÚÜ]", clave):
        faltan.append("una letra mayúscula")
    if not re.search(r"\d", clave):
        faltan.append("un número")
    if not re.search(r"[^\w\s]|_", clave):
        faltan.append("un símbolo (por ejemplo - . ! @ #)")
    if re.search(r"(.)\1{3,}", clave):
        faltan.append("no repetir el mismo carácter 4 veces seguidas")
    base = _BASE.sub("", clave.lower())
    if base in _COMUNES or any(base.startswith(c) and len(base) - len(c) <= 2 for c in _COMUNES if len(c) >= 6):
        faltan.append("no ser una contraseña muy conocida")
    if email:
        usuario = email.split("@", 1)[0].lower()
        if len(usuario) >= 4 and usuario in clave.lower():
            faltan.append("no incluir tu correo")
    return faltan


def exigir(clave: str, email: str | None = None) -> str:
    """Para validadores de pydantic: lanza ValueError con un mensaje claro si no cumple."""
    faltan = problemas(clave, email)
    if faltan:
        raise ValueError("La contraseña necesita: " + ", ".join(faltan) + ".")
    return clave
