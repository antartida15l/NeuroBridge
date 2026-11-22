from sqlalchemy import text


def _admin(registrar, db, email="admin@test.pe"):
    h = registrar(email)
    db.execute(text("UPDATE usuarios SET rol = 'admin' WHERE email = :e"), {"e": email})
    db.commit()
    return h


def test_solo_el_admin_entra(client, registrar, especialista_de):
    for h in (registrar("padre@test.pe"), especialista_de("doc@test.pe")):
        for ruta in ("/admin/resumen", "/admin/especialistas", "/admin/auditoria"):
            assert client.get(ruta, headers=h).status_code == 403
    assert client.get("/admin/resumen").status_code == 401


def test_resumen_solo_tiene_conteos(client, registrar, db, nino_de):
    nino_de(registrar("padre@test.pe"))
    h = _admin(registrar, db)
    r = client.get("/admin/resumen", headers=h).json()
    assert r["padres"] == 1 and r["ninos"] == 1 and r["especialistas"] == 0
    assert all(isinstance(v, int) for v in r.values())


def test_crear_especialista_envia_codigo_y_puede_activar_su_cuenta(client, registrar, db, buzon):
    h = _admin(registrar, db)
    buzon.clear()
    r = client.post("/admin/especialistas", headers=h, json={"email": "nuevo.doc@test.pe"})
    assert r.status_code == 201
    assert r.json()["activada"] is False and r.json()["accesos_vigentes"] == 0
    assert len(buzon) == 1 and buzon[0]["destino"] == "nuevo.doc@test.pe"
    codigo = next(p for p in buzon[0]["texto"].split() if p.isdigit() and len(p) == 6)

    # todavía no puede entrar con ninguna contraseña
    assert client.post("/auth/login", json={"email": "nuevo.doc@test.pe", "password": "cualquiera-1234"}).status_code == 401
    # define su contraseña con el código
    assert client.post("/auth/restablecer-password", json={
        "email": "nuevo.doc@test.pe", "codigo": codigo, "nueva_password": "mi-clave-nueva-1"}).status_code == 204
    login = client.post("/auth/login", json={"email": "nuevo.doc@test.pe", "password": "mi-clave-nueva-1"})
    assert login.status_code == 200
    h2 = {"Authorization": f"Bearer {login.json()['access_token']}"}
    assert client.get("/auth/yo", headers=h2).json()["rol"] == "especialista"
    assert client.get("/especialista/ninos", headers=h2).status_code == 200
    assert client.get("/admin/especialistas", headers=h).json()[0]["activada"] is True


def test_no_se_puede_crear_sobre_un_correo_existente(client, registrar, db):
    registrar("padre@test.pe")
    h = _admin(registrar, db)
    assert client.post("/admin/especialistas", headers=h, json={"email": "padre@test.pe"}).status_code == 409
    assert db.execute(text("SELECT rol FROM usuarios WHERE email = 'padre@test.pe'")).scalar() == "padre"


def test_eliminar_especialista_solo_borra_especialistas(client, registrar, db, especialista_de):
    h = _admin(registrar, db)
    especialista_de("doc@test.pe")
    padre = registrar("padre@test.pe")
    uid_padre = client.get("/auth/yo", headers=padre).json()["id"]
    assert client.delete(f"/admin/especialistas/{uid_padre}", headers=h).status_code == 404
    uid_doc = next(e["id"] for e in client.get("/admin/especialistas", headers=h).json())
    assert client.delete(f"/admin/especialistas/{uid_doc}", headers=h).status_code == 204
    assert client.get("/admin/especialistas", headers=h).json() == []


def test_auditoria_de_admin_registra_acciones_sin_datos_de_ninos(client, registrar, db, contenido_activo):
    h = contenido_activo["admin"]
    client.post("/admin/especialistas", headers=h, json={"email": "doc@test.pe"})
    eid = contenido_activo["ids"]["suma-1"]["id"]
    client.post(f"/contenido/ejercicios/{eid}/desactivar", headers=h)
    client.post(f"/contenido/ejercicios/{eid}/activar", headers=h)
    acciones = [a["accion"] for a in client.get("/admin/auditoria", headers=h).json()]
    assert acciones[:3] == ["activar_ejercicio", "desactivar_ejercicio", "crear_especialista"]
    assert acciones.count("activar_ejercicio") >= 2  # incluye las activaciones de la fixture