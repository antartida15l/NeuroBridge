"""Cifrado de notas, cabeceras de seguridad, rutas sin duplicar y progreso de nivel."""
from collections import Counter

import pytest
from sqlalchemy import text

from app.core import crypto
from app.db import SessionLocal
from app.main import app
from app.modules.dominio import estimador


# ---------- Cifrado (sin base de datos) ----------
def test_cifrar_y_descifrar_con_contexto():
    c = crypto.cifrar("Seguir con escenas visuales.", "nino-a")
    assert c.startswith(crypto.PREFIJO) and "escenas" not in c
    assert crypto.descifrar(c, "nino-a") == "Seguir con escenas visuales."
    # Mismo texto, cifrado distinto cada vez (nonce aleatorio)
    assert crypto.cifrar("x" * 5, "n") != crypto.cifrar("x" * 5, "n")


def test_texto_movido_a_otro_nino_o_alterado_no_se_lee():
    c = crypto.cifrar("Nota privada", "nino-a")
    with pytest.raises(crypto.TextoAlterado):
        crypto.descifrar(c, "nino-b")
    alterado = c[:-4] + ("AAAA" if not c.endswith("AAAA") else "BBBB")
    assert crypto.descifrar_o_aviso(alterado, "nino-a") == "[Esta nota no se pudo leer]"


def test_textos_antiguos_sin_cifrar_se_leen_igual():
    assert crypto.descifrar("Nota de antes", "x") == "Nota de antes"


# ---------- Rutas y cabeceras ----------
def _routers_incluidos():
    """Cada include_router deja una entrada (con FastAPI reciente, un `_IncludedRouter`)."""
    return [getattr(r, "original_router", None) for r in app.routes if getattr(r, "original_router", None) is not None]


def test_ningun_router_esta_registrado_dos_veces():
    incluidos = _routers_incluidos()
    if not incluidos:  # FastAPI antiguo: las rutas quedan planas
        rutas = Counter((r.path, m) for r in app.routes for m in getattr(r, "methods", None) or [])
        assert [k for k, n in rutas.items() if n > 1] == []
        return
    repetidos = [r for r, n in Counter(id(x) for x in incluidos).items() if n > 1]
    assert repetidos == []


def test_cabeceras_de_seguridad_en_la_api(client):
    r = client.get("/salud")
    h = r.headers
    assert h["X-Content-Type-Options"] == "nosniff"
    assert h["X-Frame-Options"] == "DENY"
    assert h["Referrer-Policy"] == "no-referrer"
    assert "default-src 'none'" in h["Content-Security-Policy"]
    assert h["Cache-Control"] == "no-store"
    assert "camera=()" in h["Permissions-Policy"]


def test_docs_tiene_su_propia_politica(client):
    h = client.get("/docs").headers
    assert "cdn.jsdelivr.net" in h["Content-Security-Policy"]


# ---------- Notas cifradas en la base ----------
def test_las_notas_se_guardan_cifradas(client, registrar, con_zona, nino_de):
    padre = registrar()
    zona = con_zona(padre)
    nino = nino_de(padre)
    r = client.post(f"/aprendizaje/ninos/{nino}/notas", headers=zona, json={"texto": "En casa se cansa por la tarde."})
    assert r.status_code == 201, r.text
    assert r.json()["texto"] == "En casa se cansa por la tarde."
    with SessionLocal() as db:
        guardado = db.execute(text("SELECT texto FROM notas_aprendizaje")).scalar_one()
    assert guardado.startswith(crypto.PREFIJO) and "cansa" not in guardado
    notas = client.get(f"/aprendizaje/ninos/{nino}", headers=zona).json()["notas"]
    assert notas[0]["texto"] == "En casa se cansa por la tarde."


# ---------- Progreso hacia el siguiente nivel ----------
def test_progreso_de_nivel():
    e = estimador.estado_inicial()
    assert estimador.progreso(e) == 0.0
    # Sin racha final no llega al 100 % aunque acierte mucho
    casi = {"nivel": 1, "dominio": 0.875, "racha": 1, "ventana": [1, 1, 0, 1, 1, 1, 1, 1]}
    assert estimador.progreso(casi) == 0.9
    listo = {**casi, "racha": 2}
    assert estimador.progreso(listo) == 1.0
    # Pocas respuestas, o justo 75 % (hace falta MÁS), tampoco llegan al 100 %
    assert estimador.progreso({**listo, "ventana": [1] * 5, "dominio": 1.0}) <= 0.9
    assert estimador.progreso({**listo, "ventana": [1, 1, 1, 1, 1, 1, 0, 0], "dominio": 0.75}) == 0.9
    # En el último nivel muestra el dominio
    assert estimador.progreso({"nivel": estimador.NIVEL_MAX, "dominio": 0.7, "racha": 0, "ventana": [1] * 7 + [0] * 3}) == 0.7
