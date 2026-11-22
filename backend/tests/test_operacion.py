from sqlalchemy import text

from app.modules.operacion import service


def _contar(db, tabla, donde="true"):
    return db.execute(text(f"SELECT count(*) FROM {tabla} WHERE {donde}")).scalar()


def _sesion(db, nino_id, meses_atras=0, abierta=False, detalle='{"x": 1}'):
    return db.execute(text("""
        INSERT INTO sesiones (nino_id, inicio, fin, ajustes, kpi, detalle, nota)
        VALUES (CAST(:n AS uuid), now() - make_interval(months => :m),
                CASE WHEN :ab THEN NULL ELSE now() - make_interval(months => :m) END,
                '{}'::jsonb, '{"aciertos": 3}'::jsonb, CAST(:d AS jsonb), 15)
        RETURNING id::text"""), {"n": nino_id, "m": meses_atras, "ab": abierta, "d": detalle}).scalar()


def test_exportar_requiere_zona_de_padres(client, registrar):
    assert client.get("/cuenta/exportar", headers=registrar()).status_code == 403


def test_exportar_incluye_mis_datos_y_no_los_de_otra_familia(client, registrar, con_zona, nino_de, db):
    a = registrar("a@test.pe")
    b = registrar("b@test.pe")
    nino_a = nino_de(a, "Luis", "tdah")
    nino_de(b, "Otra", "tea")
    _sesion(db, nino_a)
    db.commit()
    r = client.get("/cuenta/exportar", headers=con_zona(a))
    assert r.status_code == 200
    assert "attachment" in r.headers["content-disposition"]
    assert r.headers["cache-control"] == "no-store"
    datos = r.json()
    assert datos["cuenta"]["email"] == "a@test.pe"
    assert [n["nombre"] for n in datos["ninos"]] == ["Luis"]
    assert datos["ninos"][0]["condicion"] == "tdah"
    assert len(datos["ninos"][0]["sesiones"]) == 1
    texto = r.text
    assert "b@test.pe" not in texto and "Otra" not in texto
    for secreto in ("pass_hash", "pin_hash", "token_version", "google_sub"):
        assert secreto not in texto


def test_eliminar_exige_confirmacion_exacta(client, registrar, con_zona):
    h = con_zona(registrar())
    assert client.request("DELETE", "/cuenta", json={"confirmacion": "eliminar"}, headers=h).status_code == 422
    assert client.request("DELETE", "/cuenta", json={}, headers=h).status_code == 422


def test_eliminar_requiere_zona_de_padres(client, registrar):
    r = client.request("DELETE", "/cuenta", json={"confirmacion": "ELIMINAR"}, headers=registrar())
    assert r.status_code == 403


def test_eliminar_borra_todo_en_cascada_y_solo_esa_familia(client, registrar, con_zona, nino_de, db):
    a = registrar("a@test.pe")
    b = registrar("b@test.pe")
    nino_a = nino_de(a)
    nino_b = nino_de(b)
    _sesion(db, nino_a)
    _sesion(db, nino_b)
    db.commit()
    r = client.request("DELETE", "/cuenta", json={"confirmacion": "ELIMINAR"}, headers=con_zona(a))
    assert r.status_code == 204
    assert _contar(db, "usuarios", "email = 'a@test.pe'") == 0
    assert _contar(db, "ninos", f"id = CAST('{nino_a}' AS uuid)") == 0
    assert _contar(db, "sesiones", f"nino_id = CAST('{nino_a}' AS uuid)") == 0
    assert _contar(db, "consentimientos") > 0          # los de la familia B siguen
    assert _contar(db, "ninos", f"id = CAST('{nino_b}' AS uuid)") == 1
    assert _contar(db, "sesiones", f"nino_id = CAST('{nino_b}' AS uuid)") == 1
    assert client.get("/auth/yo", headers=a).status_code == 401   # el token de la cuenta borrada ya no sirve


def test_eliminar_cuenta_solo_borra_padres(db, registrar):
    registrar("doc@test.pe")
    db.execute(text("UPDATE usuarios SET rol = 'especialista' WHERE email = 'doc@test.pe'"))
    db.commit()
    uid = db.execute(text("SELECT id::text FROM usuarios WHERE email = 'doc@test.pe'")).scalar()
    assert service.eliminar_cuenta(db, uid) is False
    assert _contar(db, "usuarios", "email = 'doc@test.pe'") == 1


def test_purga_vacia_detalle_a_los_12_meses_y_conserva_kpi(client, registrar, nino_de, db):
    nino = nino_de(registrar())
    vieja = _sesion(db, nino, meses_atras=13)
    reciente = _sesion(db, nino, meses_atras=2)
    db.commit()
    assert service.purgar_detalle(db) == 1
    v = db.execute(text("SELECT detalle, kpi, nota FROM sesiones WHERE id = CAST(:i AS uuid)"), {"i": vieja}).one()
    assert v.detalle == {} and v.kpi == {"aciertos": 3} and float(v.nota) == 15
    r = db.execute(text("SELECT detalle FROM sesiones WHERE id = CAST(:i AS uuid)"), {"i": reciente}).scalar()
    assert r == {"x": 1}
    assert service.purgar_detalle(db) == 0             # idempotente


def test_cierra_sesiones_abandonadas_sin_inventar_nota(client, registrar, nino_de, db):
    nino = nino_de(registrar())
    _sesion(db, nino, abierta=True)
    db.execute(text("UPDATE sesiones SET inicio = now() - INTERVAL '2 days', nota = NULL"))
    db.commit()
    assert service.cerrar_abandonadas(db) == 1
    assert _contar(db, "sesiones", "fin IS NULL") == 0
    assert _contar(db, "sesiones", "nota IS NOT NULL") == 0


def test_limpia_codigos_vencidos(registrar, db):
    registrar()
    uid = db.execute(text("SELECT id FROM usuarios")).scalar()
    for dias in (3, 0):
        db.execute(text("""INSERT INTO codigos_email (usuario_id, proposito, codigo_hash, expira_en)
                           VALUES (:u, 'verificar', 'h', now() - make_interval(days => :d))"""), {"u": uid, "d": dias})
    db.commit()
    assert service.limpiar_codigos(db) == 1