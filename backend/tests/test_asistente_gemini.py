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
