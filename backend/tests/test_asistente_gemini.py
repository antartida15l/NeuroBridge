"""Gemini: no se muestra al padre el «pensamiento» interno del modelo ni respuestas cortadas o en inglés."""
from app.config import get_settings
from app.modules.asistente import proveedores


def _simular(monkeypatch, partes, fin="STOP"):
    s = get_settings()
    monkeypatch.setattr(s, "asistente_proveedor", "gemini")
    monkeypatch.setattr(s, "gemini_api_key", "clave-falsa")

    class Resp:
        status_code = 200
        def json(self):
            return {"candidates": [{"content": {"parts": partes}, "finishReason": fin}]}
    monkeypatch.setattr(proveedores.httpx, "post", lambda *a, **k: Resp())


def test_ignora_el_pensamiento_del_modelo(monkeypatch):
    _simular(monkeypatch, [
        {"text": "* Explains score is ONLY from correct answers? Yes.", "thought": True},
        {"text": "En su última sesión, tu hijo respondió bien la mayoría de los ejercicios de sumas."},
    ])
    r = proveedores.preguntar_modelo("¿Cómo le fue?", None, [])
    assert r == "En su última sesión, tu hijo respondió bien la mayoría de los ejercicios de sumas."


def test_respuesta_en_ingles_o_tipo_checklist_usa_el_respaldo(monkeypatch):
    _simular(monkeypatch, [{"text": "? Yes.\n* Explains score is ONLY from correct answers? Yes.\n* Accurate data usage? Yes (18.14, 6 mins"}])
    assert proveedores._gemini("¿Cómo le fue?", None, [], None) is None


def test_respuesta_cortada_usa_el_respaldo(monkeypatch):
    _simular(monkeypatch, [{"text": "En su última sesión practicó sumas durante seis minutos y"}], fin="MAX_TOKENS")
    assert proveedores._gemini("¿Cómo le fue?", None, [], None) is None


# ---------- Razonamiento mínimo, una sola clave y tiempos ----------
import logging

import httpx
import pytest


class _R:
    def __init__(self, code, cuerpo=None, texto=""):
        self.status_code, self._c, self.text = code, cuerpo or {}, texto

    def json(self):
        return self._c


_OK = {"candidates": [{"content": {"parts": [{"text": "Prueba con sesiones cortas y celebra su esfuerzo."}]}, "finishReason": "STOP"}]}


def _gemini_con(monkeypatch, modelo, respuestas):
    """Simula httpx.post devolviendo `respuestas` en orden; anota cada envío."""
    s = get_settings()
    monkeypatch.setattr(s, "asistente_proveedor", "gemini")
    monkeypatch.setattr(s, "gemini_api_key", "clave-secreta-123")
    for extra in ("gemini_api_keys", "gemini_api_key_2", "gemini_api_key_3", "gemini_api_key_4", "gemini_api_key_5",
                  "huggingface_api_key", "huggingface_api_keys"):
        monkeypatch.setattr(s, extra, "")
    monkeypatch.setattr(s, "gemini_modelo", modelo)
    enviados = []

    def post(url, headers, json, timeout):
        import copy
        enviados.append({"url": url, "json": copy.deepcopy(json), "timeout": timeout})
        r = respuestas[len(enviados) - 1]
        if isinstance(r, Exception):
            raise r
        return r
    monkeypatch.setattr(proveedores.httpx, "post", post)
    return enviados


@pytest.mark.parametrize("modelo, esperado", [
    ("gemini-2.5-flash", {"thinkingBudget": 0}),
    ("gemini-3.6-flash", {"thinkingLevel": "minimal"}),
    ("gemini-3-flash-preview", {"thinkingLevel": "minimal"}),
    ("otro-modelo", None),
])
def test_razonamiento_minimo_segun_el_modelo(modelo, esperado):
    assert proveedores.razonamiento_minimo(modelo) == esperado


def test_si_rechaza_thinking_reintenta_una_vez_sin_el(monkeypatch):
    enviados = _gemini_con(monkeypatch, "gemini-3.6-flash", [
        _R(400, texto='{"error": {"message": "Unknown name \\"thinkingLevel\\" at generation_config.thinking_config"}}'),
        _R(200, _OK),
    ])
    assert proveedores._gemini("¿Qué hago?", None, [], None) == "Prueba con sesiones cortas y celebra su esfuerzo."
    assert len(enviados) == 2
    assert "thinkingConfig" in enviados[0]["json"]["generationConfig"]
    assert "thinkingConfig" not in enviados[1]["json"]["generationConfig"]


