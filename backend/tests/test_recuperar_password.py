import re

import pytest
from sqlalchemy import text

EMAIL = "papa@test.pe"
CLAVE = "clave-larga-123"
NUEVA = "otra-clave-larga-9"


def codigo_de(buzon, n=-1) -> str:
    m = re.search(r"\b(\d{6})\b", buzon[n]["texto"])
    assert m, buzon[n]["texto"]
    return m.group(1)


def olvide(client, email=EMAIL):
    return client.post("/auth/olvide-password", json={"email": email})


def restablecer(client, codigo, nueva=NUEVA, email=EMAIL):
    return client.post("/auth/restablecer-password",
                       json={"email": email, "codigo": codigo, "nueva_password": nueva})


def login(client, clave, email=EMAIL):
    return client.post("/auth/login", json={"email": email, "password": clave})


def uno_incorrecto(bueno: str) -> str:
    return "000000" if bueno != "000000" else "111111"


@pytest.fixture
def cuenta(registrar):
    return registrar(EMAIL, CLAVE)       # devuelve los headers de la sesión original


def test_la_respuesta_es_igual_exista_o_no_el_correo(client, cuenta, buzon):
    a = olvide(client)
    b = olvide(client, "nadie@test.pe")
    assert a.status_code == b.status_code == 202
    assert a.json() == b.json()
    assert len(buzon) == 1 and buzon[0]["destino"] == EMAIL      # solo se envía a quien existe


def test_cambiar_la_contraseña_con_el_codigo(client, cuenta, buzon):
    olvide(client)
    assert restablecer(client, codigo_de(buzon)).status_code == 204
    assert login(client, NUEVA).status_code == 200
    assert login(client, CLAVE).status_code == 401


def test_cambiar_la_contraseña_cierra_las_sesiones_abiertas(client, cuenta, buzon):
    assert client.get("/auth/yo", headers=cuenta).status_code == 200
    olvide(client)
    restablecer(client, codigo_de(buzon))
    assert client.get("/auth/yo", headers=cuenta).status_code == 401


def test_el_codigo_sirve_una_sola_vez(client, cuenta, buzon):
    olvide(client)
    codigo = codigo_de(buzon)
    assert restablecer(client, codigo).status_code == 204
    assert restablecer(client, codigo, nueva="una-tercera-clave-1").status_code == 400
    assert login(client, NUEVA).status_code == 200


def test_cinco_fallos_invalidan_el_codigo(client, cuenta, buzon):
    olvide(client)
    bueno = codigo_de(buzon)
    for _ in range(5):
        assert restablecer(client, uno_incorrecto(bueno)).status_code == 400
    assert restablecer(client, bueno).status_code == 400
    assert login(client, CLAVE).status_code == 200               # la contraseña no cambió


def test_el_codigo_vence(client, cuenta, buzon, db):
    olvide(client)
    db.execute(text("UPDATE codigos_email SET expira_en = now() - INTERVAL '1 second'"))
    db.commit()
    assert restablecer(client, codigo_de(buzon)).status_code == 400


def test_no_se_puede_pedir_codigos_sin_parar(client, cuenta, buzon):
    olvide(client)
    olvide(client)
    assert len(buzon) == 1


def test_la_nueva_contraseña_debe_ser_larga(client, cuenta, buzon):
    olvide(client)
    assert restablecer(client, codigo_de(buzon), nueva="corta").status_code == 422


def test_el_codigo_es_de_esa_cuenta(client, cuenta, registrar, buzon):
    registrar("otro@test.pe", CLAVE)
    olvide(client)
    codigo = codigo_de(buzon)
    assert restablecer(client, codigo, email="otro@test.pe").status_code == 400
    assert login(client, CLAVE, "otro@test.pe").status_code == 200


def test_el_codigo_de_confirmar_correo_no_sirve_para_cambiar_la_contraseña(client, exigir_verificacion, buzon):
    client.post("/auth/registro", json={"email": EMAIL, "password": CLAVE, "acepta_terminos": True})
    codigo_verificar = codigo_de(buzon)
    assert restablecer(client, codigo_verificar).status_code == 400


def test_el_codigo_de_recuperar_no_sirve_para_confirmar_el_correo(client, exigir_verificacion, buzon):
    client.post("/auth/registro", json={"email": EMAIL, "password": CLAVE, "acepta_terminos": True})
    olvide(client)
    codigo_recuperar = codigo_de(buzon)
    r = client.post("/auth/verificar-email", json={"email": EMAIL, "codigo": codigo_recuperar})
    assert r.status_code == 400


def test_recuperar_la_contraseña_tambien_confirma_el_correo(client, exigir_verificacion, buzon):
    client.post("/auth/registro", json={"email": EMAIL, "password": CLAVE, "acepta_terminos": True})
    assert login(client, CLAVE).status_code == 403              # sin confirmar
    buzon.clear()
    olvide(client)
    assert restablecer(client, codigo_de(buzon)).status_code == 204
    assert login(client, NUEVA).status_code == 200