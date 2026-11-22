import pytest
from sqlalchemy import text


@pytest.fixture
def admin(registrar, db):
    h = registrar("gestor@test.pe")
    db.execute(text("UPDATE usuarios SET rol = 'admin' WHERE email = 'gestor@test.pe'"))
    db.commit()
    return h


def _id(db, email):
    return db.execute(text("SELECT id::text FROM usuarios WHERE email = :e"), {"e": email}).scalar()


def test_solo_el_admin_entra(client, registrar, admin):
    padre = registrar("padre@test.pe")
    for ruta in ("/admin/gestion/cuentas", "/admin/gestion/estadisticas"):
        assert client.get(ruta, headers=padre).status_code == 403
        assert client.get(ruta).status_code == 401
        assert client.get(ruta, headers=admin).status_code == 200


def test_listar_filtrar_y_no_muestra_datos_de_ninos(client, registrar, nino_de, admin):
    padre = registrar("padre@test.pe")
    nino_de(padre, nombre="Luisito")
    cuentas = client.get("/admin/gestion/cuentas", headers=admin).json()
    fila = next(c for c in cuentas if c["email"] == "padre@test.pe")
    assert fila["rol"] == "padre" and fila["ninos"] == 1
    assert "Luisito" not in str(cuentas)
    assert [c["email"] for c in client.get("/admin/gestion/cuentas?rol=padre&q=PADRE", headers=admin).json()] == ["padre@test.pe"]


def test_crear_cuenta_envia_codigo_y_queda_auditado(client, admin, buzon, db):
    r = client.post("/admin/gestion/cuentas", headers=admin, json={"email": "Doc@Test.pe", "rol": "especialista"})
    assert r.status_code == 201
    assert db.execute(text("SELECT rol FROM usuarios WHERE email = 'doc@test.pe'")).scalar() == "especialista"
    assert any("doc@test.pe" in str(m) for m in buzon)
    assert client.post("/admin/gestion/cuentas", headers=admin, json={"email": "doc@test.pe", "rol": "padre"}).status_code == 409
    assert db.execute(text("SELECT count(*) FROM auditoria_admin WHERE accion = 'crear_cuenta'")).scalar() == 1


@pytest.mark.parametrize("cuerpo", [{"email": "no-es-correo", "rol": "padre"}, {"email": "a@b.pe", "rol": "admin"}, {"email": "a@b.pe", "rol": "padre", "x": 1}])
def test_crear_con_datos_invalidos(client, admin, cuerpo):
    assert client.post("/admin/gestion/cuentas", headers=admin, json=cuerpo).status_code == 422


def test_cambiar_rol_y_reglas(client, registrar, nino_de, admin, db):
    padre = registrar("padre@test.pe")
    nino_de(padre)
    otro = registrar("otro@test.pe")
    con_ninos, sin_ninos = _id(db, "padre@test.pe"), _id(db, "otro@test.pe")
    assert client.patch(f"/admin/gestion/cuentas/{con_ninos}", headers=admin, json={"rol": "especialista"}).status_code == 409
    assert client.patch(f"/admin/gestion/cuentas/{sin_ninos}", headers=admin, json={"rol": "especialista"}).status_code == 204
    assert db.execute(text("SELECT rol FROM usuarios WHERE email = 'otro@test.pe'")).scalar() == "especialista"
    # Al cambiar el rol se cierran sus sesiones: el token viejo deja de servir
    assert client.get("/auth/yo", headers=otro).status_code == 401


def test_no_se_tocan_cuentas_de_admin(client, admin, db):
    yo = _id(db, "gestor@test.pe")
    assert client.delete(f"/admin/gestion/cuentas/{yo}", headers=admin).status_code == 403
    assert client.patch(f"/admin/gestion/cuentas/{yo}", headers=admin, json={"rol": "padre"}).status_code == 403


def test_cerrar_sesiones_invalida_el_token(client, registrar, admin, db):
    padre = registrar("padre@test.pe")
    assert client.post(f"/admin/gestion/cuentas/{_id(db, 'padre@test.pe')}/cerrar-sesiones", headers=admin).status_code == 204
    assert client.get("/auth/yo", headers=padre).status_code == 401


def test_eliminar_borra_todo_en_cascada(client, registrar, nino_de, admin, db):
    padre = registrar("padre@test.pe")
    nino_de(padre)
    assert client.delete(f"/admin/gestion/cuentas/{_id(db, 'padre@test.pe')}", headers=admin).status_code == 204
    assert db.execute(text("SELECT count(*) FROM ninos")).scalar() == 0
    assert client.delete("/admin/gestion/cuentas/00000000-0000-0000-0000-000000000000", headers=admin).status_code == 404


def test_estadisticas_agregadas(client, registrar, nino_de, contenido_activo, objetivo_3, admin):
    padre = registrar("padre@test.pe")
    nino = nino_de(padre, nombre="Luisito")
    s = client.post("/sesiones", headers=padre, json={"nino_id": nino, "habilidad": "matematica_suma"}).json()
    client.post(f"/sesiones/{s['id']}/cerrar", headers=padre, json={"respuestas": []})
    e = client.get("/admin/gestion/estadisticas", headers=admin).json()
    assert e["totales"]["familias"] == 1 and e["totales"]["ninos"] == 1 and e["totales"]["sesiones"] == 1
    assert len(e["semanas"]) == 8
    assert "Luisito" not in str(e) and "padre@test.pe" not in str(e)
