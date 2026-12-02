"""Álbum permanente, ficha «Así aprende» y modo aula del especialista."""
from test_aprendizaje import SUMA, _jugar  # pytest añade tests/ al path (sin __init__.py)


def _jugar_con_premios(client, padre, nino, ids, premios, aciertos=3):
    return _jugar(client, padre, nino, ids, aciertos=aciertos,
                  aprendizaje={"estilo": "visual", "mundo": "oceano", "premios": premios})


def test_album_guarda_cartas_y_no_acepta_inventadas(client, registrar, nino_de, contenido_activo):
    padre = registrar()
    nino = nino_de(padre)
    ids = contenido_activo["ids"]
    _, r = _jugar_con_premios(client, padre, nino, ids, [
        {"carta": "oceano/delfin", "rareza": "normal"}, {"carta": "oceano/delfin", "rareza": "dorada"},
        {"carta": "oceano/inventada", "rareza": "brillante"}])
    assert r["kpi"]["album_nuevas"] == ["oceano/delfin"]
    a = client.get(f"/aprendizaje/ninos/{nino}/album", headers=padre).json()
    assert a["conseguidas"] == 1 and a["total"] == 45
    assert a["cartas"][0]["rareza"] == "dorada" and a["cartas"][0]["veces"] == 2

    # Otra sesión: ya no es nueva y la rareza no baja
    _, r = _jugar_con_premios(client, padre, nino, ids, [{"carta": "oceano/delfin", "rareza": "normal"}])
    assert r["kpi"]["album_nuevas"] == []
    a = client.get(f"/aprendizaje/ninos/{nino}/album", headers=padre).json()
    assert a["cartas"][0]["rareza"] == "dorada" and a["cartas"][0]["veces"] == 3


def test_no_mas_cartas_que_aciertos(client, registrar, nino_de, contenido_activo):
    padre = registrar()
    nino = nino_de(padre)
    premios = [{"carta": f"oceano/{c}", "rareza": "normal"} for c in ("pez", "delfin", "tortuga")]
    _, r = _jugar_con_premios(client, padre, nino, contenido_activo["ids"], premios, aciertos=1)
    assert len(r["kpi"]["album_nuevas"]) == 1


def test_album_de_otra_familia_no(client, registrar, nino_de):
    nino = nino_de(registrar("a@test.pe"))
    assert client.get(f"/aprendizaje/ninos/{nino}/album", headers=registrar("b@test.pe")).status_code == 404


def test_ficha_asi_aprende(client, registrar, con_zona, nino_de, contenido_activo):
    padre = registrar()
    zona = con_zona(padre)
    nino = nino_de(padre)
    for _ in range(2):
        _jugar_con_premios(client, padre, nino, contenido_activo["ids"], [])
    f = client.get(f"/aprendizaje/ninos/{nino}", headers=zona).json()["ficha"]
    assert f["sesiones"] == 2 and f["mundo_favorito"] == "oceano" and f["estilo"] == "mixto"  # el estilo lo fija la sesión
    assert SUMA in f["niveles"]


def test_modo_aula_solo_con_monitoreo(client, registrar, con_zona, nino_de, especialista_de):
    esp = especialista_de("doc@test.pe")
    for i, vivo in enumerate((True, False)):
        p = registrar(f"fam{i}@test.pe")
        z = con_zona(p)
        n = nino_de(p, nombre=f"Niño{i}")
        assert client.post("/accesos", headers=z, json={"nino_id": n, "email": "doc@test.pe", "alcance": "resumen", "dias": 30,
                                                        "acepta_compartir": True, "monitoreo_vivo": vivo}).status_code == 201
    aula = client.get("/especialista/monitoreo/aula", headers=esp).json()
    assert [t["nombre"] for t in aula] == ["Niño0"] and aula[0]["jugando"] is False
    assert client.get("/especialista/monitoreo/aula", headers=registrar("x@test.pe")).status_code == 403
