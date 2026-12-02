"""Estilos de aprendizaje, preguntas según la edad e historial con conclusiones."""
import pytest

from app.modules.aprendizaje.service import conclusiones
from app.modules.sesiones.congelar_ajustes import preguntas_por_edad

SUMA = "matematica_suma"


def _jugar(client, padre, nino, ids, aprendizaje=None, aciertos=3):
    s = client.post("/sesiones", headers=padre, json={"nino_id": nino, "habilidad": SUMA}).json()
    codigos = ["suma-1", "suma-2", "suma-3"]
    resp = []
    for i, c in enumerate(codigos):
        ok = ids[c]["correcta"]
        resp.append({"ejercicio_id": ids[c]["id"], "elecciones": [ok] if i < aciertos else [(ok + 1) % 3], "ms": 2000})
    cuerpo = {"respuestas": resp}
    if aprendizaje is not None:
        cuerpo["aprendizaje"] = aprendizaje
    r = client.post(f"/sesiones/{s['id']}/cerrar", headers=padre, json=cuerpo)
    assert r.status_code == 200, r.text
    return s, r.json()


def _estilo(client, zona, nino, estilo):
    r = client.put("/preferencias-avisos", headers=zona, json={"ninos": {nino: {"estilo": estilo}}})
    assert r.status_code == 200, r.text


@pytest.mark.parametrize("edad,esperado", [(3, 5), (4, 5), (5, 6), (6, 6), (7, 8), (8, 10), (12, 10), (None, 10)])
def test_preguntas_por_edad(edad, esperado):
    assert preguntas_por_edad(edad) == esperado


def test_los_pequenos_tienen_menos_preguntas(client, registrar, con_zona, contenido_activo):
    padre = registrar()
    zona = con_zona(padre)
    nino = client.post("/ninos", headers=zona, json={"nombre": "Ema", "edad": 4}).json()["id"]
    s = client.post("/sesiones", headers=padre, json={"nino_id": nino, "habilidad": SUMA}).json()
    assert s["ajustes"]["ejercicios_objetivo"] == 5


def test_estilo_de_la_familia_queda_en_la_sesion_y_en_el_kpi(client, registrar, con_zona, nino_de, contenido_activo):
    padre = registrar()
    zona = con_zona(padre)
    nino = nino_de(padre)
    _estilo(client, zona, nino, "movimiento")
    # El navegador no puede cambiar el estilo de la sesión: manda el que fijó la familia
    s, cierre = _jugar(client, padre, nino, contenido_activo["ids"],
                       {"estilo": "auditivo", "adaptaciones": ["visual", "visual", "pista"], "toques_conteo": 7, "escenas": 3})
    assert s["ajustes"]["estilo"] == "movimiento"
    apr = cierre["kpi"]["aprendizaje"]
    assert apr["estilo"] == "movimiento"
    assert apr["adaptaciones"] == ["visual", "pista"]
    assert apr["toques_conteo"] == 7


def test_aprendizaje_rechaza_etiquetas_desconocidas(client, registrar, nino_de, contenido_activo):
    padre = registrar()
    nino = nino_de(padre)
    s = client.post("/sesiones", headers=padre, json={"nino_id": nino, "habilidad": SUMA}).json()
    r = client.post(f"/sesiones/{s['id']}/cerrar", headers=padre,
                    json={"respuestas": [], "aprendizaje": {"estilo": "magico"}})
    assert r.status_code == 422


def test_historial_compara_estilos_y_concluye(client, registrar, con_zona, nino_de, contenido_activo):
    padre = registrar()
    zona = con_zona(padre)
    nino = nino_de(padre)
    ids = contenido_activo["ids"]
    _estilo(client, zona, nino, "auditivo")
    for _ in range(2):
        _jugar(client, padre, nino, ids, aciertos=1)
    _estilo(client, zona, nino, "visual")
    for _ in range(2):
        _jugar(client, padre, nino, ids, aciertos=3)

    r = client.get(f"/aprendizaje/ninos/{nino}", headers=zona)
    assert r.status_code == 200, r.text
    h = r.json()
    assert h["resumen"]["sesiones"] == 4
    estilos = {e["estilo"]: e for e in h["por_estilo"]}
    assert estilos["visual"]["precision"] == 1.0
    assert round(estilos["auditivo"]["precision"], 2) == 0.33
    assert any("estilo visual" in c["texto"] for c in h["conclusiones"] if c["tipo"] == "fortaleza")
    # Las conclusiones no llevan el nombre del niño
    assert all("Luis" not in c["texto"] for c in h["conclusiones"])


def test_historial_requiere_zona_y_ser_de_la_familia(client, registrar, con_zona, nino_de):
    padre = registrar()
    nino = nino_de(padre)
    assert client.get(f"/aprendizaje/ninos/{nino}", headers=padre).status_code == 403
    otro = con_zona(registrar("otro@test.pe"))
    assert client.get(f"/aprendizaje/ninos/{nino}", headers=otro).status_code == 404


