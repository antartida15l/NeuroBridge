import pytest

from app.core import claves

REG = {"email": "familia@test.pe", "acepta_terminos": True}


@pytest.mark.parametrize("clave", ["Clave-larga-123", "Mi perro Toby 2024!", "Ñandú.Feliz_88"])
def test_claves_fuertes_valen(clave):
    assert claves.problemas(clave, "familia@test.pe") == []


@pytest.mark.parametrize(
    "clave,falta",
    [
        ("Corta-1", "al menos 10 caracteres"),
        ("clave-larga-123", "una letra mayúscula"),
        ("CLAVE-LARGA-123", "una letra minúscula"),
        ("Clave-larga-abc", "un número"),
        ("ClaveLarga1234", "un símbolo"),
        ("Claaaave-123x", "no repetir"),
        ("Password-123", "muy conocida"),
        ("Familia-2024!", "no incluir tu correo"),
    ],
)
def test_cada_regla_se_detecta(clave, falta):
    assert any(falta in p for p in claves.problemas(clave, "familia@test.pe"))


def test_el_registro_rechaza_una_clave_debil_con_un_mensaje_claro(client):
    r = client.post("/auth/registro", json={**REG, "password": "clave-larga-123"})
    assert r.status_code == 422
    assert "mayúscula" in str(r.json())


def test_el_registro_acepta_una_clave_fuerte(client):
    assert client.post("/auth/registro", json={**REG, "password": "Clave-larga-123"}).status_code in (200, 201)


def test_recuperar_tambien_exige_clave_fuerte(client):
    r = client.post("/auth/restablecer-password",
                    json={"email": "familia@test.pe", "codigo": "123456", "nueva_password": "solominusculas-1"})
    assert r.status_code == 422
