from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import text


@pytest.fixture
def caso(client, registrar, con_zona, nino_de, especialista_de):
    padre = registrar("padre@test.pe")
    zona = con_zona(padre)
    nino = nino_de(padre, nombre="Ana")
    esp = especialista_de("doc@test.pe")
    r = client.post("/accesos", headers=zona, json={"nino_id": nino, "email": "doc@test.pe", "alcance": "resumen",
                                                     "dias": 30, "acepta_compartir": True})
    assert r.status_code == 201, r.text
    return {"padre": padre, "zona": zona, "esp": esp, "nino": nino, "acceso": r.json()["id"]}


def _en(minutos):
    return (datetime.now(timezone.utc) + timedelta(minutes=minutos)).isoformat()


def test_el_padre_necesita_la_zona_y_otros_no_entran(client, caso, especialista_de):
    url = f"/comunicacion/accesos/{caso['acceso']}/mensajes"
    assert client.get(url, headers=caso["padre"]).status_code == 403          # sin PIN no
    assert client.get(url, headers=caso["zona"]).status_code == 200
    assert client.get(url, headers=caso["esp"]).status_code == 200
    otro = especialista_de("otro@test.pe")
    assert client.get(url, headers=otro).status_code == 404


def test_mensajes_recomendaciones_y_no_leidos(client, caso):
    url = f"/comunicacion/accesos/{caso['acceso']}/mensajes"
    assert client.post(url, headers=caso["zona"], json={"texto": "Hola, ¿cómo lo ve?"}).status_code == 204
    assert client.post(url, headers=caso["zona"], json={"texto": "x", "tipo": "recomendacion"}).status_code == 409
    assert client.post(url, headers=caso["esp"], json={"texto": "Restas nivel 1, 10 min al día", "tipo": "recomendacion"}).status_code == 204
    assert client.get("/comunicacion/pendientes", headers=caso["zona"]).json()["mensajes"] == 1
    m = client.get(url, headers=caso["zona"]).json()
    assert [x["tipo"] for x in m] == ["mensaje", "recomendacion"] and m[0]["mio"] and not m[1]["mio"]
    assert client.get("/comunicacion/pendientes", headers=caso["zona"]).json()["mensajes"] == 0
    rec = client.get(f"/comunicacion/recomendaciones?nino_id={caso['nino']}", headers=caso["padre"]).json()
    assert rec[0]["texto"].startswith("Restas")


def test_llamadas_requieren_el_permiso_de_la_familia(client, caso):
    url = f"/comunicacion/accesos/{caso['acceso']}/citas"
    r = client.post(url, headers=caso["esp"], json={"modo": "video", "inicio": _en(5), "duracion_min": 30})
    assert r.status_code == 409 and "Permisos" in r.json()["detail"]
    r = client.post(url, headers=caso["esp"], json={"modo": "externa", "inicio": _en(5), "duracion_min": 30, "enlace": "https://meet.google.com/abc"})
    assert r.status_code == 201
    assert client.put("/consentimientos/llamadas", headers=caso["padre"], json={"aceptado": True}).status_code == 200
    assert client.post(url, headers=caso["esp"], json={"modo": "audio", "inicio": _en(5), "duracion_min": 30}).status_code == 201


def test_confirmar_y_unirse_a_una_videollamada(client, caso):
    client.put("/consentimientos/llamadas", headers=caso["padre"], json={"aceptado": True})
    cita = client.post(f"/comunicacion/accesos/{caso['acceso']}/citas", headers=caso["esp"],
                       json={"modo": "video", "inicio": _en(5), "duracion_min": 30, "nota": "Ver avances"}).json()
    assert client.get(f"/comunicacion/citas/{cita['id']}/unirse", headers=caso["zona"]).status_code == 409   # sin confirmar
    assert client.post(f"/comunicacion/citas/{cita['id']}/confirmar", headers=caso["esp"]).status_code == 409  # quien propuso no confirma
    assert client.post(f"/comunicacion/citas/{cita['id']}/confirmar", headers=caso["zona"]).json()["estado"] == "confirmada"
    url = client.get(f"/comunicacion/citas/{cita['id']}/unirse", headers=caso["zona"]).json()["url"]
    assert url.startswith("https://meet.jit.si/neurobridge-") and "Ana" not in url


def test_cita_en_el_pasado_y_datos_invalidos(client, caso):
    url = f"/comunicacion/accesos/{caso['acceso']}/citas"
    assert client.post(url, headers=caso["esp"], json={"modo": "externa", "inicio": _en(-60), "duracion_min": 30, "enlace": "https://x.pe"}).status_code == 409
    assert client.post(url, headers=caso["esp"], json={"modo": "externa", "inicio": _en(10), "duracion_min": 30, "enlace": "http://inseguro"}).status_code == 422
    assert client.post(url, headers=caso["esp"], json={"modo": "video", "inicio": _en(10), "duracion_min": 5}).status_code == 422


def test_al_revocar_queda_en_solo_lectura(client, caso, db):
    url = f"/comunicacion/accesos/{caso['acceso']}/mensajes"
    client.post(url, headers=caso["esp"], json={"texto": "Hola"})
    assert client.delete(f"/accesos/{caso['acceso']}", headers=caso["zona"]).status_code == 204
    assert client.post(url, headers=caso["esp"], json={"texto": "¿Sigo?"}).status_code == 409
    assert len(client.get(url, headers=caso["zona"]).json()) == 1       # se puede leer lo anterior
    assert client.get("/comunicacion/accesos", headers=caso["esp"]).json()[0]["estado"] == "revocado"


def test_borrar_la_familia_borra_la_conversacion(client, caso, db):
    client.post(f"/comunicacion/accesos/{caso['acceso']}/mensajes", headers=caso["esp"], json={"texto": "Hola"})
    db.execute(text("DELETE FROM usuarios WHERE email = 'padre@test.pe'"))
    db.commit()
    assert db.execute(text("SELECT count(*) FROM mensajes_acceso")).scalar() == 0