def test_solo_reintenta_una_vez(monkeypatch):
    error = _R(400, texto="thinking_config no soportado")
    enviados = _gemini_con(monkeypatch, "gemini-3.6-flash", [error, error, _R(200, _OK)])
    assert proveedores._gemini("¿Qué hago?", None, [], None) is None and len(enviados) == 2


def test_otro_400_no_se_reintenta(monkeypatch):
    enviados = _gemini_con(monkeypatch, "gemini-3.6-flash", [_R(400, texto="API key not valid"), _R(200, _OK)])
    assert proveedores._gemini("¿Qué hago?", None, [], None) is None and len(enviados) == 1


def test_con_429_rota_a_la_siguiente_clave(monkeypatch):
    enviados = _gemini_con(monkeypatch, "gemini-3.6-flash", [_R(429), _R(200, _OK)])
    monkeypatch.setattr(get_settings(), "gemini_api_key_2", "clave-dos")
    claves = []
    original = proveedores.httpx.post
    monkeypatch.setattr(proveedores.httpx, "post",
                        lambda url, headers, json, timeout: claves.append(headers["x-goog-api-key"]) or original(url, headers, json, timeout))
    assert proveedores._gemini("¿Qué hago?", None, [], None) == "Prueba con sesiones cortas y celebra su esfuerzo."
    assert len(enviados) == 2 and len(set(claves)) == 2


def test_con_todas_las_claves_saturadas_usa_el_respaldo(monkeypatch):
    enviados = _gemini_con(monkeypatch, "gemini-3.6-flash", [_R(503), _R(429), _R(429), _R(200, _OK)])
    monkeypatch.setattr(get_settings(), "gemini_api_keys", "k1, k2")
    assert proveedores._gemini("¿Qué hago?", None, [], None) is None
    assert len(enviados) == 3  # una vuelta: k1, k2 y la principal, sin repetir


def test_tiempo_agotado_no_rota_claves(monkeypatch):
    enviados = _gemini_con(monkeypatch, "gemini-3.6-flash", [httpx.ReadTimeout("lento"), _R(200, _OK)])
    monkeypatch.setattr(get_settings(), "gemini_api_key_2", "clave-dos")
    assert proveedores._gemini("¿Qué hago?", None, [], None) is None and len(enviados) == 1


def test_claves_separadas_por_coma_sin_repetir():
    assert proveedores._lista_claves(["a, b;c", "b", None, " d "]) == ["a", "b", "c", "d"]


def test_tiempos_httpx_y_limite_del_servicio(monkeypatch):
    enviados = _gemini_con(monkeypatch, "gemini-3.6-flash", [_R(200, _OK)])
    proveedores._gemini("¿Qué hago?", None, [], None)
    t = enviados[0]["timeout"]
    assert t.connect == 5 and t.read == 20
    assert get_settings().asistente_espera_max_s > t.read


def test_tiempo_agotado_pasa_a_hugging_face(monkeypatch):
    _gemini_con(monkeypatch, "gemini-3.6-flash", [httpx.ReadTimeout("lento"),
                                                  _R(200, [{"generated_text": " Prueba con pausas cortas."}])])
    monkeypatch.setattr(get_settings(), "huggingface_api_key", "h")
    assert proveedores.preguntar_modelo("Se distrae", None) == "Prueba con pausas cortas."


def test_el_log_tiene_modelo_y_duracion_pero_no_clave_ni_pregunta(monkeypatch, caplog):
    _gemini_con(monkeypatch, "gemini-3.6-flash", [httpx.ReadTimeout("lento")])
    with caplog.at_level(logging.INFO, logger="asistente"):
        proveedores._gemini("Mi pregunta privada", None, [], None)
    log = caplog.text
    assert "gemini-3.6-flash" in log and " s" in log and "ReadTimeout" in log
    assert "clave-secreta-123" not in log and "pregunta privada" not in log
