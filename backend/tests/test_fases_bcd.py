import pytest
from sqlalchemy import text


@pytest.fixture
def caso(client, registrar, con_zona, nino_de, contenido_activo, objetivo_3):
    padre = registrar("padre@test.pe")
    zona = con_zona(padre)
    nino = nino_de(padre, nombre="Ana")
    s = client.post("/sesiones", headers=padre, json={"nino_id": nino, "habilidad": "matematica_suma"})
    assert s.status_code in (200, 201), s.text
    sid = s.json()["id"]
    ejs = client.get(f"/sesiones/{sid}/ejercicios?cantidad=3", headers=padre).json()
    return {"padre": padre, "zona": zona, "nino": nino, "sesion": sid, "ejercicio": ejs[0]["id"]}


RESUMEN = {
    "habilidad": "matematica_suma", "duracion_s": 300, "atencion_media": 0.7, "sin_rostro_pct": 0.05,
    "emociones": {"neutral": 200, "feliz": 60},
    "linea": [{"t": t, "a": 0.8, "e": "neutral"} for t in range(0, 300, 5)],
    "ejercicios": [{"n": 0, "inicio_s": 0, "fin_s": 40, "atencion": 0.8, "emocion": "feliz", "distracciones": 1, "intentos": 2, "acerto": True, "pistas": 1}],
    "eventos": [{"t": 60, "tipo": "aviso"}, {"t": 70, "tipo": "pista"}],
    "apoyo_max": 1,
}


# ---------- Fase B: preferencias de avisos ----------
def test_preferencias_por_defecto_y_solo_con_pin(client, caso):
    p = client.get("/preferencias-avisos", headers=caso["padre"]).json()   # la lee también el equipo del niño
    assert p["sensibilidad"] == "equilibrada" and p["apoyo_automatico"] is True
    nuevo = {**p, "sensibilidad": "tranquila", "voz_distraccion": False, "avisar_padre": ["ausente"]}
    assert client.put("/preferencias-avisos", headers=caso["padre"], json=nuevo).status_code == 403
    assert client.put("/preferencias-avisos", headers=caso["zona"], json=nuevo).status_code == 200
    assert client.get("/preferencias-avisos", headers=caso["padre"]).json()["sensibilidad"] == "tranquila"
    assert client.put("/preferencias-avisos", headers=caso["zona"], json={**nuevo, "sensibilidad": "loca"}).status_code == 422


# ---------- Fase C: emociones por sesión ----------
def test_emociones_con_y_sin_permiso_de_camara(client, caso):
    url = f"/emociones/sesiones/{caso['sesion']}"
    client.put("/consentimientos/camara", headers=caso["padre"], json={"aceptado": True})
    assert client.post(url, headers=caso["padre"], json=RESUMEN).status_code == 204
    assert client.get(url, headers=caso["padre"]).status_code == 403                    # ver requiere PIN
    r = client.get(url, headers=caso["zona"]).json()
    assert r["atencion_media"] == 0.7 and len(r["linea"]) == 60
    client.put("/consentimientos/camara", headers=caso["padre"], json={"aceptado": False})
    client.post(url, headers=caso["padre"], json=RESUMEN)
    r = client.get(url, headers=caso["zona"]).json()
    assert r["atencion_media"] is None and r["emociones"] == {} and r["linea"] == []    # sin permiso no se guarda
    assert r["ejercicios"][0]["pistas"] == 1                                             # lo que no es de la cámara sí


def test_emociones_agregado_y_otra_familia(client, caso, registrar, con_zona):
    client.put("/consentimientos/camara", headers=caso["padre"], json={"aceptado": True})
    client.post(f"/emociones/sesiones/{caso['sesion']}", headers=caso["padre"], json=RESUMEN)
    a = client.get(f"/emociones/ninos/{caso['nino']}?dias=30", headers=caso["zona"]).json()
    assert a["sesiones"] == 1 and a["emociones"][0]["emocion"] == "neutral" and a["pistas"] == 1
    otra = registrar("otra@test.pe")
    assert client.post(f"/emociones/sesiones/{caso['sesion']}", headers=otra, json=RESUMEN).status_code == 404
    assert client.get(f"/emociones/ninos/{caso['nino']}", headers=con_zona(otra)).status_code == 404


def test_resumen_invalido(client, caso):
    malo = {**RESUMEN, "atencion_media": 3}
    assert client.post(f"/emociones/sesiones/{caso['sesion']}", headers=caso["padre"], json=malo).status_code == 422


# ---------- Fase D: pistas graduadas ----------
def test_pistas_graduadas(client, caso, db):
    url = f"/apoyo/sesiones/{caso['sesion']}/ejercicios/{caso['ejercicio']}/pista"
    p1 = client.post(url, headers=caso["padre"], json={"nivel": 1})
    assert p1.status_code == 200 and p1.json()["descartar"] == [] and p1.json()["texto"]
    p2 = client.post(url, headers=caso["padre"], json={"nivel": 2}).json()
    correcta = db.execute(text("SELECT (contenido->>'correcta')::int FROM ejercicios WHERE id = CAST(:e AS uuid)"), {"e": caso["ejercicio"]}).scalar()
    assert correcta not in p2["descartar"]                                                 # nunca quita la correcta
    assert client.post(url, headers=caso["padre"], json={"nivel": 3}).status_code == 422
    assert db.execute(text("SELECT count(*) FROM pistas_usadas")).scalar() == 2


def test_pistas_solo_en_sesion_abierta_y_propia(client, caso, registrar):
    url = f"/apoyo/sesiones/{caso['sesion']}/ejercicios/{caso['ejercicio']}/pista"
    assert client.post(url, headers=registrar("otra@test.pe"), json={"nivel": 1}).status_code == 404
    client.post(f"/sesiones/{caso['sesion']}/cerrar", headers=caso["padre"], json={"respuestas": []})
    assert client.post(url, headers=caso["padre"], json={"nivel": 1}).status_code == 404
