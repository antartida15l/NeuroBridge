import base64

import pytest
from sqlalchemy import text

from app.config import get_settings
from app.modules.asistente import proveedores

FOTO = {"tipo": "image/png", "datos": base64.b64encode(b"\x89PNG\r\n\x1a\n" + b"0" * 200).decode()}


@pytest.fixture
def padre(client, registrar, con_zona):
    h = registrar("padre@test.pe")
    return {"base": h, "zona": con_zona(h)}


def preguntar(client, padre, texto, **extra):
    return client.post("/asistente/preguntar", headers=padre["zona"], json={"pregunta": texto, **extra})


@pytest.fixture
def modelo(monkeypatch):
    """Una IA falsa: anota lo que recibe y devuelve una respuesta fija."""
    llamadas = []
    monkeypatch.setattr(proveedores, "configurado", lambda: True)
    monkeypatch.setattr(proveedores, "acepta_imagenes", lambda: True)

    def falso(pregunta, contexto, historial=None, imagen=None):
        llamadas.append({"pregunta": pregunta, "contexto": contexto, "historial": historial or [], "imagen": imagen})
        return "Respuesta del modelo."
    monkeypatch.setattr(proveedores, "preguntar_modelo", falso)
    return llamadas


def _dar_permiso(client, padre):
    assert client.put("/consentimientos/asistente_ia", headers=padre["base"], json={"aceptado": True}).status_code == 200


# ---------- Acceso y formato ----------
def test_exige_zona_de_padres(client, padre):
    assert client.post("/asistente/preguntar", headers=padre["base"], json={"pregunta": "hola"}).status_code == 403
    assert client.get("/asistente/estado", headers=padre["base"]).status_code == 403
    assert client.post("/asistente/preguntar", json={"pregunta": "hola"}).status_code == 401


@pytest.mark.parametrize("cuerpo", [
    {"pregunta": ""}, {"pregunta": "x"}, {"pregunta": "a" * 501},
    {"pregunta": "hola", "extra": 1}, {"pregunta": "hola", "nino_id": "no-es-uuid"},
    {"pregunta": "hola", "historial": [{"rol": "sistema", "texto": "x"}]},
    {"pregunta": "hola", "historial": [{"rol": "yo", "texto": "x"}] * 21},
    {"pregunta": "hola", "imagen": {"tipo": "image/gif", "datos": "AAAAAAAAAAAA"}},
])
def test_formatos_invalidos(client, padre, cuerpo):
    assert client.post("/asistente/preguntar", headers=padre["zona"], json=cuerpo).status_code == 422


def test_imagen_que_no_es_base64(client, padre, modelo):
    _dar_permiso(client, padre)
    r = preguntar(client, padre, "¿Qué dice esta tarea?", imagen={"tipo": "image/png", "datos": "esto no es base64!!"})
    assert r.status_code == 422 and modelo == []


def test_otro_nino_no_se_puede_usar_como_contexto(client, padre, registrar, nino_de):
    ajeno = nino_de(registrar("otra@test.pe"))
    assert preguntar(client, padre, "¿Cómo va?", nino_id=ajeno).status_code == 404


# ---------- Guía escrita ----------
def test_saludo_y_sugerencias(client, padre):
    r = preguntar(client, padre, "Hola").json()
    assert r["origen"] == "guia" and len(r["sugerencias"]) >= 3


def test_responde_sobre_el_producto_sin_modelo(client, padre):
    r = preguntar(client, padre, "¿Cómo funciona la cámara? ¿guarda fotos?").json()
    assert r["origen"] == "guia" and "nunca se guardan" in r["respuesta"]


def test_nota_no_depende_de_la_atencion(client, padre):
    r = preguntar(client, padre, "¿Cómo se calcula la nota?").json()
    assert "aciertos" in r["respuesta"] and "Nunca depende de la atención" in r["respuesta"]


def test_consejos_basicos_y_pregunta_desconocida(client, padre):
    assert "pausa" in preguntar(client, padre, "Mi hijo se distrae mucho").json()["respuesta"].lower()
    r = preguntar(client, padre, "¿Cuál es la capital de Francia?").json()
    assert r["origen"] == "guia" and "No encontré una respuesta guiada" in r["respuesta"]


def test_no_diagnostica(client, padre):
    r = preguntar(client, padre, "¿Mi hijo tiene autismo?").json()
    assert "no diagnostica" in r["respuesta"].lower()


# ---------- Seguridad ----------
@pytest.mark.parametrize("texto", ["Mi hijo dice que quiere morirse", "Creo que le pegan en la escuela",
                                   "Se hace daño a propósito", "Tuvo una convulsión hoy"])
