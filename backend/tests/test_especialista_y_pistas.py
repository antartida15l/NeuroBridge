import pytest
from sqlalchemy import text

RESUMEN = {
    "habilidad": "matematica_suma", "duracion_s": 300, "atencion_media": 0.7, "sin_rostro_pct": 0.05,
    "emociones": {"neutral": 200, "feliz": 60},
    "linea": [{"t": t, "a": 0.8, "e": "neutral"} for t in range(0, 300, 5)],
    "ejercicios": [{"n": 0, "inicio_s": 0, "fin_s": 40, "atencion": 0.8, "emocion": "feliz", "distracciones": 1, "intentos": 2, "acerto": True, "pistas": 1}],
    "eventos": [{"t": 60, "tipo": "aviso"}, {"t": 70, "tipo": "frustracion"}],
    "apoyo_max": 1,
}


@pytest.fixture
def base(client, registrar, con_zona, nino_de, especialista_de, contenido_activo, objetivo_3):
    padre = registrar("padre@test.pe")
    zona = con_zona(padre)
    nino = nino_de(padre, nombre="Ana")
    esp = especialista_de("doc@test.pe")
    sid = client.post("/sesiones", headers=padre, json={"nino_id": nino, "habilidad": "matematica_suma"}).json()["id"]
    ejs = client.get(f"/sesiones/{sid}/ejercicios?cantidad=3", headers=padre).json()
    client.put("/consentimientos/camara", headers=padre, json={"aceptado": True})
    assert client.post(f"/emociones/sesiones/{sid}", headers=padre, json=RESUMEN).status_code == 204
    return {"padre": padre, "zona": zona, "nino": nino, "esp": esp, "sesion": sid, "ejercicio": ejs[0]["id"]}


def _dar_acceso(client, b, alcance):
    r = client.post("/accesos", headers=b["zona"], json={"nino_id": b["nino"], "email": "doc@test.pe", "alcance": alcance, "dias": 30, "acepta_compartir": True})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def test_especialista_sin_acceso_no_ve_nada(client, base):
    assert client.get(f"/especialista/emociones/ninos/{base['nino']}", headers=base["esp"]).status_code == 404
    assert client.get(f"/especialista/emociones/sesiones/{base['sesion']}", headers=base["esp"]).status_code == 404
    assert client.get(f"/especialista/emociones/ninos/{base['nino']}", headers=base["padre"]).status_code == 403


def test_alcance_resumen_solo_el_resumen(client, base):
    _dar_acceso(client, base, "resumen")
    a = client.get(f"/especialista/emociones/ninos/{base['nino']}", headers=base["esp"])
    assert a.status_code == 200 and a.json()["sesiones"] == 1
    assert client.get(f"/especialista/emociones/ninos/{base['nino']}/sesiones", headers=base["esp"]).status_code == 403
    assert client.get(f"/especialista/emociones/sesiones/{base['sesion']}", headers=base["esp"]).status_code == 403


def test_alcance_completo_y_revocar(client, base, db):
    acceso = _dar_acceso(client, base, "completo")
    s = client.get(f"/especialista/emociones/ninos/{base['nino']}/sesiones", headers=base["esp"]).json()
    assert s[0]["sesion_id"] == base["sesion"]
    assert client.get(f"/especialista/emociones/sesiones/{base['sesion']}", headers=base["esp"]).json()["atencion_media"] == 0.7
    db.execute(text("UPDATE accesos_especialista SET revocado_en = now() WHERE id = CAST(:a AS uuid)"), {"a": acceso})
    db.commit()
    assert client.get(f"/especialista/emociones/sesiones/{base['sesion']}", headers=base["esp"]).status_code == 404


@pytest.fixture
def admin(registrar, db):
    h = registrar("gestor@test.pe")
    db.execute(text("UPDATE usuarios SET rol = 'admin' WHERE email = 'gestor@test.pe'"))
    db.commit()
    return h


def test_admin_escribe_pistas_y_el_nino_las_recibe(client, base, admin, db):
    eid = base["ejercicio"]
    assert client.get("/admin/apoyo/pistas", headers=base["padre"]).status_code == 403
    assert client.put(f"/admin/apoyo/pistas/{eid}", headers=admin, json={"pista1": "Junta las manzanas y cuéntalas."}).status_code == 204
    assert any(p["id"] == eid and p["pista1"] for p in client.get("/admin/apoyo/pistas?estado=escritas", headers=admin).json())
    url = f"/apoyo/sesiones/{base['sesion']}/ejercicios/{eid}/pista"
    assert client.post(url, headers=base["padre"], json={"nivel": 1}).json()["texto"] == "Junta las manzanas y cuéntalas."
    assert client.delete(f"/admin/apoyo/pistas/{eid}", headers=admin).status_code == 204
    assert client.post(url, headers=base["padre"], json={"nivel": 1}).json()["texto"] != "Junta las manzanas y cuéntalas."
    assert db.execute(text("SELECT count(*) FROM auditoria_admin WHERE accion IN ('editar_pista','quitar_pista')")).scalar() == 2


def test_estadisticas_de_apoyo_son_agregadas(client, base, admin):
    url = f"/apoyo/sesiones/{base['sesion']}/ejercicios/{base['ejercicio']}/pista"
    for n in (1, 2, 2):
        client.post(url, headers=base["padre"], json={"nivel": n})
    e = client.get("/admin/apoyo/estadisticas", headers=admin).json()
    assert e["pistas_30d"] == 3 and e["sesiones_con_pistas_30d"] == 1
    assert "Ana" not in str(e) and "padre@test.pe" not in str(e)