def test_notas_familia_y_especialista(client, registrar, con_zona, nino_de, especialista_de, contenido_activo):
    padre = registrar()
    zona = con_zona(padre)
    nino = nino_de(padre)
    esp = especialista_de("doc@test.pe")
    _jugar(client, padre, nino, contenido_activo["ids"])

    # Sin acceso, el especialista no ve ni escribe nada
    assert client.get(f"/especialista/aprendizaje/ninos/{nino}", headers=esp).status_code == 404
    assert client.post(f"/especialista/aprendizaje/ninos/{nino}/notas", headers=esp,
                       json={"texto": "Hola"}).status_code == 404

    r = client.post("/accesos", headers=zona, json={"nino_id": nino, "email": "doc@test.pe", "alcance": "resumen",
                                                    "dias": 30, "acepta_compartir": True})
    assert r.status_code == 201, r.text
    h = client.get(f"/especialista/aprendizaje/ninos/{nino}", headers=esp).json()
    assert h["resumen"]["sesiones"] == 1 and h["sesiones"] == []   # alcance «resumen»

    r = client.post(f"/especialista/aprendizaje/ninos/{nino}/notas", headers=esp,
                    json={"tipo": "recomendacion", "estilo_sugerido": "visual",
                          "texto": "Seguir con escenas visuales y sesiones de 8 minutos."})
    assert r.status_code == 201, r.text
    nota_esp = r.json()["id"]
    r = client.post(f"/aprendizaje/ninos/{nino}/notas", headers=zona, json={"texto": "En casa se cansa por la tarde."})
    assert r.status_code == 201, r.text

    notas = client.get(f"/aprendizaje/ninos/{nino}", headers=zona).json()["notas"]
    assert {n["autor_rol"] for n in notas} == {"padre", "especialista"}
    assert next(n for n in notas if n["autor_rol"] == "especialista")["autor"] == "doc@test.pe"
    # La familia no puede borrar la nota del especialista
    assert client.delete(f"/aprendizaje/ninos/{nino}/notas/{nota_esp}", headers=zona).status_code == 404
    assert client.delete(f"/especialista/aprendizaje/ninos/{nino}/notas/{nota_esp}", headers=esp).status_code == 204


def test_ejercicio_con_imagen_local(client, contenido_activo):
    h = contenido_activo["admin"]
    base = {"codigo": "suma-img", "habilidad": SUMA, "nivel": 1}
    ok = {"tipo": "opcion_multiple", "enunciado": "2 + 1 = ?", "opciones": ["3", "4"], "correcta": 0,
          "medio": {"tipo": "imagen", "src": "/medios/patitos/tres.webp", "alt": "Tres patitos en el agua"}}
    assert client.post("/contenido/ejercicios", headers=h, json={**base, "contenido": ok}).status_code == 201
    for src in ["https://otro.sitio/x.png", "/medios/../secreto.png", "/medios/x.exe"]:
        malo = {**ok, "medio": {**ok["medio"], "src": src}}
        assert client.post("/contenido/ejercicios", headers=h, json={**base, "contenido": malo}).status_code == 422


def test_pocas_sesiones_no_concluye():
    c = conclusiones([{"x": 1}], [], [], [], [])
    assert c[0]["tipo"] == "info"


# ---------- El sistema aprende: estilo, preguntas y nivel ----------
from app.modules.aprendizaje import adaptativo  # noqa: E402


def _s(estilo, prec, aten=0.7, objetivo=10, respondidas=10, cansancio=0):
    return {"estilo": estilo, "precision": prec, "atencion": aten, "malestar_pct": 0.0,
            "respondidas": respondidas, "correctas": round(prec * respondidas), "objetivo": objetivo,
            "cansancio": cansancio}


def test_sin_sesiones_empieza_por_lo_que_suele_ayudar():
    assert adaptativo.recomendar([], "tdah", 8)["estilo"] == "movimiento"
    assert adaptativo.recomendar([], "tea", 8)["estilo"] == "visual"
    assert adaptativo.recomendar([], "dislexia", 8)["estilo"] == "auditivo"


def test_explora_y_luego_elige_el_que_mejor_funciona():
    ses = [_s("mixto", 0.5)] * 2
    r = adaptativo.recomendar(ses, "general", 8)
    assert r["explorando"] and r["estilo"] == "visual"
    ses += [_s("visual", 0.9)] * 2 + [_s("movimiento", 0.6)] * 2
    r = adaptativo.recomendar(ses, "general", 8)
    assert not r["explorando"] and r["estilo"] == "visual" and "90 %" in r["motivo"]


def test_lectoescritura_no_se_ofrece_a_los_mas_pequenos():
    assert "lectoescritura" not in adaptativo.candidatos("tea", 5)
    assert "lectoescritura" not in adaptativo.candidatos("tea", 9, no_lee=True)
    assert "lectoescritura" in adaptativo.candidatos("tea", 9)


def test_menos_preguntas_si_se_cansa():
    assert adaptativo.preguntas([], 10)["preguntas"] == 10
    cansado = [_s("mixto", 0.7, respondidas=4), _s("mixto", 0.7, cansancio=1)]
    assert adaptativo.preguntas(cansado, 10)["preguntas"] == 8
    assert adaptativo.preguntas([_s("mixto", 0.7, respondidas=3)], 10)["preguntas"] == 9
    assert adaptativo.preguntas(cansado, 5)["preguntas"] == 4   # nunca menos de 4


def test_estilo_automatico_en_la_sesion_y_proxima_en_el_historial(client, registrar, con_zona, nino_de, contenido_activo):
    padre = registrar()
    zona = con_zona(padre)
    nino = nino_de(padre, condicion="tdah")
    r = client.put("/preferencias-avisos", headers=zona, json={"ninos": {nino: {"estilo": "auditivo", "estilo_auto": True}}})
    assert r.status_code == 200, r.text
    s = client.post("/sesiones", headers=padre, json={"nino_id": nino, "habilidad": SUMA}).json()
    assert s["ajustes"]["estilo"] == "movimiento" and s["ajustes"]["estilo_origen"] == "automatico"
    assert "perfil" not in s["ajustes"]
    h = client.get(f"/aprendizaje/ninos/{nino}", headers=zona).json()
    assert h["proxima"]["estilo_origen"] == "automatico" and h["proxima"]["preguntas"] == 10
