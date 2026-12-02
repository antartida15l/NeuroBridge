"""Monitoreo en vivo del especialista, dataset de investigación y datos detallados del historial."""
import json

from sqlalchemy import text

from test_aprendizaje import _jugar  # pytest añade tests/ al path (sin __init__.py)


def _acceso(client, zona, nino, email="doc@test.pe", vivo=False):
    r = client.post("/accesos", headers=zona, json={"nino_id": nino, "email": email, "alcance": "completo",
                                                    "dias": 30, "acepta_compartir": True, "monitoreo_vivo": vivo})
    assert r.status_code == 201, r.text
    return r.json()


def test_monitoreo_apagado_por_defecto_y_la_familia_decide(client, registrar, con_zona, nino_de, especialista_de):
    padre = registrar()
    zona = con_zona(padre)
    nino = nino_de(padre)
    esp = especialista_de("doc@test.pe")
    acc = _acceso(client, zona, nino)
    assert acc["monitoreo_vivo"] is False
    assert client.get(f"/especialista/monitoreo/ninos/{nino}", headers=esp).status_code == 404

    r = client.patch(f"/accesos/{acc['id']}/monitoreo", headers=zona, json={"activo": True})
    assert r.status_code == 200 and r.json()["monitoreo_vivo"] is True
    v = client.get(f"/especialista/monitoreo/ninos/{nino}", headers=esp).json()
    assert v["jugando"] is False and v["alertas"] == []
    assert next(n for n in client.get("/especialista/ninos", headers=esp).json())["monitoreo_vivo"] is True

    # Sin sesión con cámara, no hay video
    r = client.post("/especialista/monitoreo/video/solicitar", headers=esp, json={"nino_id": nino})
    assert r.status_code == 409

    acciones = [e["accion"] for e in client.get(f"/accesos/auditoria?nino_id={nino}", headers=padre).json()]
    assert "monitoreo_activado" in acciones and "vivo_visto" in acciones

    assert client.patch(f"/accesos/{acc['id']}/monitoreo", headers=zona, json={"activo": False}).status_code == 200
    assert client.get(f"/especialista/monitoreo/ninos/{nino}", headers=esp).status_code == 404


def test_el_padre_necesita_pin_para_cambiar_el_monitoreo(client, registrar, con_zona, nino_de, especialista_de):
    padre = registrar()
    zona = con_zona(padre)
    nino = nino_de(padre)
    especialista_de("doc@test.pe")
    acc = _acceso(client, zona, nino)
    assert client.patch(f"/accesos/{acc['id']}/monitoreo", headers=padre, json={"activo": True}).status_code == 403


def test_otro_especialista_no_ve_nada(client, registrar, con_zona, nino_de, especialista_de):
    padre = registrar()
    zona = con_zona(padre)
    nino = nino_de(padre)
    especialista_de("doc@test.pe")
    otro = especialista_de("otro@test.pe")
    _acceso(client, zona, nino, vivo=True)
    assert client.get(f"/especialista/monitoreo/ninos/{nino}", headers=otro).status_code == 404
    assert client.post(f"/especialista/monitoreo/ninos/{nino}/ayuda", headers=otro, json={"tipo": "pista"}).status_code == 404


def test_ayuda_queda_registrada_y_valida_el_tipo(client, registrar, con_zona, nino_de, especialista_de):
    padre = registrar()
    zona = con_zona(padre)
    nino = nino_de(padre)
    esp = especialista_de("doc@test.pe")
    _acceso(client, zona, nino, vivo=True)
    assert client.post(f"/especialista/monitoreo/ninos/{nino}/ayuda", headers=esp, json={"tipo": "borrar_todo"}).status_code == 422
    assert client.post(f"/especialista/monitoreo/ninos/{nino}/ayuda", headers=esp, json={"tipo": "estrella"}).status_code == 204
    acciones = [e["accion"] for e in client.get(f"/accesos/auditoria?nino_id={nino}", headers=padre).json()]
    assert "ayuda_enviada" in acciones


def test_historial_guarda_distracciones_pausas_y_momento_del_dia(client, registrar, con_zona, nino_de, contenido_activo, db):
    padre = registrar()
    zona = con_zona(padre)
    nino = nino_de(padre)
    s, _ = _jugar(client, padre, nino, contenido_activo["ids"])
    detalle = {"intervenciones": [{"t": 10, "tipo": "aviso_suave", "motivo": "atencion_baja"},
                                  {"t": 80, "tipo": "aviso_suave", "motivo": "ausente"},
                                  {"t": 150, "tipo": "pausa", "motivo": "malestar"}],
               "pausas": [{"inicio_s": 150, "duracion_s": 30, "motivo": "sugerida"}]}
    db.execute(text("UPDATE sesiones SET detalle = CAST(:d AS jsonb) WHERE id = CAST(:s AS uuid)"),
               {"d": json.dumps(detalle), "s": s["id"]})
    db.commit()
    h = client.get(f"/aprendizaje/ninos/{nino}", headers=zona).json()
    ses = h["sesiones"][0]
    assert ses["distracciones"] == 2 and ses["pausas"] == 1 and ses["franja"] in ("manana", "tarde", "noche")
    assert h["resumen"]["distracciones"] == 2 and h["resumen"]["pausas"] == 1
    assert h["por_franja"][0]["sesiones"] == 1


def test_dataset_solo_con_consentimiento_y_sin_datos_personales(client, registrar, con_zona, nino_de, contenido_activo, db):
    admin = contenido_activo["admin"]
    padres = []
    for i in range(3):
        p = registrar(f"familia{i}@test.pe")
        nino = nino_de(p, nombre=f"Nombre{i}", condicion="tdah")
        _jugar(client, p, nino, contenido_activo["ids"])
        padres.append(p)

    r = client.get("/admin/investigacion/resumen", headers=admin).json()
    assert r["familias_con_consentimiento"] == 0 and r["se_puede_exportar"] is False
    assert client.get("/admin/investigacion/dataset", headers=admin).text == ""

    for p in padres:
        assert client.put("/consentimientos/investigacion", headers=p, json={"aceptado": True}).status_code == 200
    r = client.get("/admin/investigacion/resumen", headers=admin).json()
    assert r["familias_con_consentimiento"] == 3 and r["sesiones"] == 3 and r["se_puede_exportar"]

    texto = client.get("/admin/investigacion/dataset", headers=admin).text
    filas = [json.loads(l) for l in texto.strip().splitlines()]
    assert len(filas) == 3
    assert len(filas[0]["respuestas"]) == 3 and filas[0]["edad"] == "8-10"
    for prohibido in ("Nombre0", "familia0", "tdah", "@test.pe"):
        assert prohibido not in texto
    ids_reales = {str(x) for x in db.execute(text("SELECT id FROM ninos")).scalars()}
    assert not any(f["nino"] in ids_reales for f in filas)
    eventos = client.get("/admin/auditoria", headers=admin).json()
    assert any(e["accion"] == "exportar_dataset" for e in eventos)


def test_dataset_solo_para_admin(client, registrar, especialista_de):
    for h in (registrar("padre@test.pe"), especialista_de("doc@test.pe")):
        assert client.get("/admin/investigacion/dataset", headers=h).status_code == 403
