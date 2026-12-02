import pytest
from sqlalchemy import text

from app.modules.operacion import service as operacion
from app.modules.supervision.service import redactar

SUMA = "matematica_suma"


@pytest.fixture
def juego(client, registrar, con_zona, nino_de, contenido_activo, objetivo_3):
    """Familia con permiso de cámara, un niño y una sesión abierta con cámara."""
    padre = registrar("padre@test.pe")
    nino = nino_de(padre, "Luis")
    assert client.put("/consentimientos/camara", headers=padre, json={"aceptado": True}).status_code == 200
    sesion = client.post("/sesiones", headers=padre, json={"nino_id": nino, "habilidad": SUMA}).json()
    assert sesion["ajustes"]["camara"] is True
    return {"padre": padre, "zona": con_zona(padre), "nino": nino, "sesion": sesion["id"]}


def L(t, atencion=0.8, emocion="neutral"):
    return {"t": t, "rostro": True, "atencion": atencion, "emocion": emocion}


def latido(client, j, **cuerpo):
    return client.post(f"/sesiones/{j['sesion']}/latido", headers=j["padre"], json=cuerpo)


def _estado(db, sesion):
    return db.execute(text("SELECT estado_vivo FROM sesiones WHERE id = CAST(:s AS uuid)"), {"s": sesion}).scalar()


def _alertas(db):
    return db.execute(text("SELECT count(*) FROM alertas_padres")).scalar()


# ---------- Lo que envía el navegador del niño ----------
def test_el_latido_guarda_estado_y_alertas(client, juego, db):
    r = latido(client, juego, lecturas=[L(3, 0.6, "feliz"), L(6, 0.8, "feliz"), L(9, 0.7, "triste")],
               alertas=[{"t": 9, "motivo": "atencion_baja", "accion": "aviso_voz"}],
               progreso={"hechos": 2, "total": 10}, puntos=1)
    assert r.status_code == 204
    e = _estado(db, juego["sesion"])
    assert e["atencion"] == 0.7 and e["emocion"] == "feliz" and e["rostro"] is True
    assert e["hechos"] == 2 and e["total"] == 10 and e["puntos"] == 1
    assert _alertas(db) == 1


def test_sin_permiso_de_camara_no_se_guarda_nada(client, juego, db):
    client.put("/consentimientos/camara", headers=juego["padre"], json={"aceptado": False})
    r = latido(client, juego, lecturas=[L(3)], alertas=[{"t": 3, "motivo": "malestar", "accion": "juego"}])
    assert r.status_code == 204
    e = _estado(db, juego["sesion"])
    assert e["camara"] is False and "atencion" not in e and _alertas(db) == 0


def test_una_sesion_sin_camara_tampoco_guarda(client, registrar, nino_de, contenido_activo, objetivo_3, db):
    padre = registrar("sin@test.pe")
    nino = nino_de(padre)
    s = client.post("/sesiones", headers=padre, json={"nino_id": nino, "habilidad": SUMA}).json()
    assert s["ajustes"]["camara"] is False
    client.put("/consentimientos/camara", headers=padre, json={"aceptado": True})  # lo da DESPUÉS de empezar
    r = client.post(f"/sesiones/{s['id']}/latido", headers=padre, json={"lecturas": [L(3)]})
    e = _estado(db, s["id"])
    assert r.status_code == 204 and e["camara"] is False and "atencion" not in e


@pytest.mark.parametrize("cuerpo", [
    {"lecturas": [{"t": 3, "rostro": True, "atencion": 0.5, "imagen": "AAAA"}]},       # nada de imágenes
    {"lecturas": [{"t": 3, "rostro": True}]},                                          # con rostro hace falta atención
    {"lecturas": [{"t": 3, "rostro": False, "atencion": 0.5}]},                        # sin rostro no hay atención
    {"lecturas": [{"t": 3, "rostro": True, "atencion": 1.5, "emocion": "neutral"}]},
    {"lecturas": [{"t": 3, "rostro": True, "atencion": 0.5, "emocion": "diagnostico"}]},
    {"lecturas": [L(i) for i in range(21)]},
    {"alertas": [{"t": 3, "motivo": "otro", "accion": "aviso_voz"}]},
    {"alertas": [{"t": -1, "motivo": "malestar", "accion": "juego"}]},
    {"alertas": [{"t": 3, "motivo": "malestar", "accion": "juego", "texto": "hola"}]},
    {"puntos": -1}, {"progreso": {"hechos": 1, "total": 0}}, {"extra": 1},
])
def test_formatos_invalidos(client, juego, cuerpo):
    assert latido(client, juego, **cuerpo).status_code == 422


