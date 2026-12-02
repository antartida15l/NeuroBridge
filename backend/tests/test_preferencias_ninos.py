def test_ajustes_por_nino(client, registrar, con_zona, nino_de):
    padre = registrar("padre@test.pe")
    zona = con_zona(padre)
    nino = nino_de(padre, nombre="Ana")
    otra = registrar("otra@test.pe")
    ajeno = nino_de(otra, nombre="Beto")

    p = client.get("/preferencias-avisos", headers=padre).json()
    assert p["ninos"] == {}
    nuevo = {**p, "ninos": {nino: {"perfil": "tea", "leer_en_voz": True}, ajeno: {"perfil": "tdah", "leer_en_voz": False}}}
    r = client.put("/preferencias-avisos", headers=zona, json=nuevo)
    assert r.status_code == 200
    guardado = client.get("/preferencias-avisos", headers=padre).json()["ninos"]
    assert guardado == {nino: {"perfil": "tea", "leer_en_voz": True, "estilo": "mixto", "estilo_auto": False}}       # el niño de otra familia se descarta

    malo = {**p, "ninos": {nino: {"perfil": "otro", "leer_en_voz": True}}}
    assert client.put("/preferencias-avisos", headers=zona, json=malo).status_code == 422
    assert client.put("/preferencias-avisos", headers=zona, json={**p, "ninos": {"no-es-id": {"perfil": "tea"}}}).status_code == 422
