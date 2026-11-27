import pytest
from sqlalchemy import text

from app.core import google_auth

CLAVE = "Clave-larga-123"


@pytest.fixture
def google(monkeypatch):
    """Simula la respuesta de Google. En la prueba se cambian las 'claims' o se fija un error."""
    estado = {"claims": {"sub": "sub-1", "email": "gente@gmail.com"}, "error": None}

    def falso(credential):
        if estado["error"]:
            raise estado["error"]
        return dict(estado["claims"])

    monkeypatch.setattr(google_auth, "verificar_credencial", falso)
    return estado


def entrar(client, acepta=False):
    return client.post("/auth/google", json={"credential": "x" * 30, "acepta_terminos": acepta})


def cabeceras(r):
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_cuenta_nueva_necesita_aceptar_los_terminos(client, google, db):
    r = entrar(client)
    assert r.status_code == 409 and r.json()["detail"]["codigo"] == "terminos_requeridos"
    assert db.execute(text("SELECT count(*) FROM usuarios")).scalar_one() == 0


def test_crea_la_cuenta_con_el_correo_ya_confirmado(client, google, db):
    r = entrar(client, acepta=True)
    assert r.status_code == 200 and "nb_refresh" in r.headers["set-cookie"]
    fila = db.execute(text("SELECT email::text AS email, rol, email_verificado, tiene_password, google_sub "
                           "FROM usuarios")).one()
    assert (fila.email, fila.rol, fila.email_verificado, fila.tiene_password, fila.google_sub) == (
        "gente@gmail.com", "padre", True, False, "sub-1")
    assert db.execute(text("SELECT count(*) FROM consentimientos WHERE tipo = 'terminos' AND aceptado")).scalar_one() == 1
    me = client.get("/auth/yo", headers=cabeceras(r)).json()
    assert me["tiene_password"] is False


def test_la_cuenta_de_google_no_tiene_una_contraseña_adivinable(client, google):
    entrar(client, acepta=True)
    for intento in ("", "password123456", CLAVE):
        r = client.post("/auth/login", json={"email": "gente@gmail.com", "password": intento})
        assert r.status_code in (401, 422)


def test_vuelve_a_entrar_sin_aceptar_otra_vez(client, google):
    entrar(client, acepta=True)
    assert entrar(client).status_code == 200


def test_une_una_cuenta_existente_con_correo_confirmado(client, google, registrar, db):
    registrar("gente@gmail.com", CLAVE)
    db.execute(text("UPDATE usuarios SET email_verificado = true"))
    db.commit()
    assert entrar(client).status_code == 200
    assert db.execute(text("SELECT google_sub FROM usuarios")).scalar_one() == "sub-1"
    assert client.post("/auth/login", json={"email": "gente@gmail.com", "password": CLAVE}).status_code == 200


def test_si_el_correo_nunca_se_confirmo_se_anula_la_contraseña_anterior(client, google, registrar, db):
    """Defensa contra quien registró el Gmail de otra persona antes de que ella llegara."""
    viejo = registrar("gente@gmail.com", CLAVE)          # cuenta sin confirmar
    assert entrar(client).status_code == 200
    assert client.post("/auth/login", json={"email": "gente@gmail.com", "password": CLAVE}).status_code == 401
    assert client.get("/auth/yo", headers=viejo).status_code == 401      # y su sesión anterior se cierra
    assert db.execute(text("SELECT email_verificado FROM usuarios")).scalar_one() is True


def test_otro_google_no_toma_una_cuenta_ya_vinculada(client, google):
    entrar(client, acepta=True)
    google["claims"] = {"sub": "sub-OTRO", "email": "gente@gmail.com"}
    assert entrar(client, acepta=True).status_code == 409


def test_credencial_invalida(client, google):
    google["error"] = google_auth.CredencialInvalida()
    assert entrar(client, acepta=True).status_code == 401


def test_google_sin_configurar(client, google):
    google["error"] = google_auth.NoConfigurado()
    assert entrar(client, acepta=True).status_code == 501


def test_la_credencial_debe_tener_un_tamano_razonable(client, google):
    assert client.post("/auth/google", json={"credential": "corta"}).status_code == 422
    assert client.post("/auth/google", json={"credential": "x" * 5000}).status_code == 422


def test_cuenta_de_google_define_su_pin_sin_contraseña(client, google):
    h = cabeceras(entrar(client, acepta=True))
    assert client.put("/auth/pin", json={"pin": "1234"}, headers=h).status_code == 204
    # Para cambiarlo hay que demostrar el PIN actual
    assert client.put("/auth/pin", json={"pin": "4321"}, headers=h).status_code == 403
    assert client.put("/auth/pin", json={"pin": "4321", "pin_actual": "0000"}, headers=h).status_code == 403
    assert client.put("/auth/pin", json={"pin": "4321", "pin_actual": "1234"}, headers=h).status_code == 204
    assert client.post("/auth/pin/verificar", json={"pin": "4321"}, headers=h).status_code == 200


def test_cuenta_con_contraseña_sigue_exigiendola_para_el_pin(client, registrar):
    h = registrar("papa@test.pe", CLAVE)
    assert client.put("/auth/pin", json={"pin": "1234"}, headers=h).status_code == 403
    assert client.put("/auth/pin", json={"pin": "1234", "password": CLAVE}, headers=h).status_code == 204


def test_la_cuenta_de_google_puede_crear_una_contraseña_con_recuperar(client, google, buzon):
    import re
    entrar(client, acepta=True)
    client.post("/auth/olvide-password", json={"email": "gente@gmail.com"})
    codigo = re.search(r"\b(\d{6})\b", buzon[-1]["texto"]).group(1)
    r = client.post("/auth/restablecer-password",
                    json={"email": "gente@gmail.com", "codigo": codigo, "nueva_password": "Una-clave-larga-7"})
    assert r.status_code == 204
    login = client.post("/auth/login", json={"email": "gente@gmail.com", "password": "Una-clave-larga-7"})
    assert login.status_code == 200

@pytest.mark.parametrize("rol", ["especialista", "admin"])
def test_especialista_y_admin_no_entran_con_google(client, google, registrar, db, rol):
    registrar("gente@gmail.com", CLAVE)
    db.execute(text("UPDATE usuarios SET rol = :r, email_verificado = true"), {"r": rol})
    db.commit()
    r = entrar(client)
    assert r.status_code == 403
    # Y la cuenta no queda vinculada a Google
    assert db.execute(text("SELECT google_sub FROM usuarios")).scalar_one() is None