def test_emergencia_texto_fijo_sin_modelo_y_sin_gastar_limite(client, padre, modelo, texto):
    _dar_permiso(client, padre)
    antes = client.get("/asistente/estado", headers=padre["zona"]).json()["restantes"]
    r = preguntar(client, padre, texto, imagen=FOTO).json()
    assert r["origen"] == "emergencia" and "Línea 100" in r["respuesta"]
    assert modelo == []                                  # ni el texto ni la foto llegan a la IA
    assert client.get("/asistente/estado", headers=padre["zona"]).json()["restantes"] == antes


# ---------- Límite diario ----------
def test_limite_diario(client, padre, monkeypatch):
    monkeypatch.setattr(get_settings(), "asistente_limite_diario", 3)
    for _ in range(3):
        assert preguntar(client, padre, "¿Cuánto tiempo debería jugar?").status_code == 200
    r = preguntar(client, padre, "¿Cuánto tiempo debería jugar?")
    assert r.status_code == 429 and "límite" in r.json()["detail"]


def test_no_se_guarda_ningun_texto(client, padre, db):
    preguntar(client, padre, "Pregunta personal sobre tiempo")
    cols = db.execute(text("SELECT column_name FROM information_schema.columns WHERE table_name = 'asistente_uso'")).scalars().all()
    assert set(cols) == {"padre_id", "dia", "n"}


# ---------- IA ----------
def test_sin_permiso_no_se_usa_la_ia(client, padre, modelo):
    r = preguntar(client, padre, "Mi hijo no quiere practicar nunca, ¿qué hago?").json()
    assert r["origen"] == "guia" and modelo == []


def test_con_permiso_responde_la_ia_con_resumen_anonimo_e_historial(client, padre, modelo, nino_de):
    nino = nino_de(padre["base"], nombre="Luisito", condicion="tdah")
    _dar_permiso(client, padre)
    historial = [{"rol": "yo", "texto": "Hola"}, {"rol": "guia", "texto": "¡Hola! ¿En qué te ayudo?"}]
    r = preguntar(client, padre, "No quiere practicar nunca, ¿qué hago?", nino_id=nino, historial=historial).json()
    assert r["origen"] == "ia" and r["respuesta"] == "Respuesta del modelo."
    llamada = modelo[0]
    assert "6 a 8 años" in llamada["contexto"] and "Luisito" not in llamada["contexto"] and "tdah" not in llamada["contexto"].lower()
    assert llamada["historial"] == historial


def test_imagen_va_a_la_ia_solo_con_permiso(client, padre, modelo):
    r = preguntar(client, padre, "¿Cómo le explico esta tarea?", imagen=FOTO).json()
    assert r["origen"] == "guia" and "Permisos" in r["respuesta"] and modelo == []
    _dar_permiso(client, padre)
    r = preguntar(client, padre, "¿Cómo le explico esta tarea?", imagen=FOTO).json()
    assert r["origen"] == "ia" and modelo[0]["imagen"]["tipo"] == "image/png"


def test_lo_del_producto_y_el_diagnostico_nunca_van_a_la_ia(client, padre, modelo):
    _dar_permiso(client, padre)
    assert preguntar(client, padre, "¿Cómo funciona la cámara?").json()["origen"] == "guia"
    assert "diagnostica" in preguntar(client, padre, "¿Mi hijo tiene tdah?").json()["respuesta"].lower()
    assert modelo == []


def test_si_la_ia_falla_se_usa_la_guia(client, padre, monkeypatch):
    monkeypatch.setattr(proveedores, "configurado", lambda: True)
    monkeypatch.setattr(proveedores, "preguntar_modelo", lambda *a, **k: None)
    _dar_permiso(client, padre)
    r = preguntar(client, padre, "Se frustra y llora con los ejercicios").json()
    assert r["origen"] == "guia" and r["respuesta"]


def test_estado_refleja_ia_permiso_e_imagenes(client, padre, monkeypatch):
    # Sin depender de tu .env: simulamos que NO hay clave de Gemini
    monkeypatch.setattr(proveedores, "configurado", lambda: False)
    monkeypatch.setattr(proveedores, "acepta_imagenes", lambda: False)
    e = client.get("/asistente/estado", headers=padre["zona"]).json()
    assert e["ia_disponible"] is False and e["ia_activada"] is False and e["imagenes"] is False
    monkeypatch.setattr(proveedores, "configurado", lambda: True)
    monkeypatch.setattr(proveedores, "acepta_imagenes", lambda: True)
    _dar_permiso(client, padre)
    e = client.get("/asistente/estado", headers=padre["zona"]).json()
    assert e["ia_activada"] is True and e["imagenes"] is True


