from sqlalchemy import text

from app.scripts import crear_admin


def _correr(monkeypatch, correo, clave="Clave-admin-123", clave2=None):
    claves = iter([clave, clave2 or clave])
    monkeypatch.setattr("sys.argv", ["crear_admin", correo])
    monkeypatch.setattr("getpass.getpass", lambda _="": next(claves))
    return crear_admin.main()


def test_crea_admin_que_puede_entrar(client, monkeypatch):
    assert _correr(monkeypatch, "Jefe@Test.pe") == 0
    r = client.post("/auth/login", json={"email": "jefe@test.pe", "password": "Clave-admin-123"})
    assert r.status_code == 200
    h = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert client.get("/admin/resumen", headers=h).status_code == 200


def test_rechaza_clave_corta_o_distinta(monkeypatch, db):
    assert _correr(monkeypatch, "a@test.pe", clave="corta") == 1
    assert _correr(monkeypatch, "a@test.pe", clave="Clave-larga-123", clave2="Otra-clave-123") == 1
    assert db.execute(text("SELECT count(*) FROM usuarios")).scalar() == 0


def test_no_convierte_una_familia_con_ninos(client, registrar, nino_de, monkeypatch, db):
    nino_de(registrar("padre@test.pe"))
    assert _correr(monkeypatch, "padre@test.pe") == 1
    assert db.execute(text("SELECT rol FROM usuarios WHERE email = 'padre@test.pe'")).scalar() == "padre"


def test_convierte_una_cuenta_de_padre_sin_ninos(client, registrar, monkeypatch, db):
    registrar("prueba@test.pe")   # alguien que se registró solo para probar y no creó perfiles
    assert _correr(monkeypatch, "prueba@test.pe") == 0
    assert db.execute(text("SELECT rol FROM usuarios WHERE email = 'prueba@test.pe'")).scalar() == "admin"
    r = client.post("/auth/login", json={"email": "prueba@test.pe", "password": "Clave-admin-123"})
    assert r.status_code == 200