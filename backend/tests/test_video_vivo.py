import pytest
from sqlalchemy import text

SDP = "v=0 o=- 1 2 IN IP4 127.0.0.1 s=- t=0 0"


@pytest.fixture
def caso(client, registrar, con_zona, nino_de):
    padre = registrar("padre@test.pe")
    zona = con_zona(padre)
    nino = nino_de(padre, nombre="Ana")
    return {"padre": padre, "zona": zona, "nino": nino}


def _permisos(client, padre):
    for t in ("camara", "video_en_vivo"):
        assert client.put(f"/consentimientos/{t}", headers=padre, json={"aceptado": True}).status_code == 200


@pytest.fixture
def jugar(client, caso, contenido_activo, objetivo_3, db):
    """Abre una sesión como cuando el niño está jugando, con la cámara activada."""
    def _jugar():
        r = client.post("/sesiones", headers=caso["padre"], json={"nino_id": caso["nino"], "habilidad": "matematica_suma"})
        assert r.status_code in (200, 201), r.text
        db.execute(text("""UPDATE sesiones SET ajustes = ajustes || '{"camara": true}'::jsonb
                           WHERE nino_id = CAST(:n AS uuid) AND fin IS NULL"""), {"n": caso["nino"]})
        db.commit()
    return _jugar


def test_pedir_ver_necesita_pin_permisos_y_que_este_jugando(client, caso, jugar):
    cuerpo = {"nino_id": caso["nino"]}
    assert client.post("/video-vivo/solicitar", headers=caso["padre"], json=cuerpo).status_code == 403  # sin PIN
    r = client.post("/video-vivo/solicitar", headers=caso["zona"], json=cuerpo)
    assert r.status_code == 409 and "Permisos" in r.json()["detail"]
    _permisos(client, caso["padre"])
    r = client.post("/video-vivo/solicitar", headers=caso["zona"], json=cuerpo)
    assert r.status_code == 409 and "juega" in r.json()["detail"]
    jugar()
    assert client.post("/video-vivo/solicitar", headers=caso["zona"], json=cuerpo).status_code == 201


def test_conexion_completa_y_registro(client, caso, jugar):
    _permisos(client, caso["padre"])
    jugar()
    vid = client.post("/video-vivo/solicitar", headers=caso["zona"], json={"nino_id": caso["nino"]}).json()["id"]
    # El dispositivo del niño (sin PIN) ve la solicitud y publica su oferta
    assert client.get(f"/video-vivo/pendiente?nino_id={caso['nino']}", headers=caso["padre"]).json()["id"] == vid
    assert client.post(f"/video-vivo/{vid}/oferta", headers=caso["padre"], json={"sdp": SDP}).status_code == 204
    # La respuesta solo la da el adulto con PIN
    assert client.post(f"/video-vivo/{vid}/respuesta", headers=caso["padre"], json={"sdp": SDP}).status_code == 403
    assert client.post(f"/video-vivo/{vid}/respuesta", headers=caso["zona"], json={"sdp": SDP}).status_code == 204
    assert client.get(f"/video-vivo/{vid}", headers=caso["padre"]).json()["estado"] == "conectado"
    assert client.post(f"/video-vivo/{vid}/terminar", headers=caso["padre"]).status_code == 204
    e = client.get(f"/video-vivo/{vid}", headers=caso["padre"]).json()
    assert e["estado"] == "terminado" and e["oferta"] is None   # no se guarda nada técnico al terminar
    h = client.get("/video-vivo/historial", headers=caso["zona"]).json()
    assert h[0]["nino_nombre"] == "Ana" and h[0]["conectado"] is True


def test_retirar_el_permiso_corta_la_vista(client, caso, jugar):
    _permisos(client, caso["padre"])
    jugar()
    vid = client.post("/video-vivo/solicitar", headers=caso["zona"], json={"nino_id": caso["nino"]}).json()["id"]
    client.put("/consentimientos/video_en_vivo", headers=caso["padre"], json={"aceptado": False})
    assert client.get(f"/video-vivo/pendiente?nino_id={caso['nino']}", headers=caso["padre"]).json()["id"] is None
    assert client.get(f"/video-vivo/{vid}", headers=caso["padre"]).json()["estado"] == "terminado"


def test_otra_familia_no_puede(client, caso, jugar, registrar, con_zona):
    _permisos(client, caso["padre"])
    jugar()
    vid = client.post("/video-vivo/solicitar", headers=caso["zona"], json={"nino_id": caso["nino"]}).json()["id"]
    otra = registrar("otra@test.pe")
    otra_zona = con_zona(otra)
    assert client.post("/video-vivo/solicitar", headers=otra_zona, json={"nino_id": caso["nino"]}).status_code == 404
    assert client.get(f"/video-vivo/{vid}", headers=otra).status_code == 404
    assert client.get(f"/video-vivo/pendiente?nino_id={caso['nino']}", headers=otra).json()["id"] is None