def test_otra_familia_y_sesion_cerrada(client, juego, registrar):
    otra = registrar("otra@test.pe")
    assert client.post(f"/sesiones/{juego['sesion']}/latido", headers=otra, json={"lecturas": [L(3)]}).status_code == 404
    client.post(f"/sesiones/{juego['sesion']}/cerrar", headers=juego["padre"], json={"respuestas": []})
    assert latido(client, juego, lecturas=[L(3)]).status_code == 409


# ---------- Lo que ve el adulto ----------
def test_ver_lo_que_pasa_exige_la_zona_de_padres(client, juego):
    for ruta in ("/supervision/vivo", "/supervision/alertas"):
        assert client.get(ruta, headers=juego["padre"]).status_code == 403
    assert client.post("/supervision/alertas/leer", headers=juego["padre"], json={}).status_code == 403


def test_vivo_muestra_que_esta_jugando_y_deja_de_hacerlo_solo(client, juego, db):
    latido(client, juego, lecturas=[L(3, 0.9, "feliz")], progreso={"hechos": 1, "total": 3}, puntos=2)
    luis = client.get("/supervision/vivo", headers=juego["zona"]).json()[0]
    assert luis["jugando"] is True and luis["nombre"] == "Luis" and luis["habilidad"] == SUMA
    assert luis["estado"]["atencion"] == 0.9 and luis["estado"]["puntos"] == 2 and luis["hace_s"] <= 5
    db.execute(text("UPDATE sesiones SET actualizado_en = now() - INTERVAL '60 seconds'"))
    db.commit()
    luis = client.get("/supervision/vivo", headers=juego["zona"]).json()[0]
    assert luis["jugando"] is False and luis["estado"] is None


def test_no_aparece_como_jugando_si_la_sesion_termino(client, juego):
    latido(client, juego, lecturas=[L(3)])
    client.post(f"/sesiones/{juego['sesion']}/cerrar", headers=juego["padre"], json={"respuestas": []})
    assert client.get("/supervision/vivo", headers=juego["zona"]).json()[0]["jugando"] is False


def test_alertas_con_texto_de_observacion_leidas_y_orden(client, juego):
    latido(client, juego, alertas=[{"t": 9, "motivo": "atencion_baja", "accion": "aviso_voz"},
                                   {"t": 40, "motivo": "malestar", "accion": "juego"}])
    lista = client.get("/supervision/alertas", headers=juego["zona"]).json()
    assert [a["motivo"] for a in lista] == ["malestar", "atencion_baja"]    # lo más nuevo primero
    assert all(a["nombre"] == "Luis" and not a["leida"] for a in lista)
    assert "juego de calma" in lista[0]["texto"] and "aviso de voz" in lista[1]["texto"]
    assert client.get("/supervision/vivo", headers=juego["zona"]).json()[0]["sin_leer"] == 2
    assert client.post("/supervision/alertas/leer", headers=juego["zona"], json={}).json() == {"leidas": 2}
    assert all(a["leida"] for a in client.get("/supervision/alertas", headers=juego["zona"]).json())
    assert client.get("/supervision/vivo", headers=juego["zona"]).json()[0]["sin_leer"] == 0


def test_cada_familia_ve_solo_lo_suyo(client, juego, registrar, con_zona, nino_de):
    latido(client, juego, lecturas=[L(3)], alertas=[{"t": 3, "motivo": "ausente", "accion": "aviso_voz"}])
    otra = registrar("otra@test.pe")
    nino_de(otra, "Ana")
    z = con_zona(otra)
    assert client.get("/supervision/alertas", headers=z).json() == []
    assert [v["nombre"] for v in client.get("/supervision/vivo", headers=z).json()] == ["Ana"]
    assert client.post("/supervision/alertas/leer", headers=z, json={"nino_id": juego["nino"]}).json() == {"leidas": 0}
    assert client.get("/supervision/alertas", headers=juego["zona"]).json()[0]["leida"] is False


