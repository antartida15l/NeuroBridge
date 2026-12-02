"""Un solo comando para dejar la demo del congreso lista (o solo revisar que todo esté en orden).

Uso, desde backend/:
    python -m app.scripts.demo              # revisa, borra la demo anterior, la vuelve a cargar y la prepara
    python -m app.scripts.demo --revisar    # solo revisa (no cambia nada)
    python -m app.scripts.demo --cita-en 5  # la videollamada de ejemplo empieza en 5 minutos

Es para la demo EN LOCAL: activa los ejercicios en borrador marcándolos como «sin revisión docente».
Se niega a correr con ENTORNO=produccion. El guion de 5 minutos está en docs/demo/GUION_DEMO.md.
"""
import argparse
import os
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[3]  # .../NeuroBridge


def _leer_env() -> dict[str, str]:
    datos: dict[str, str] = {}
    archivo = RAIZ / ".env"
    if archivo.exists():
        for linea in archivo.read_text(encoding="utf-8").splitlines():
            if "=" in linea and not linea.lstrip().startswith("#"):
                k, v = linea.split("=", 1)
                datos[k.strip()] = v.strip()
    return datos


def _corregir_variables(env: dict[str, str]) -> list[str]:
    """Si la terminal exporta un DATABASE_URL distinto del .env (por ejemplo con «localhost»), Windows prueba
    primero IPv6 y la conexión se cuelga. Para ESTE proceso se usa el del .env, y se avisa cómo arreglarlo."""
    avisos = []
    for clave in ("DATABASE_URL", "DATABASE_URL_TEST"):
        del_sistema, del_archivo = os.environ.get(clave), env.get(clave)
        if del_sistema and del_archivo and del_sistema != del_archivo:
            os.environ[clave] = del_archivo
            avisos.append(
                f"Tu terminal tiene otro {clave} (con «{'localhost' if 'localhost' in del_sistema else 'otro host'}»). "
                f"Aquí se usa el del .env. Antes de arrancar el backend ejecuta:  unset {clave}"
            )
    return avisos


def revisar() -> bool:
    """Revisa lo necesario para la demo. Devuelve True si se puede seguir."""
    env = _leer_env()
    ok = True
    print("Revisión previa")
    for aviso in _corregir_variables(env):
        print(f"  ⚠ {aviso}")

    # Importes tardíos: deben leer las variables ya corregidas
    import psycopg
    from alembic.config import Config
    from alembic.script import ScriptDirectory

    from app.config import get_settings

    s = get_settings()
    if getattr(s, "entorno", "") == "produccion":
        print("  ✗ ENTORNO=produccion: la demo no se carga en producción.")
        return False

    url = s.database_url.replace("postgresql+psycopg", "postgresql")
    try:
        with psycopg.connect(url, connect_timeout=5) as c:
            actual = c.execute("SELECT version_num FROM alembic_version").fetchone()[0]
            ejercicios = c.execute("SELECT count(*) FROM ejercicios").fetchone()[0]
        print("  ✓ Base de datos conectada")
    except Exception as e:  # noqa: BLE001 - se muestra tal cual a quien presenta
        print(f"  ✗ No se pudo conectar a la base de datos: {str(e).splitlines()[0]}")
        print("    ¿Está encendida?  docker compose up -d db")
        return False

    cabeza = ScriptDirectory.from_config(Config(str(RAIZ / "backend" / "alembic.ini"))).get_current_head()
    if actual != cabeza:
        print(f"  ✗ Migraciones pendientes (BD en {actual}, código en {cabeza}).  Ejecuta:  alembic upgrade head")
        ok = False
    else:
        print(f"  ✓ Migraciones al día ({cabeza})")
    print(f"  {'✓' if ejercicios else '✗'} Ejercicios en la base: {ejercicios}")
    ok = ok and bool(ejercicios)

    claves_ia = [k for k in vars(s) if k.startswith("gemini_api_key") and getattr(s, k)]
    print(f"  {'✓' if claves_ia else '⚠'} Guía con IA: {'clave de Gemini configurada' if claves_ia else 'sin clave (responderá con la guía escrita)'}")
    print(f"  {'✓' if s.google_client_id else '⚠'} Entrar con Google: {'configurado' if s.google_client_id else 'sin GOOGLE_CLIENT_ID (el botón no aparecerá)'}")
    front = RAIZ / "frontend" / ".env"
    print(f"  {'✓' if front.exists() else '⚠'} frontend/.env {'presente' if front.exists() else 'no existe (copia frontend/.env.example)'}")
    return ok


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Prepara la demo del congreso en local")
    ap.add_argument("--revisar", action="store_true", help="solo revisa; no cambia nada")
    ap.add_argument("--cita-en", type=int, default=10, help="minutos hasta la videollamada de ejemplo")
    a = ap.parse_args(argv)

    if not revisar():
        print("\nArregla lo marcado con ✗ y vuelve a correr el comando.")
        return 1
    if a.revisar:
        print("\nTodo listo para cargar la demo:  python -m app.scripts.demo")
        return 0

    from app.scripts import cargar_demo, demo_presentacion, limpiar_demo

    print("\n1/3 Borrando la demo anterior")
    limpiar_demo.main(sugerir=False)
    print("\n2/3 Cargando la familia demo (6 semanas de historial)")
    if cargar_demo.main(["--activar-contenido"]) != 0:
        return 1
    print("\n3/3 Preparando la presentación")
    demo_presentacion.main(a.cita_en)

    print("\n──────────────────────────────────────────────")
    print(" Demo lista. Guion: docs/demo/GUION_DEMO.md")
    print("  1. Backend:   uvicorn app.main:app --reload")
    print("  2. Frontend:  cd ../frontend && npm run dev   →  http://localhost:5173")
    print("  3. Contraseña de las 3 cuentas: Demo-NeuroBridge-1")
    print("     Familia (y niño):  demo.padre@example.com  ·  PIN 1234")
    print("     Especialista:      demo.especialista@example.com")
    print("     Admin:             demo.admin@example.com")
    print("  Organización por ventanas: docs/demo/PREPARAR_DEMO.md")
    print("──────────────────────────────────────────────")
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")  # Windows/Git Bash: evita UnicodeEncodeError con «✓»
    sys.exit(main())
