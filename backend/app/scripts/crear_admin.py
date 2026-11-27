"""Crea (o convierte) una cuenta de administrador sin tocar SQL.
Uso, desde backend/:   python -m app.scripts.crear_admin correo@ejemplo.com
Pide la contraseña por teclado (no queda en el historial de la terminal)."""
import getpass
import sys

from sqlalchemy import text

from app.core.security import hash_secreto
from app.db import SessionLocal
from app.core import claves


def main() -> int:
    if len(sys.argv) != 2 or "@" not in sys.argv[1]:
        print("Uso: python -m app.scripts.crear_admin correo@ejemplo.com")
        return 1
    email = sys.argv[1].strip().lower()
    clave = getpass.getpass("Contraseña (10+ caracteres con mayúscula, minúscula, número y símbolo): ")
    faltan = claves.problemas(clave, email)
    if faltan:
        print("✗ La contraseña necesita: " + ", ".join(faltan) + ".")
        return 1
    if clave != getpass.getpass("Repite la contraseña: "):
        print("✗ Las contraseñas no coinciden.")
        return 1
    with SessionLocal() as db:
        fila = db.execute(text("SELECT id, rol FROM usuarios WHERE email = :e"), {"e": email}).first()
        if fila is not None and fila.rol == "padre":
            ninos = db.execute(text("SELECT count(*) FROM ninos WHERE padre_id = :u"), {"u": fila.id}).scalar()
            if ninos:
                print(f"✗ Ese correo es de una familia con {ninos} perfil(es) de niños. "
                      "Usa otro correo para el administrador.")
                return 1
            print("• Ese correo era una cuenta de padre sin niños: se convierte en administrador.")
        db.execute(
            text("""INSERT INTO usuarios (email, pass_hash, rol, email_verificado, tiene_password)
                    VALUES (:e, :h, 'admin', true, true)
                    ON CONFLICT (email) DO UPDATE
                      SET pass_hash = :h, rol = 'admin', email_verificado = true, tiene_password = true,
                          token_version = usuarios.token_version + 1"""),
            {"e": email, "h": hash_secreto(clave)},
        )
        db.commit()
    print("✓ Administrador listo.")
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")  # Windows/Git Bash: evita UnicodeEncodeError con «✓»
    sys.exit(main())