def test_los_textos_son_observaciones_no_diagnosticos():
    combos = [(m, a) for m in ("atencion_baja", "ausente", "malestar", "concentracion")
              for a in ("aviso_voz", "pausa", "juego", "premio")]
    for m, a in combos:
        t = redactar("Luis", m, a).lower()
        assert "luis" in t
        for prohibido in ("tdah", "autismo", "tea ", "diagnóstico", "trastorno", "enfermedad", "déficit"):
            assert prohibido not in t


# ---------- Cierre, limpieza y borrado ----------
def test_los_puntos_de_concentracion_se_guardan_pero_no_cambian_la_nota(client, juego, contenido_activo, db):
    def jugar(puntos):
        s = client.post("/sesiones", headers=juego["padre"], json={"nino_id": juego["nino"], "habilidad": SUMA}).json()
        ej = client.get(f"/sesiones/{s['id']}/ejercicios?cantidad=3", headers=juego["padre"]).json()
        resp = [{"ejercicio_id": e["id"], "elecciones": [contenido_activo["ids"][c]["correcta"]
                                                          for c in contenido_activo["ids"]
                                                          if contenido_activo["ids"][c]["id"] == e["id"]], "ms": 3000}
                for e in ej]
        return client.post(f"/sesiones/{s['id']}/cerrar", headers=juego["padre"],
                           json={"respuestas": resp, "puntos_concentracion": puntos}).json()
    client.post(f"/sesiones/{juego['sesion']}/cerrar", headers=juego["padre"], json={"respuestas": []})
    sin, con = jugar(0), jugar(7)
    # El motor adaptativo puede cambiar el número de preguntas entre sesiones: se compara la nota de
    # cada sesión con la que daría la misma calificación sin puntos (los puntos no deben sumar nada)
    from app.modules.sesiones.calificacion import calcular_nota
    for r in (sin, con):
        n = r["kpi"]["respondidas"]
        assert r["nota"] == calcular_nota([(1, True, 1)] * n, r["kpi"]["objetivo"])[0]
    assert "puntos_concentracion" not in sin["kpi"] and con["kpi"]["puntos_concentracion"] == 7


@pytest.mark.parametrize("p", [-1, 201])
def test_puntos_fuera_de_rango(client, juego, p):
    r = client.post(f"/sesiones/{juego['sesion']}/cerrar", headers=juego["padre"],
                    json={"respuestas": [], "puntos_concentracion": p})
    assert r.status_code == 422


def test_el_reporte_suma_los_puntos(client, juego, contenido_activo, db):
    client.post(f"/sesiones/{juego['sesion']}/cerrar", headers=juego["padre"],
                json={"respuestas": [], "puntos_concentracion": 3,
                      "detalle": {"lecturas": [L(3), L(6)]}})
    r = client.get(f"/reportes/{juego['nino']}?dias=30", headers=juego["padre"]).json()
    assert r["atencion"]["puntos_concentracion"] == 3


def test_las_alertas_viejas_se_borran_y_se_exportan_las_vigentes(client, juego, db):
    latido(client, juego, alertas=[{"t": 3, "motivo": "ausente", "accion": "aviso_voz"},
                                   {"t": 9, "motivo": "malestar", "accion": "juego"}])
    exp = client.get("/cuenta/exportar", headers=juego["zona"]).json()
    assert len(exp["ninos"][0]["alertas"]) == 2
    db.execute(text("UPDATE alertas_padres SET creado_en = now() - INTERVAL '100 days' WHERE motivo = 'ausente'"))
    db.commit()
    assert operacion.purgar_alertas(db) == 1 and _alertas(db) == 1


def test_borrar_al_nino_borra_sus_alertas(client, juego, db):
    latido(client, juego, alertas=[{"t": 3, "motivo": "ausente", "accion": "aviso_voz"}])
    assert client.delete(f"/ninos/{juego['nino']}", headers=juego["zona"]).status_code == 204
    assert _alertas(db) == 0