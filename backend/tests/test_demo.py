import pytest
from sqlalchemy import text

from app.config import get_settings
from app.modules.reportes import service as reportes
from app.scripts import cargar_demo as demo

HABILIDADES = sorted({h for c in demo.NINOS for h in c["habilidades"]})


@pytest.fixture
def contenido_demo(db):
    """12 ejercicios activos por habilidad y nivel (lo mínimo para jugar sesiones de 8 a 10)."""
    for hab in HABILIDADES:
        for nivel in (1, 2, 3):
            for i in range(12):
                db.execute(text("""
                    INSERT INTO ejercicios (codigo, habilidad, nivel, contenido, activo, revisado_por, revisado_en)
                    VALUES (:c, :h, :n, CAST(:j AS jsonb), true, 'test', now())"""),
                    {"c": f"{hab}-{nivel}-{i}", "h": hab, "n": nivel,
                     "j": '{"tipo":"opcion_multiple","enunciado":"x","opciones":["a","b","c"],"correcta":%d}' % (i % 3)})
    db.commit()


def _contar(db, tabla, donde="true"):
    return db.execute(text(f"SELECT count(*) FROM {tabla} WHERE {donde}")).scalar()


def test_crea_una_familia_con_semanas_de_historial(db, contenido_demo):
    r = demo.crear_demo(db)
    assert len(r["ninos"]) == 3
    assert _contar(db, "usuarios", "rol = 'padre'") == 1
    assert _contar(db, "sesiones") >= 30
    assert _contar(db, "sesiones", "fin IS NULL") == 0
    assert _contar(db, "sesiones", "nota IS NULL OR nota < 0 OR nota > 20") == 0
    extremos = db.execute(text("SELECT min(inicio), max(inicio) FROM sesiones")).one()
    assert (extremos[1] - extremos[0]).days >= 35               # el historial abarca varias semanas
    # la duración guardada coincide con el tiempo real entre inicio y fin
    malas = db.execute(text("""SELECT count(*) FROM sesiones
        WHERE abs(EXTRACT(EPOCH FROM (fin - inicio)) - (kpi->>'duracion_s')::int) > 1""")).scalar()
    assert malas == 0


def test_los_reportes_salen_llenos_y_con_el_aviso_de_no_diagnostico(db, contenido_demo):
    r = demo.crear_demo(db)
    for n in r["ninos"]:
        rep = reportes.reporte_para_padre(db, r["padre_id"], n["id"], 42)
        assert rep["resumen"]["sesiones"] >= 8
        assert rep["resumen"]["tendencia"] in {"mejora", "estable", "baja"}
        assert rep["habilidades"] and rep["atencion"]["sesiones_con_camara"] > 0
        assert any("No es una evaluación ni un diagnóstico" in x["texto"] for x in rep["recomendaciones"])


def test_el_modo_demo_respeta_las_reglas_del_monitor(db, contenido_demo):
    demo.crear_demo(db)
    filas = db.execute(text("SELECT detalle FROM sesiones WHERE detalle <> '{}'::jsonb")).scalars().all()
    assert filas
    for d in filas:
        ts = [i["t"] for i in d["intervenciones"]]
        assert all(b - a >= 60 for a, b in zip(ts, ts[1:])), "mínimo 60 s entre intervenciones"
        assert all(l.get("rostro") or "atencion" not in l for l in d["lecturas"])


def test_el_especialista_demo_ve_solo_a_luis(client, db, contenido_demo):
    demo.crear_demo(db)
    t = client.post("/auth/login", json={"email": demo.EMAIL_ESPECIALISTA, "password": demo.CLAVE_DEMO})
    assert t.status_code == 200
    h = {"Authorization": f"Bearer {t.json()['access_token']}"}
    visibles = client.get("/especialista/ninos", headers=h).json()
    assert [n["nombre"] for n in visibles] == ["Luis"]
    assert client.get(f"/especialista/ninos/{visibles[0]['nino_id']}/reporte", headers=h).status_code == 200
    otro = db.execute(text("SELECT id::text FROM ninos WHERE nombre = 'Sofía'")).scalar()
    assert client.get(f"/especialista/ninos/{otro}/reporte", headers=h).status_code == 404
    assert _contar(db, "auditoria_accesos", "accion = 'consultado'") >= 2


def test_el_padre_demo_puede_entrar_y_abrir_la_zona(client, db, contenido_demo):
    demo.crear_demo(db)
    t = client.post("/auth/login", json={"email": demo.EMAIL_PADRE, "password": demo.CLAVE_DEMO})
    assert t.status_code == 200
    h = {"Authorization": f"Bearer {t.json()['access_token']}"}
    assert client.post("/auth/pin/verificar", json={"pin": demo.PIN_DEMO}, headers=h).status_code == 200
    assert len(client.get("/ninos", headers=h).json()) == 3


def test_se_puede_repetir_sin_duplicar(db, contenido_demo):
    demo.crear_demo(db)
    demo.crear_demo(db)
    assert _contar(db, "usuarios", "rol = 'padre'") == 1
    assert _contar(db, "ninos") == 3


def test_borrar_elimina_lo_demo_y_no_toca_otras_cuentas(db, registrar, nino_de, contenido_demo):
    nino_de(registrar("real@test.pe"))
    demo.crear_demo(db)
    assert demo.main(["--borrar"]) == 0
    assert _contar(db, "usuarios", "email IN ('demo.padre@example.com','demo.especialista@example.com')") == 0
    assert _contar(db, "ninos", "nombre IN ('Sofía','Mateo')") == 0
    assert _contar(db, "usuarios", "email = 'real@test.pe'") == 1
    assert _contar(db, "ninos", "nombre = 'Luis'") == 1       # el niño de la cuenta real sigue ahí


def test_sin_contenido_activo_explica_que_hacer(db):
    with pytest.raises(demo.DemoNoPosible, match="ACTIVOS"):
        demo.crear_demo(db)
    assert _contar(db, "usuarios") == 0


def test_activar_contenido_marca_que_no_hubo_revision_docente(db):
    for hab in HABILIDADES:
        db.execute(text("""INSERT INTO ejercicios (codigo, habilidad, nivel, contenido)
                           VALUES (:c, :h, 1, CAST(:j AS jsonb))"""),
                   {"c": f"{hab}-borrador", "h": hab,
                    "j": '{"tipo":"opcion_multiple","enunciado":"x","opciones":["a","b"],"correcta":0}'})
    db.commit()
    assert demo.activar_borradores(db, HABILIDADES) == len(HABILIDADES)
    revisores = set(db.execute(text("SELECT revisado_por FROM ejercicios")).scalars())
    assert revisores == {demo.REVISOR_DEMO}


""" def test_se_niega_en_produccion(db, contenido_demo, monkeypatch):
    monkeypatch.setattr(get_settings(), "entorno", "produccion")
    with pytest.raises(demo.DemoNoPosible, match="produccion"):
        demo.crear_demo(db)
    assert demo.main([]) == 1
    assert _contar(db, "usuarios") == 0 """