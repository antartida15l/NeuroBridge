"""Metas con recompensa, plan del especialista aplicado a la sesión y momento de oro."""
from sqlalchemy import text

from test_aprendizaje import SUMA, _jugar  # pytest añade tests/ al path (sin __init__.py)
from app.modules.aprendizaje.service import momento_oro


def _acceso(client, zona, nino):
    r = client.post("/accesos", headers=zona, json={"nino_id": nino, "email": "doc@test.pe", "alcance": "completo",
                                                    "dias": 30, "acepta_compartir": True})
    assert r.status_code == 201, r.text


def test_meta_avanza_con_las_sesiones_y_se_cumple(client, registrar, con_zona, nino_de, contenido_activo):
    padre = registrar()
    zona = con_zona(padre)
    nino = nino_de(padre)
    assert client.post("/metas", headers=padre, json={"nino_id": nino, "tipo": "sesiones", "objetivo": 2,
                                                      "recompensa": "Ir al parque"}).status_code == 403  # sin PIN
    r = client.post("/metas", headers=zona, json={"nino_id": nino, "tipo": "sesiones", "objetivo": 2, "recompensa": "Ir al parque"})
    assert r.status_code == 201, r.text
    assert r.json()["avance"] == 0 and r.json()["estado"] == "activa"

    _jugar(client, padre, nino, contenido_activo["ids"])
    m = client.get(f"/metas/ninos/{nino}/vigentes", headers=padre).json()[0]
    assert m["avance"] == 1 and not m["cumplida"]
    _jugar(client, padre, nino, contenido_activo["ids"])
    m = client.get(f"/metas/ninos/{nino}/vigentes", headers=padre).json()[0]
    assert m["cumplida"] and m["estado"] == "cumplida" and m["recompensa"] == "Ir al parque"


def test_metas_validan_y_se_cancelan(client, registrar, con_zona, nino_de):
    padre = registrar()
    zona = con_zona(padre)
    nino = nino_de(padre)
    assert client.post("/metas", headers=zona, json={"nino_id": nino, "tipo": "sesiones", "objetivo": 999,
                                                     "recompensa": "Algo"}).status_code == 422
    ids = [client.post("/metas", headers=zona, json={"nino_id": nino, "tipo": "aciertos", "objetivo": 10,
                                                     "recompensa": f"Premio {i}"}).json()["id"] for i in range(3)]
    assert client.post("/metas", headers=zona, json={"nino_id": nino, "tipo": "aciertos", "objetivo": 10,
                                                     "recompensa": "Otro"}).status_code == 409
    assert client.delete(f"/metas/{ids[0]}", headers=zona).status_code == 204
    assert client.get(f"/metas?nino_id={nino}", headers=zona).json()[-1]["estado"] == "cancelada"
    otro = con_zona(registrar("otro@test.pe"))
    assert client.delete(f"/metas/{ids[1]}", headers=otro).status_code == 404


def test_plan_del_especialista_se_aplica_y_la_familia_lo_quita(client, registrar, con_zona, nino_de, especialista_de, contenido_activo, db):
    padre = registrar()
    zona = con_zona(padre)
    nino = nino_de(padre)
    esp = especialista_de("doc@test.pe")
    plan = {"habilidad": SUMA, "estilo": "visual", "preguntas": 6, "nivel_max": 1, "indicacion": "Usar dibujos y pausas."}
    assert client.post(f"/especialista/planes/ninos/{nino}", headers=esp, json=plan).status_code == 404  # sin acceso
    _acceso(client, zona, nino)
    r = client.post(f"/especialista/planes/ninos/{nino}", headers=esp, json=plan)
    assert r.status_code == 201, r.text
    assert "estilo visual" in r.json()["resumen"]
    guardado = db.execute(text("SELECT indicacion FROM planes_trabajo")).scalar_one()
    assert "dibujos" not in guardado   # cifrada

    s = client.post("/sesiones", headers=padre, json={"nino_id": nino, "habilidad": SUMA}).json()
    assert s["ajustes"]["estilo"] == "visual" and s["ajustes"]["ejercicios_objetivo"] == 6
    assert s["ajustes"]["estilo_origen"] == "especialista"

    planes = client.get(f"/planes/ninos/{nino}", headers=padre).json()
    assert planes[0]["indicacion"] == "Usar dibujos y pausas."
    assert client.delete(f"/planes/ninos/{nino}/{planes[0]['id']}", headers=zona).status_code == 204
    assert client.get(f"/planes/ninos/{nino}", headers=padre).json() == []


def test_momento_de_oro():
    s = lambda f, p, a, d: {"precision": p, "atencion": a, "duracion_s": d, "franja": f}  # noqa: E731
    assert momento_oro([s("manana", 0.9, 0.8, 300)], []) is None
    m = momento_oro([s("manana", 0.9, 0.8, 300), s("manana", 0.85, 0.7, 320),
                     s("tarde", 0.5, 0.4, 800), s("tarde", 0.6, 0.5, 780)], [])
    assert m["franja"] == "manana" and m["minutos"] == 5 and "mañana" in m["texto"]
    # Si la atención cae en el minuto 4, no recomienda más que eso
    caida = [{"minuto": i, "atencion": a} for i, a in enumerate([0.8, 0.8, 0.75, 0.7, 0.5, 0.4])]
    m = momento_oro([s("tarde", 0.8, 0.7, 700), s("tarde", 0.8, 0.7, 700), s("tarde", 0.8, 0.7, 700)], caida)
    assert m["minutos"] == 4