# ---------- Proveedores (sin red: se simula la respuesta) ----------
def test_gemini_arma_la_peticion_con_imagen(monkeypatch):
    s = get_settings()
    monkeypatch.setattr(s, "asistente_proveedor", "gemini")
    monkeypatch.setattr(s, "asistente_imagenes", True)
    monkeypatch.setattr(s, "gemini_api_key", "clave-falsa")
    monkeypatch.setattr(s, "gemini_modelo", "gemini-3.6-flash")
    enviado = {}

    class Resp:
        status_code = 200
        def json(self):
            return {"candidates": [{"content": {"parts": [{"text": "Mira la tarea paso a paso."}]}}]}

    def post(url, headers, json, timeout):
        enviado.update(url=url, headers=headers, json=json)
        return Resp()
    monkeypatch.setattr(proveedores.httpx, "post", post)
    r = proveedores.preguntar_modelo("¿Qué hago?", None, [{"rol": "guia", "texto": "Hola"}], FOTO)
    assert r == "Mira la tarea paso a paso."
    assert enviado["headers"]["x-goog-api-key"] == "clave-falsa" and s.gemini_modelo in enviado["url"]
    assert enviado["json"]["contents"][0]["role"] == "model"
    assert enviado["json"]["contents"][-1]["parts"][1]["inlineData"]["mimeType"] == "image/png"
    # Razonamiento mínimo para gemini-3*: con más «pensamiento» pasaba de 20 s y caía a la guía escrita
    assert enviado["json"]["generationConfig"]["thinkingConfig"] == {"thinkingLevel": "minimal"}
    assert enviado["json"]["generationConfig"]["maxOutputTokens"] == 800


def test_si_gemini_esta_saturado_se_usa_hugging_face(monkeypatch):
    s = get_settings()
    monkeypatch.setattr(s, "asistente_proveedor", "gemini")
    monkeypatch.setattr(s, "gemini_api_key", "g")
    monkeypatch.setattr(s, "huggingface_api_key", "h")

    class Resp:
        def __init__(self, code, cuerpo):
            self.status_code, self._c = code, cuerpo
        def json(self):
            return self._c

    def post(url, headers, json, timeout):
        if "goog" in str(headers):
            return Resp(429, {})
        return Resp(200, [{"generated_text": " Prueba con sesiones cortas.\nAdulto: otra cosa"}])
    monkeypatch.setattr(proveedores.httpx, "post", post)
    assert proveedores.preguntar_modelo("Se distrae", None) == "Prueba con sesiones cortas."


# ---------- Privacidad: ni nombres ni fotos hacia la IA ----------
def test_el_nombre_del_nino_no_llega_a_la_ia(client, padre, modelo, nino_de):
    nino_de(padre["base"], nombre="Lucía Fernanda")
    _dar_permiso(client, padre)
    historial = [{"rol": "yo", "texto": "LUCIA no se concentra"}, {"rol": "guia", "texto": "¿Desde cuándo le pasa a Lucía?"}]
    preguntar(client, padre, "Fernanda llora al hacer sumas, ¿qué hago con lucía fernanda?", historial=historial)
    enviado = modelo[0]["pregunta"] + " ".join(m["texto"] for m in modelo[0]["historial"])
    assert "luc" not in enviado.lower() and "fernanda" not in enviado.lower()
    assert "mi hijo o hija" in modelo[0]["pregunta"]


def test_anonimizar_no_toca_palabras_que_contienen_el_nombre():
    from app.modules.asistente.contexto import anonimizar
    assert anonimizar("Ana hace la tarea con ganas", ["Ana"]) == "mi hijo o hija hace la tarea con ganas"
    assert anonimizar("Practica la semana entera", ["Ana"]) == "Practica la semana entera"


def test_sin_permiso_del_servidor_ninguna_foto_sale(client, padre, monkeypatch):
    s = get_settings()
    monkeypatch.setattr(s, "asistente_proveedor", "gemini")
    monkeypatch.setattr(s, "gemini_api_key", "clave-falsa")
    monkeypatch.setattr(s, "asistente_imagenes", False)
    llamadas = []
    monkeypatch.setattr(proveedores.httpx, "post", lambda *a, **k: llamadas.append(1))
    assert proveedores.acepta_imagenes() is False
    assert proveedores.preguntar_modelo("¿Qué hago?", None, [], FOTO) is None and llamadas == []
    _dar_permiso(client, padre)
    r = preguntar(client, padre, "¿Cómo le explico esta tarea?", imagen=FOTO).json()
    assert r["origen"] == "guia" and "fotos" in r["respuesta"] and llamadas == []
    assert client.get("/asistente/estado", headers=padre["zona"]).json()["imagenes"] is False


