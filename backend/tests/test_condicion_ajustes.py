"""La condición declarada elige el filtro de la cámara (y las animaciones calmadas en TEA)."""
import pytest


def _ajuste(client, padre, nino):
    return client.get("/preferencias-avisos", headers=padre).json()["ninos"].get(nino)


@pytest.mark.parametrize("condicion, perfil, animaciones", [
    ("tdah", "tdah", "normales"), ("tea", "tea", "calmadas"),
])
def test_al_registrar_con_tdah_o_tea_la_camara_usa_su_filtro(client, registrar, nino_de, condicion, perfil, animaciones):
    padre = registrar("padre@test.pe")
    nino = nino_de(padre, condicion=condicion)
    a = _ajuste(client, padre, nino)
    assert a["perfil"] == perfil and a["animaciones"] == animaciones
    assert a["estilo"] == "mixto"  # lo demás queda con sus valores por defecto


@pytest.mark.parametrize("condicion", ["ninguna", "dislexia", "discalculia", "otra", "prefiero_no_decir"])
def test_las_demas_condiciones_usan_el_filtro_estandar(client, registrar, nino_de, condicion):
    padre = registrar("padre@test.pe")
    nino = nino_de(padre, condicion=condicion)
    a = _ajuste(client, padre, nino)
    assert a is None or a["perfil"] == "estandar"


def test_cambiar_la_condicion_cambia_el_filtro_y_conserva_lo_demas(client, registrar, con_zona, nino_de, db):
    from sqlalchemy import text
    padre = registrar("padre@test.pe")
    zona = con_zona(padre)
    nino = nino_de(padre, condicion="tdah")
    p = client.get("/preferencias-avisos", headers=padre).json()
    p["ninos"][nino]["estilo"] = "visual"
    assert client.put("/preferencias-avisos", headers=zona, json=p).status_code == 200

    assert client.patch(f"/ninos/{nino}", headers=zona, json={"condicion": "tea"}).status_code == 200
    a = _ajuste(client, padre, nino)
    assert a["perfil"] == "tea" and a["animaciones"] == "calmadas" and a["estilo"] == "visual"
    assert db.execute(text("SELECT perfil FROM ninos WHERE id = CAST(:n AS uuid)"), {"n": nino}).scalar() == "tea"

    assert client.patch(f"/ninos/{nino}", headers=zona, json={"condicion": "dislexia"}).status_code == 200
    a = _ajuste(client, padre, nino)
    assert a["perfil"] == "estandar" and a["estilo"] == "visual"
    assert db.execute(text("SELECT perfil FROM ninos WHERE id = CAST(:n AS uuid)"), {"n": nino}).scalar() == "dislexia"


def test_cambiar_solo_el_nombre_no_toca_el_filtro(client, registrar, con_zona, nino_de):
    padre = registrar("padre@test.pe")
    zona = con_zona(padre)
    nino = nino_de(padre, condicion="tdah")
    p = client.get("/preferencias-avisos", headers=padre).json()
    p["ninos"][nino]["perfil"] = "estandar"  # la familia lo cambió a mano
    client.put("/preferencias-avisos", headers=zona, json=p)
    assert client.patch(f"/ninos/{nino}", headers=zona, json={"nombre": "Luis Ángel"}).status_code == 200
    assert _ajuste(client, padre, nino)["perfil"] == "estandar"


# ---------- Varias condiciones a la vez ----------
from app.modules.ninos import service as ninos_service  # noqa: E402


@pytest.mark.parametrize("entrada, normal", [
    (["dislexia", "tdah"], ["tdah", "dislexia"]),            # orden fijo
    (["tdah", "tdah"], ["tdah"]),                            # sin repetir
    (["ninguna", "tea"], ["tea"]),                           # «ninguna» no se combina
    (["prefiero_no_decir", "ninguna"], ["ninguna"]),
    ([], ["ninguna"]),
    ("tea", ["tea"]),
])
def test_normalizar(entrada, normal):
    assert ninos_service.normalizar(entrada) == normal


@pytest.mark.parametrize("condiciones, apoyo, camara", [
    (["tdah", "tea"], "tdah", "tea"),           # cámara: TEA (la más prudente); ritmo: el más corto (TDAH 10/5)
    (["tea", "dislexia"], "dislexia", "tea"),   # pausa cada 8 en vez de 10
    (["tdah", "dislexia"], "tdah", "tdah"),
    (["dislexia", "discalculia"], "dislexia", "estandar"),
    (["otra"], "general", "estandar"),
])
def test_combinaciones(condiciones, apoyo, camara):
    assert ninos_service.perfil_para(condiciones) == apoyo
    assert ninos_service.camara_para(condiciones) == camara


def test_registrar_y_leer_varias_condiciones(client, registrar, con_zona, db):
    from sqlalchemy import text
    padre = registrar("padre@test.pe")
    zona = con_zona(padre)
    r = client.post("/ninos", headers=zona, json={"nombre": "Ana", "edad": 7, "condiciones": ["tea", "tdah"]})
    assert r.status_code == 201, r.text
    nino = r.json()["id"]
    c = client.get(f"/ninos/{nino}/condicion", headers=zona).json()
    assert c == {"condicion": "tdah", "condiciones": ["tdah", "tea"]}
    a = _ajuste(client, padre, nino)
    assert a["perfil"] == "tea" and a["animaciones"] == "calmadas"
    assert db.execute(text("SELECT perfil FROM ninos WHERE id = CAST(:n AS uuid)"), {"n": nino}).scalar() == "tdah"
    # La condición nunca sale en la lista de niños (la ve la pantalla del niño)
    assert "condicion" not in client.get("/ninos", headers=padre).json()[0]

    assert client.patch(f"/ninos/{nino}", headers=zona, json={"condiciones": ["dislexia"]}).status_code == 200
    assert client.get(f"/ninos/{nino}/condicion", headers=zona).json()["condiciones"] == ["dislexia"]
    assert _ajuste(client, padre, nino)["perfil"] == "estandar"


def test_condiciones_invalidas(client, registrar, con_zona):
    zona = con_zona(registrar("padre@test.pe"))
    for malo in ([], ["tdah", "inventada"], ["tdah"] * 6):
        assert client.post("/ninos", headers=zona, json={"nombre": "Ana", "edad": 7, "condiciones": malo}).status_code == 422
