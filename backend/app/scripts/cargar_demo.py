"""Modo demostración: crea una familia de ejemplo con semanas de historial para mostrar reportes llenos.

Uso, desde backend/:
    python -m app.scripts.cargar_demo                       # crea (o recrea) la familia demo
    python -m app.scripts.cargar_demo --activar-contenido   # además activa los borradores (SOLO para demos locales)
    python -m app.scripts.cargar_demo --borrar              # elimina todo lo demo

Los datos son INVENTADOS (no son de ningún niño real) pero se generan con los mismos servicios que usa la
aplicación (corrección, nota, dominio y resumen de atención), así que el reporte se comporta como en la realidad.
Se niega a ejecutarse con ENTORNO=produccion."""
import argparse
import random
import sys
from datetime import datetime, timedelta, timezone

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import SessionLocal
from app.modules.consentimientos import service as consentimientos
from app.modules.contenido import service as contenido
from app.modules.cuentas import service as cuentas
from app.modules.especialistas import service as especialistas
from app.modules.ninos import service as ninos
from app.modules.reportes import service as reportes
from app.modules.sesiones import service as sesiones

CLAVE_DEMO = "Demo-NeuroBridge-1"
PIN_DEMO = "1234"
EMAIL_PADRE = "demo.padre@example.com"
EMAIL_ESPECIALISTA = "demo.especialista@example.com"
EMAIL_ADMIN = "demo.admin@example.com"
EMAILS = (EMAIL_PADRE, EMAIL_ESPECIALISTA, EMAIL_ADMIN)
REVISOR_DEMO = "DEMO · sin revisión docente"

# Tres perfiles de ejemplo. `p0`→`p1`: probabilidad de acertar a la primera al inicio y al final del periodo.
# `atencion`: nivel medio de atención (0 a 1) al inicio y al final. Nada de esto describe a una persona real.
NINOS = [
    # Luis: parte con dificultades y atención variable; mejora con las semanas.
    dict(nombre="Luis", edad=7, condicion="tdah", habilidades=["matematica_suma", "lectura_silabas"],
         p0=0.30, p1=0.85, atencion=(0.45, 0.66), variacion=0.24, por_semana=3, pausa=0.5, sin_camara=0.1,
         emociones={"neutral": 0.50, "feliz": 0.18, "sorpresa": 0.05, "triste": 0.07, "enojo": 0.12, "miedo": 0.08}),
    # Sofía: avance parejo, atención estable. Tiene dos condiciones (TDAH y dislexia) para mostrar la combinación.
    dict(nombre="Sofía", edad=8, condicion=["tdah", "dislexia"], habilidades=["lectura_comprension", "lectura_silabas"],
         p0=0.35, p1=0.75, atencion=(0.74, 0.78), variacion=0.14, por_semana=3, pausa=0.1, sin_camara=0.3,
         emociones={"neutral": 0.58, "feliz": 0.24, "sorpresa": 0.06, "triste": 0.05, "enojo": 0.03, "miedo": 0.04}),
    # Mateo: rinde bien desde el inicio; juega menos veces por semana.
    dict(nombre="Mateo", edad=6, condicion="ninguna", habilidades=["matematica_suma", "matematica_resta"],
         p0=0.82, p1=0.93, atencion=(0.80, 0.84), variacion=0.12, por_semana=2, pausa=0.0, sin_camara=0.2,
         emociones={"neutral": 0.55, "feliz": 0.32, "sorpresa": 0.07, "triste": 0.02, "enojo": 0.02, "miedo": 0.02}),
]


class DemoNoPosible(Exception):
    pass


def borrar_demo(db: Session) -> int:
    """Borra las cuentas demo; las claves foráneas en cascada eliminan niños, sesiones, accesos y consentimientos."""
    n = db.execute(text("DELETE FROM usuarios WHERE email = ANY(:e)"), {"e": list(EMAILS)}).rowcount
    db.commit()
    return n


def activar_borradores(db: Session, habilidades: list[str]) -> int:
    """Activa los borradores de esas habilidades para poder jugar. Queda a la vista que NO tuvieron revisión docente."""
    n = db.execute(
        text("""UPDATE ejercicios SET activo = true, revisado_por = :r, revisado_en = now()
                WHERE NOT activo AND habilidad = ANY(:h)"""),
        {"r": REVISOR_DEMO, "h": habilidades},
    ).rowcount
    db.commit()
    return n


def _correctas(db: Session, ids: list[str]) -> dict[str, int]:
    filas = db.execute(
        text("SELECT id::text AS id, contenido FROM ejercicios WHERE id = ANY(CAST(:i AS uuid[]))"),
        {"i": ids},
    ).mappings().all()
    return {f["id"]: f["contenido"]["correcta"] for f in filas}


