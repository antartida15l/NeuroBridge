import re

import pytest
from sqlalchemy import text

REG = {"email": "nuevo@test.pe", "password": "clave-larga-123", "acepta_terminos": True}


def codigo_de(buzon, n=-1) -> str:
    m = re.search(r"\b(\d{6})\b", buzon[n]["texto"])
    assert m, buzon[n]["texto"]
    return m.group(1)


def registrar_sin_confirmar(client, email=REG["email"]):
    r = client.post("/auth/registro", json={**REG, "email": email})
    assert r.status_code == 201, r.text
    return r


def verificar(client, codigo, email=REG["email"]):
    return client.post("/auth/verificar-email", json={"email": email, "codigo": codigo})


def reenviar(client, email=REG["email"]):
    return client.post("/auth/verificar-email/reenviar", json={"email": email})


def adelantar_reloj(db, minutos=2):
    """Hace que los códigos ya creados parezcan más viejos, para saltarse la espera entre reenvíos."""
    db.execute(text("UPDATE codigos_email SET creado_en = now() - (:m * INTERVAL '1 minute')"),
               {"m": minutos})
    db.commit()


def uno_incorrecto(bueno: str) -> str:
    return "000000" if bueno != "000000" else "111111"


def test_el_registro_pide_confirmar_el_correo_en_vez_de_abrir_sesion(client, exigir_verificacion, buzon):
    r = registrar_sin_confirmar(client)
    assert r.json() == {"access_token": None, "token_type": "bearer", "necesita_verificacion": True}
    assert "set-cookie" not in r.headers
    assert len(buzon) == 1 and buzon[0]["destino"] == REG["email"]
    assert re.fullmatch(r"\d{6}", codigo_de(buzon))


def test_sin_confirmar_no_se_puede_entrar(client, exigir_verificacion, buzon):
    registrar_sin_confirmar(client)
    con_clave_buena = client.post("/auth/login", json={"email": REG["email"], "password": REG["password"]})
    assert con_clave_buena.status_code == 403
    assert con_clave_buena.json()["detail"]["codigo"] == "email_no_verificado"
    # Con la clave mal no se revela ni que la cuenta existe ni que falta confirmarla
    con_clave_mala = client.post("/auth/login", json={"email": REG["email"], "password": "incorrecta-123"})
    assert con_clave_mala.status_code == 401


def test_el_codigo_correcto_activa_la_cuenta_y_abre_sesion(client, exigir_verificacion, buzon, db):
    registrar_sin_confirmar(client)
    r = verificar(client, codigo_de(buzon))
    assert r.status_code == 200 and r.json()["access_token"]
    assert "nb_refresh" in r.headers["set-cookie"]
    h = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert client.get("/auth/yo", headers=h).status_code == 200
    assert db.execute(text("SELECT email_verificado FROM usuarios")).scalar_one() is True
    ahora = client.post("/auth/login", json={"email": REG["email"], "password": REG["password"]})
    assert ahora.status_code == 200


def test_un_codigo_se_usa_una_sola_vez(client, exigir_verificacion, buzon):
    registrar_sin_confirmar(client)
    codigo = codigo_de(buzon)
    assert verificar(client, codigo).status_code == 200
    assert verificar(client, codigo).status_code == 400


def test_un_intento_fallido_no_gasta_el_codigo(client, exigir_verificacion, buzon):
    registrar_sin_confirmar(client)
    bueno = codigo_de(buzon)
    assert verificar(client, uno_incorrecto(bueno)).status_code == 400
    assert verificar(client, bueno).status_code == 200


def test_cinco_intentos_fallidos_invalidan_el_codigo(client, exigir_verificacion, buzon):
    registrar_sin_confirmar(client)
    bueno = codigo_de(buzon)
    for _ in range(5):
        assert verificar(client, uno_incorrecto(bueno)).status_code == 400
    assert verificar(client, bueno).status_code == 400      # ya no sirve ni el correcto


def test_el_codigo_vence(client, exigir_verificacion, buzon, db):
    registrar_sin_confirmar(client)
    db.execute(text("UPDATE codigos_email SET expira_en = now() - INTERVAL '1 second'"))
    db.commit()
    assert verificar(client, codigo_de(buzon)).status_code == 400


def test_reenviar_da_un_codigo_nuevo_y_anula_el_anterior(client, exigir_verificacion, buzon, db):
    registrar_sin_confirmar(client)
    adelantar_reloj(db)
    assert reenviar(client).status_code == 202
    assert len(buzon) == 2
    assert db.execute(text("SELECT count(*) FROM codigos_email WHERE usado_en IS NULL")).scalar_one() == 1
    assert verificar(client, codigo_de(buzon)).status_code == 200


def test_no_se_puede_reenviar_sin_esperar(client, exigir_verificacion, buzon):
    registrar_sin_confirmar(client)
    assert reenviar(client).status_code == 202            # responde igual, pero no envía
    assert len(buzon) == 1


def test_maximo_cinco_codigos_por_hora(client, exigir_verificacion, buzon, db):
    registrar_sin_confirmar(client)
    for _ in range(4):
        adelantar_reloj(db)
        reenviar(client)
    assert len(buzon) == 5
    adelantar_reloj(db)
    reenviar(client)
    assert len(buzon) == 5


def test_reenviar_no_revela_si_el_correo_existe(client, exigir_verificacion, buzon):
    registrar_sin_confirmar(client)
    buzon.clear()
    existente = reenviar(client)
    inexistente = reenviar(client, "nadie@test.pe")
    assert existente.status_code == inexistente.status_code == 202
    assert existente.json() == inexistente.json()
    assert buzon == []                                    # (el existente aún estaba en espera)


def test_el_codigo_de_otra_persona_no_sirve(client, exigir_verificacion, buzon):
    registrar_sin_confirmar(client, "a@test.pe")
    codigo_a = codigo_de(buzon)
    registrar_sin_confirmar(client, "b@test.pe")
    assert verificar(client, codigo_a, "b@test.pe").status_code == 400


def test_un_correo_inexistente_recibe_el_mismo_error(client, exigir_verificacion):
    assert verificar(client, "123456", "nadie@test.pe").status_code == 400


@pytest.mark.parametrize("codigo", ["12345", "1234567", "abcdef", ""])
def test_formato_del_codigo(client, codigo):
    assert verificar(client, codigo).status_code == 422