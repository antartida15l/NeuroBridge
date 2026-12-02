"""Borra la familia, el especialista y el admin de DEMO (y todo lo suyo) en el orden correcto.

Uso, desde backend/:   python -m app.scripts.limpiar_demo
Después:               python -m app.scripts.cargar_demo

Por qué hace falta: el registro de consultas de especialistas (auditoria_accesos) apunta a los niños
y a los accesos. Si se borra la cuenta de una vez, Postgres se queja. Aquí se borra primero ese registro.
No toca ninguna otra cuenta ni los ejercicios.
"""
import sys

from sqlalchemy import text

from app.db import SessionLocal

EMAILS = ["demo.padre@example.com", "demo.especialista@example.com", "demo.admin@example.com"]


def main(sugerir: bool = True) -> None:
    with SessionLocal() as db:
        ids = db.execute(text("SELECT id FROM usuarios WHERE email = ANY(:e)"), {"e": EMAILS}).scalars().all()
        if not ids:
            print("No hay cuentas de demo: nada que borrar.")
            return
        ninos = db.execute(text("SELECT id FROM ninos WHERE padre_id = ANY(:u)"), {"u": ids}).scalars().all()
        a = db.execute(
            text("""DELETE FROM auditoria_accesos
                    WHERE nino_id = ANY(:n) OR especialista_id = ANY(:u) OR actor_id = ANY(:u)"""),
            {"n": ninos or [None], "u": ids},
        ).rowcount
        u = db.execute(text("DELETE FROM usuarios WHERE id = ANY(:u)"), {"u": ids}).rowcount
        db.commit()
    print(f"✓ Demo borrada: {u} cuentas y {a} registros de consultas.")
    if sugerir:
        print("  Ahora:  python -m app.scripts.cargar_demo")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")  # Windows/Git Bash: evita UnicodeEncodeError con «✓»
    main()