def _elegir(correcta: int, n_opciones: int, p_primera: float, rng: random.Random) -> list[int]:
    """Intentos de una respuesta: acierta a la primera con prob. p; si no, a veces rectifica."""
    if rng.random() < p_primera:
        return [correcta]
    malas = [i for i in range(n_opciones) if i != correcta]
    rng.shuffle(malas)
    if rng.random() < 0.55:
        return [malas[0], correcta]
    if rng.random() < 0.5 and len(malas) > 1:
        return [malas[0], malas[1], correcta]
    return malas[:2] if len(malas) > 1 else malas[:1]


def _detalle(rng: random.Random, duracion: int, atencion: float, variacion: float, p_pausa: float,
             emociones_peso: dict, con_camara: bool) -> dict:
    """Lecturas de atención/emoción cada 3 s más pausas e intervenciones coherentes con ellas."""
    if not con_camara:
        return {"pausas": [], "lecturas": [], "intervenciones": []}
    lecturas, intervenciones, pausas = [], [], []
    bajas, ultimo = 0, -60
    emociones, pesos = zip(*emociones_peso.items())
    for t in range(3, duracion, 3):
        if rng.random() < 0.04:
            lecturas.append({"t": t, "rostro": False})
            continue
        a = min(1.0, max(0.0, rng.gauss(atencion, variacion)))
        bajas = bajas + 1 if a < 0.4 else 0
        lecturas.append({"t": t, "rostro": True, "atencion": round(a, 2),
                         "emocion": rng.choices(emociones, pesos)[0]})
        # Igual que el monitor real: mínimo 60 s entre intervenciones y varias lecturas bajas seguidas.
        if bajas >= 3 and t - ultimo >= 60:
            intervenciones.append({"t": t, "tipo": "aviso_suave", "motivo": "atencion_baja"})
            bajas, ultimo = 0, t
    if rng.random() < p_pausa:
        inicio = rng.randint(duracion // 3, duracion * 2 // 3)
        pausas.append({"inicio_s": inicio, "duracion_s": 30, "motivo": rng.choice(["solicitada", "sugerida"])})
    return {"pausas": pausas, "lecturas": lecturas, "intervenciones": intervenciones}


def _simular_sesion(db: Session, padre_id: str, nino_id: str, habilidad: str, cuando: datetime,
                    progreso: float, cfg: dict, rng: random.Random) -> None:
    s = sesiones.iniciar(db, padre_id, nino_id, habilidad)
    lote = sesiones.ejercicios_para(db, padre_id, s["id"], rng.randint(8, 10))
    correctas = _correctas(db, [e["id"] for e in lote])
    p_base = cfg["p0"] + (cfg["p1"] - cfg["p0"]) * progreso
    respuestas = []
    for e in lote:
        p = max(0.15, p_base - 0.12 * (e["nivel"] - 1))        # los niveles altos cuestan más
        ms = int(max(2500, rng.gauss(14000 - 5000 * progreso, 3500)))
        respuestas.append({"ejercicio_id": e["id"], "ms": ms,
                           "elecciones": _elegir(correctas[e["id"]], len(e["opciones"]), p, rng)})
    duracion = max(120, sum(r["ms"] for r in respuestas) // 1000 + rng.randint(40, 120))
    atencion = cfg["atencion"][0] + (cfg["atencion"][1] - cfg["atencion"][0]) * progreso
    con_camara = bool(s["ajustes"].get("camara")) and rng.random() > cfg["sin_camara"]
    sesiones.cerrar(db, padre_id, s["id"], respuestas, _detalle(rng, duracion, atencion, cfg["variacion"], cfg["pausa"], cfg["emociones"], con_camara))

    # La sesión se cerró "ahora": se retrocede en el tiempo para que el historial abarque semanas.
    db.execute(
        text("""UPDATE sesiones SET inicio = :i, fin = :f,
                       kpi = jsonb_set(kpi, '{duracion_s}', to_jsonb(CAST(:d AS int)))
                WHERE id = CAST(:s AS uuid)"""),
        {"i": cuando, "f": cuando + timedelta(seconds=duracion), "d": duracion, "s": s["id"]},
    )
    db.execute(text("UPDATE respuestas SET creado = :c WHERE sesion_id = CAST(:s AS uuid)"),
               {"c": cuando + timedelta(seconds=duracion // 2), "s": s["id"]})
    db.commit()



def crear_demo(db: Session, semanas: int = 6, semilla: int = 7) -> dict:
    habilidades = sorted({h for c in NINOS for h in c["habilidades"]})
    sin_contenido = [h for h in habilidades if not contenido.hay_contenido(db, h)]

    if sin_contenido:
        raise DemoNoPosible(
            "Faltan ejercicios ACTIVOS de: " + ", ".join(sin_contenido) + ". Actívalos desde el panel de admin "
            "(o ejecuta de nuevo con --activar-contenido solo para una demo local)."
        )

    rng = random.Random(semilla)
    borrar_demo(db)

    padre = cuentas.crear_usuario(db, EMAIL_PADRE, CLAVE_DEMO)
    cuentas.marcar_email_verificado(db, padre["id"])
    cuentas.guardar_pin(db, padre["id"], PIN_DEMO)

    for tipo in ("terminos", "camara", "investigacion"):
        consentimientos.registrar(db, padre["id"], tipo, True)

    db.commit()

    ahora = datetime.now(timezone.utc).replace(microsecond=0)
    creados = []

    for cfg in NINOS:
        n = ninos.crear(
            db, padre["id"], cfg["nombre"], cfg["edad"], cfg["condicion"]
        )
        total_dias = semanas * 7

        # Fechas de juego: por_semana días por semana, con un poco de variación; en orden cronológico.
        dias = sorted({
            d
            for sem in range(semanas)
            for d in (
                sem * 7 + k
                for k in rng.sample(range(7), cfg["por_semana"])
            )
        })

        n_sesiones = 0

        for i, d in enumerate(dias):
            cuando = (
                ahora - timedelta(days=total_dias - d)
            ).replace(
                hour=rng.randint(15, 18),
                minute=rng.randint(0, 59)
            )

            if cuando > ahora:
                continue

            _simular_sesion(
                db,
                padre["id"],
                n["id"],
                cfg["habilidades"][i % len(cfg["habilidades"])],
                cuando,
                i / max(1, len(dias) - 1),
                cfg,
                rng
            )
            n_sesiones += 1

        creados.append({
            "id": n["id"],
            "nombre": cfg["nombre"],
            "sesiones": n_sesiones
        })

    # Un especialista con acceso a Luis, y una consulta suya ya registrada en la auditoría.
    esp = db.execute(
        text("""
            INSERT INTO usuarios (
                email, pass_hash, rol, email_verificado, tiene_password
            )
            VALUES (:e, :h, 'especialista', true, true)
            RETURNING id::text AS id, email::text AS email
        """),
        {
            "e": EMAIL_ESPECIALISTA,
            "h": cuentas.hash_secreto(CLAVE_DEMO)
        },
    ).mappings().one()

    # Un administrador de demo (solo ve datos agregados), para mostrar ese rol sin pedir contraseña por teclado.
    db.execute(
        text("""INSERT INTO usuarios (email, pass_hash, rol, email_verificado, tiene_password)
                VALUES (:e, :h, 'admin', true, true)"""),
        {"e": EMAIL_ADMIN, "h": cuentas.hash_secreto(CLAVE_DEMO)},
    )

    db.commit()

    especialistas.otorgar(
        db, padre["id"], creados[0]["id"], EMAIL_ESPECIALISTA, "completo", 30
    )
    especialistas.reporte_como_especialista(
        db, dict(esp), creados[0]["id"], 30
    )

    return {"padre_id": padre["id"], "ninos": creados}

def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(
        description="Datos de demostración de NeuroBridge"
    )
    ap.add_argument(
        "--borrar",
        action="store_true",
        help="elimina las cuentas demo y todo lo suyo"
    )
    ap.add_argument(
        "--activar-contenido",
        action="store_true",
        help="activa los borradores sin revisión docente (SOLO demos locales)"
    )
    ap.add_argument("--semanas", type=int, default=6)
    a = ap.parse_args(argv)

    with SessionLocal() as db:
        if a.borrar:
            print(f"✓ Cuentas demo eliminadas: {borrar_demo(db)}")
            return 0

        if a.activar_contenido:
            hs = sorted({
                h for c in NINOS for h in c["habilidades"]
            })
            print(
                f"• {activar_borradores(db, hs)} ejercicio(s) activados "
                f"como «{REVISOR_DEMO}»: revísalos antes de un uso real."
            )

        try:
            r = crear_demo(db, a.semanas)
        except DemoNoPosible as e:
            print(f"✗ {e}")
            return 1

        print("✓ Familia demo lista")

        for n in r["ninos"]:
            rep = reportes.reporte_para_padre(
                db, r["padre_id"], n["id"], 30
            )
            print(
                f"   - {n['nombre']}: {n['sesiones']} sesiones · "
                f"{rep['resumen']['sesiones']} en los últimos 30 días"
            )

        print(
            f"\n   Padre         {EMAIL_PADRE} / {CLAVE_DEMO} "
            f"(PIN {PIN_DEMO})"
        )
        print(
            f"   Especialista  {EMAIL_ESPECIALISTA} / {CLAVE_DEMO} "
            f"(ve a Luis)"
        )
        print(f"   Admin         {EMAIL_ADMIN} / {CLAVE_DEMO}")
        print(
            "   Para quitar todo: "
            "python -m app.scripts.cargar_demo --borrar"
        )

    return 0



if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")  # Windows/Git Bash: evita UnicodeEncodeError con «✓»
    sys.exit(main())