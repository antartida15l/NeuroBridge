"""Compañero que crece, ajuste de dificultad en la sesión, cambios de nivel y controles de la familia."""
from sqlalchemy import text

from test_aprendizaje import SUMA, _jugar  # pytest añade tests/ al path (sin __init__.py)


def test_companero_se_elige_y_crece_con_las_sesiones(client, registrar, nino_de, contenido_activo):
    padre = registrar()
    nino = nino_de(padre)
    c = client.get(f"/aprendizaje/ninos/{nino}/companero", headers=padre).json()
    assert c["animal"] is None and c["xp"] == 0 and c["etapa_nombre"] == "Bebé" and c["permitido"] is True

    assert client.put(f"/aprendizaje/ninos/{nino}/companero", headers=padre,
                      json={"animal": "dragon", "nombre": "Fuego"}).status_code == 422
    assert client.put(f"/aprendizaje/ninos/{nino}/companero", headers=padre,
                      json={"animal": "panda", "nombre": "<script>"}).status_code == 422
    r = client.put(f"/aprendizaje/ninos/{nino}/companero", headers=padre, json={"animal": "panda", "nombre": "Bambú"})
    assert r.status_code == 200 and r.json()["nombre"] == "Bambú"

    _jugar(client, padre, nino, contenido_activo["ids"], aciertos=3)
    c = client.get(f"/aprendizaje/ninos/{nino}/companero", headers=padre).json()
    assert c["xp"] == 3 * 10 + 5 and 0 < c["progreso"] < 1


def test_companero_de_otra_familia_no(client, registrar, nino_de):
    a, b = registrar("a@test.pe"), registrar("b@test.pe")
    nino = nino_de(a)
    assert client.get(f"/aprendizaje/ninos/{nino}/companero", headers=b).status_code == 404
    assert client.put(f"/aprendizaje/ninos/{nino}/companero", headers=b, json={"animal": "zorro", "nombre": "Zas"}).status_code == 404


def test_ajuste_de_nivel_en_la_sesion_queda_explicado(client, registrar, con_zona, nino_de, contenido_activo, db):
    padre = registrar()
    zona = con_zona(padre)
    nino = nino_de(padre)
    ids = contenido_activo["ids"]
    db.execute(text("UPDATE ejercicios SET nivel = 2 WHERE id = CAST(:i AS uuid)"), {"i": ids["suma-3"]["id"]})
    db.commit()
    s = client.post("/sesiones", headers=padre, json={"nino_id": nino, "habilidad": SUMA}).json()
    base = {"nivel_actual": 1, "cantidad": 2, "excluir": [ids["suma-1"]["id"]], "aciertos": 4, "respondidas": 4}

    # Desde el nivel 1 no se puede bajar más
    r = client.post(f"/sesiones/{s['id']}/ajustar-nivel", headers=padre, json={**base, "direccion": "bajar", "motivo": "fallos"})
    assert r.status_code == 200 and r.json()["cambiado"] is False

    r = client.post(f"/sesiones/{s['id']}/ajustar-nivel", headers=padre, json={**base, "direccion": "subir", "motivo": "muy_bien"})
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["cambiado"] and d["nivel"] == 2 and [e["id"] for e in d["ejercicios"]] == [ids["suma-3"]["id"]]
    assert "subió" in d["mensaje"] and "correcta" not in d["ejercicios"][0]

    h = client.get(f"/aprendizaje/ninos/{nino}", headers=zona).json()
    assert h["cambios_nivel"][0]["momento"] == "sesion" and h["cambios_nivel"][0]["a_nivel"] == 2


def test_la_familia_puede_apagar_el_ajuste_en_sesion(client, registrar, con_zona, nino_de, contenido_activo):
    padre = registrar()
    zona = con_zona(padre)
    nino = nino_de(padre)
    r = client.put("/preferencias-avisos", headers=zona, json={"ninos": {nino: {"adaptar_en_sesion": False}}})
    assert r.status_code == 200, r.text
    s = client.post("/sesiones", headers=padre, json={"nino_id": nino, "habilidad": SUMA}).json()
    r = client.post(f"/sesiones/{s['id']}/ajustar-nivel", headers=padre,
                    json={"direccion": "subir", "motivo": "muy_bien", "nivel_actual": 1, "cantidad": 2})
    assert r.status_code == 409


def test_preferencias_de_experiencia(client, registrar, con_zona, nino_de):
    padre = registrar()
    zona = con_zona(padre)
    nino = nino_de(padre)
    r = client.put("/preferencias-avisos", headers=zona, json={"ninos": {nino: {
        "mundos": ["oceano", "espacio", "oceano"], "mundo_fijo": "espacio", "companero": False, "animaciones": "calmadas"}}})
    assert r.status_code == 200, r.text
    n = r.json()["ninos"][nino]
    assert n["mundos"] == ["oceano", "espacio"] and n["mundo_fijo"] == "espacio" and n["animaciones"] == "calmadas"
    assert client.get(f"/aprendizaje/ninos/{nino}/companero", headers=padre).json()["permitido"] is False
    # Mundos inventados o lista vacía: no
    for malo in ({"mundos": ["disney"]}, {"mundos": []}):
        assert client.put("/preferencias-avisos", headers=zona, json={"ninos": {nino: malo}}).status_code == 422


def test_cierre_registra_el_nivel_que_queda(client, registrar, con_zona, nino_de, contenido_activo, db):
    padre = registrar()
    zona = con_zona(padre)
    nino = nino_de(padre)
    # Forzamos un estado a punto de subir: racha 1, dominio alto y suficientes muestras
    db.execute(text("""UPDATE ninos SET dominio = CAST(:d AS jsonb) WHERE id = CAST(:n AS uuid)"""),
               {"d": '{"matematica_suma": {"nivel": 1, "dominio": 0.8, "racha": 1, "ventana": [1,1,1,1,0]}}', "n": nino})
    db.commit()
    _, cierre = _jugar(client, padre, nino, contenido_activo["ids"], aciertos=3)
    assert cierre["kpi"]["dominio"]["nivel_despues"] == 2
    cambios = client.get(f"/aprendizaje/ninos/{nino}", headers=zona).json()["cambios_nivel"]
    assert cambios[0]["momento"] == "cierre" and "subió" in cambios[0]["texto"]
