"""Revisión rápida antes de la presentación.

    python -m app.scripts.diagnostico

No muestra claves: solo dice si están puestas. No cambia nada.
"""
import importlib
import sys
import time

from sqlalchemy import text

from app.config import get_settings
from app.db import SessionLocal

OK, MAL, AVISO = "  ✓", "  ✗", "  !"


def _puesta(v) -> bool:
    return bool(v and str(v).strip())


def base_de_datos() -> None:
    print("Base de datos")
    try:
        with SessionLocal() as db:
            ver = db.execute(text("SELECT version_num FROM alembic_version")).scalar()
            print(f"{OK} conectada · migración {ver}" + ("" if ver == "0011" else "   ← debería ser 0011: corre  alembic upgrade head"))
            demo = db.execute(text("SELECT count(*) FROM usuarios WHERE email LIKE 'demo.%@example.com'")).scalar()
            print(f"{OK if demo else AVISO} cuentas demo: {demo}" + ("" if demo else "   ← corre  python -m app.scripts.cargar_demo"))
    except Exception as e:  # noqa: BLE001
        print(f"{MAL} no se pudo conectar: {e.__class__.__name__}: {str(e)[:120]}")


def google() -> None:
    print("Ingreso con Google")
    s = get_settings()
    cid = getattr(s, "google_client_id", "")
    if not _puesta(cid):
        print(f"{MAL} GOOGLE_CLIENT_ID vacío en el .env  ← por eso sale «no está configurado» (501)")
        print("      Solución: ponlo en el .env de la RAÍZ del proyecto y reinicia el backend,")
        print("      o en la presentación usa solo correo y contraseña.")
    else:
        print(f"{OK} GOOGLE_CLIENT_ID puesto ({str(cid)[:12]}…{str(cid)[-26:]})")
        if not str(cid).endswith(".apps.googleusercontent.com"):
            print(f"{AVISO} no termina en .apps.googleusercontent.com: revisa que sea el «ID de cliente» y no el secreto")
    for mod in ("google.oauth2.id_token", "google.auth.transport.requests", "requests"):
        try:
            importlib.import_module(mod)
            print(f"{OK} librería {mod}")
        except ImportError:
            print(f"{MAL} falta {mod}   ← pip install google-auth requests")


def asistente() -> None:
    print("Asistente")
    s = get_settings()
    prov = getattr(s, "asistente_proveedor", "local")
    print(f"{OK} proveedor: {prov}" + ("  (gratis, sin internet)" if prov == "local" else ""))
    if prov != "gemini":
        return
    if not _puesta(getattr(s, "gemini_api_key", "")):
        print(f"{MAL} GEMINI_API_KEY vacío: responderá solo con las respuestas locales")
        return
    from app.modules.asistente import proveedores

    t = time.time()
    r = proveedores.preguntar_modelo("Responde solo: listo", None, [])
    if r:
        print(f"{OK} Gemini respondió en {time.time() - t:.1f} s (modelo {s.gemini_modelo})")
    else:
        print(f"{AVISO} Gemini no respondió (sin internet, clave o modelo inválido, o sin cuota).")
        print("      No pasa nada: el asistente usa las respuestas locales. Revisa el log del backend.")


def llamadas() -> None:
    print("Llamadas y cámara en vivo")
    s = get_settings()
    print(f"{OK} Jitsi: {getattr(s, 'jitsi_dominio', 'meet.jit.si')}")
    stun = getattr(s, "webrtc_stun", "")
    print(f"{OK} cámara en vivo: " + (f"STUN {stun}" if stun else "misma red (sin STUN). Para redes distintas: WEBRTC_STUN en el .env"))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")  # Windows/Git Bash: evita UnicodeEncodeError con «✓»
    for paso in (base_de_datos, google, asistente, llamadas):
        paso()
        print()
