"""Deja la demo lista para el congreso (se corre DESPUÉS de cargar_demo).

    python -m app.scripts.cargar_demo
    python -m app.scripts.demo_presentacion

Qué hace (se puede correr varias veces, siempre deja lo mismo):
- Activa en la familia demo los permisos: Cámara, Llamadas y Cámara en vivo.
- Renueva el acceso del especialista demo a Luis por 30 días.
- Carga una conversación corta y una recomendación del especialista.
- Agenda una videollamada CONFIRMADA que empieza en 10 minutos (para mostrar «Unirme»).
  Con --cita-en N empieza en N minutos (córrelo justo antes de exponer).
"""
import secrets
import sys

from sqlalchemy import text

from app.db import SessionLocal
from app.modules.consentimientos.service import VERSIONES

PADRE = "demo.padre@example.com"
ESPECIALISTA = "demo.especialista@example.com"
PERMISOS = ("camara", "llamadas", "video_en_vivo")

CONVERSACION = [
    ("padre", "mensaje", "Hola, Luis se distrae bastante en las restas. ¿Qué nos recomienda?"),
    ("especialista", "mensaje", "Hola. Revisé su reporte: en sumas va muy bien. En restas le cuesta cuando hay que «prestar»."),
    ("especialista", "recomendacion", "Practicar restas de nivel 1, 10 minutos al día, mejor por la mañana. Si aparece el aviso de distracción dos veces seguidas, hacer una pausa corta."),
    ("padre", "mensaje", "Perfecto, lo haremos así. ¿Podemos hablar por videollamada?"),
    ("especialista", "mensaje", "Claro, te propuse una cita. Confírmala cuando puedas."),
]


def _id(db, email: str) -> str:
    u = db.execute(text("SELECT id::text FROM usuarios WHERE email = :e"), {"e": email}).scalar()
    if u is None:
        sys.exit(f"No existe {email}. Corre primero:  python -m app.scripts.cargar_demo")
    return u


def main(cita_en: int = 10) -> None:
    with SessionLocal() as db:
        padre, esp = _id(db, PADRE), _id(db, ESPECIALISTA)

        for tipo in PERMISOS:
            if tipo not in VERSIONES:
                sys.exit(f"Falta «{tipo}» en VERSIONES (app/modules/consentimientos/service.py). Revisa los LEEME.")
            db.execute(
                text("""INSERT INTO consentimientos (usuario_id, tipo, version, aceptado)
                        VALUES (CAST(:u AS uuid), :t, :v, true)"""),
                {"u": padre, "t": tipo, "v": VERSIONES[tipo]},
            )

        acceso = db.execute(
            text("""SELECT a.id::text FROM accesos_especialista a JOIN ninos n ON n.id = a.nino_id
                    WHERE n.padre_id = CAST(:p AS uuid) AND a.especialista_id = CAST(:e AS uuid)
                    ORDER BY a.creado_en DESC LIMIT 1"""),
            {"p": padre, "e": esp},
        ).scalar()
        if acceso is None:
            sys.exit("La familia demo no le dio acceso al especialista demo. Corre primero cargar_demo.")
        db.execute(
            text("""UPDATE accesos_especialista SET revocado_en = NULL, expira_en = now() + interval '30 days'
                    WHERE id = CAST(:a AS uuid)"""),
            {"a": acceso},
        )

        db.execute(text("DELETE FROM mensajes_acceso WHERE acceso_id = CAST(:a AS uuid)"), {"a": acceso})
        db.execute(text("DELETE FROM citas WHERE acceso_id = CAST(:a AS uuid)"), {"a": acceso})
        for i, (rol, tipo, texto) in enumerate(CONVERSACION):
            db.execute(
                text("""INSERT INTO mensajes_acceso (acceso_id, autor_id, autor_rol, tipo, texto, creado_en, leido_en)
                        VALUES (CAST(:a AS uuid), CAST(:u AS uuid), :r, :t, :x,
                                now() - make_interval(mins => :m), now() - make_interval(mins => :m))"""),
                {"a": acceso, "u": padre if rol == "padre" else esp, "r": rol, "t": tipo, "x": texto,
                 "m": (len(CONVERSACION) - i) * 30},
            )
        db.execute(
            text("""INSERT INTO citas (acceso_id, propuesta_por, modo, inicio, duracion_min, sala, nota, estado)
                    VALUES (CAST(:a AS uuid), 'especialista', 'video', now() + make_interval(mins => :m), 30, :s,
                            'Revisar juntos el reporte de restas', 'confirmada')"""),
            {"a": acceso, "s": f"neurobridge-{secrets.token_hex(12)}", "m": cita_en},
        )
        db.commit()

    print("✓ Demo de la presentación lista.")
    print(f"   Familia       {PADRE}  (PIN del demo: 1234)")
    print(f"   Especialista  {ESPECIALISTA}")
    print("   - Permisos activos: Cámara, Llamadas y Cámara en vivo")
    print("   - Conversación y recomendación cargadas")
    print(f"   - Videollamada confirmada en {cita_en} minutos («Unirme» ya está disponible)")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")  # Windows/Git Bash: evita UnicodeEncodeError con «✓»
    import argparse

    ap = argparse.ArgumentParser(description="Deja la demo lista para la presentación")
    ap.add_argument("--cita-en", type=int, default=10, help="minutos hasta la videollamada de ejemplo")
    main(ap.parse_args().cita_en)