def test_si_la_ia_tarda_responde_la_guia_escrita_sin_esperar(client, padre, monkeypatch):
    import time
    monkeypatch.setattr(proveedores, "configurado", lambda: True)
    monkeypatch.setattr(get_settings(), "asistente_espera_max_s", 0.5)
    monkeypatch.setattr(proveedores, "preguntar_modelo", lambda *a, **k: time.sleep(3) or "tarde")
    _dar_permiso(client, padre)
    t = time.perf_counter()
    r = preguntar(client, padre, "Se distrae mucho al hacer sumas, ¿qué hago?").json()
    assert time.perf_counter() - t < 2.5
    assert r["origen"] == "guia" and r["respuesta"]


# ---------- «¿Cómo le va?»: sus datos de 7 días, sin IA ----------
from test_reportes import insertar_sesion  # noqa: E402

from app.modules.asistente import progreso  # noqa: E402


@pytest.mark.parametrize("texto, es", [
    ("¿Cómo le va?", True), ("como va", True), ("¿Qué avance tuvo?", True), ("Quiero ver su progreso", True),
    ("¿Cómo está mi hijo?", True), ("¿Cómo está mi hija con las sumas?", True),
    ("Se distrae mucho", False), ("¿Cómo se calcula la nota?", False), ("¿Cómo está configurada la cámara?", False),
])
def test_reconoce_preguntas_de_progreso(texto, es):
    assert progreso.es_pregunta(texto) is es


def test_progreso_sin_nino_pide_elegirlo(client, padre, modelo):
    _dar_permiso(client, padre)
    r = preguntar(client, padre, "¿Cómo le va?").json()
    assert r["origen"] == "guia" and "Sobre…" in r["respuesta"] and modelo == []


def test_progreso_sin_sesiones_anima_a_empezar(client, padre, modelo, nino_de):
    nino = nino_de(padre["base"])
    _dar_permiso(client, padre)
    r = preguntar(client, padre, "¿Cómo va su progreso?", nino_id=nino).json()
    assert r["origen"] == "datos" and "no hizo sesiones" in r["respuesta"] and modelo == []


def test_progreso_con_datos_sin_camara(client, padre, modelo, nino_de, db):
    nino = nino_de(padre["base"])
    insertar_sesion(db, nino, 5, 16, habilidad="matematica_suma", duracion_s=600)
    insertar_sesion(db, nino, 3, 10, habilidad="lectura_silabas", duracion_s=300)
    insertar_sesion(db, nino, 20, 2, habilidad="lectura_silabas")  # fuera de los 7 días: no cuenta
    _dar_permiso(client, padre)
    r = preguntar(client, padre, "¿Cómo le va?", nino_id=nino).json()
    t = r["respuesta"].replace("**", "")
    assert r["origen"] == "datos" and modelo == []  # al instante, sin IA
    assert "Luis" in t and "2 sesiones" in t and "15 minutos" in t and "Nota media: 13 de 20" in t
    assert "Donde mejor le va: sumas" in t and "Lo que más le cuesta: sílabas" in t
    assert "cámara" not in t and "aviso" not in t
    assert "Consejo:" in t
    for prohibido in ("tdah", "tea", "diagnóstico", "trastorno"):
        assert prohibido not in t.lower().split()


def test_progreso_con_camara_muestra_avisos_y_pausas(client, padre, modelo, nino_de, db):
    nino = nino_de(padre["base"], condicion="tdah")
    a = {"lecturas": 100, "atencion_media": 0.6, "pct_malestar": 0.1, "avisos": 2, "pausas_sugeridas": 1}
    for d in (3, 2):
        insertar_sesion(db, nino, d, 12, atencion=a)
    r = preguntar(client, padre, "¿Cómo está mi hijo?", nino_id=nino).json()
    assert "Con la cámara (2 sesiones): 4 avisos y 2 pausas sugeridas" in r["respuesta"].replace("**", "")
    assert "tdah" not in r["respuesta"].lower()


def test_progreso_de_un_nino_ajeno_da_404(client, padre, registrar, nino_de):
    ajeno = nino_de(registrar("otro@test.pe"))
    assert preguntar(client, padre, "¿Cómo le va?", nino_id=ajeno).status_code == 404
