"""Ver las cuentas de administración y cambiar la contraseña de cualquier cuenta.

Uso, desde backend/:
  python -m app.scripts.cuentas                       → lista las cuentas de admin (y cuántas hay de cada tipo)
  python -m app.scripts.cuentas clave tu@correo.com   → te pide la contraseña nueva (no se ve al escribir)

Al cambiar la contraseña se cierran las sesiones abiertas de esa cuenta y el correo queda confirmado.
Usa la MISMA forma de guardar contraseñas que el resto del sistema (app/core/security.py).
"""
import getpass
import sys

from sqlalchemy import text

from app.db import SessionLocal
from app.modules.gestion.service import _buscar_funcion_hash
from app.core import claves


def listar() -> None:
    with SessionLocal() as db:
        admins = db.execute(text("SELECT email, creado_en FROM usuarios WHERE rol = 'admin' ORDER BY creado_en")).all()
        conteo = db.execute(text("SELECT rol, count(*) FROM usuarios GROUP BY rol ORDER BY rol")).all()
    print("Cuentas de administración:")
    for email, creado in admins:
        print(f"  · {email}   (creada el {creado:%d/%m/%Y})")
    if not admins:
        print("  (ninguna) → créala con: python -m app.scripts.crear_admin")
    print("Total por tipo: " + ", ".join(f"{r}: {n}" for r, n in conteo))
    print("\nPara ponerle contraseña nueva:  python -m app.scripts.cuentas clave CORREO")


def cambiar_clave(email: str) -> None:
    email = email.strip().lower()
    with SessionLocal() as db:
        if db.execute(text("SELECT 1 FROM usuarios WHERE lower(email) = :e"), {"e": email}).first() is None:
            sys.exit(f"No existe la cuenta {email}. Revisa con: python -m app.scripts.cuentas")
        nueva = getpass.getpass("Contraseña nueva (10+ caracteres con mayúscula, minúscula, número y símbolo): ")
        faltan = claves.problemas(nueva, email)
        if faltan:
            sys.exit("La contraseña necesita: " + ", ".join(faltan) + ".")
        if getpass.getpass("Repítela: ") != nueva:
            sys.exit("No coinciden. No se cambió nada.")
        db.execute(
            text("""UPDATE usuarios SET pass_hash = :h, email_verificado = true, token_version = token_version + 1
                    WHERE lower(email) = :e"""),
            {"h": _buscar_funcion_hash()(nueva), "e": email},
        )
        db.commit()
    print(f"✓ Contraseña cambiada para {email}. Ya puedes entrar con ella.")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")  # Windows/Git Bash: evita UnicodeEncodeError con «✓»
    if len(sys.argv) >= 3 and sys.argv[1] == "clave":
        cambiar_clave(sys.argv[2])
    else:
        listar()
