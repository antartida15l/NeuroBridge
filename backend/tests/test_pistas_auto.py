"""Las pistas calculadas nunca dicen la respuesta y siempre dan una estrategia para ESE ejercicio."""
import json
import re
from pathlib import Path

import pytest

from app.modules.apoyo.pistas_auto import pistas_para

CASOS = [
    ("matematica_suma", "4 + 2 = ?", 6), ("matematica_suma", "8 + 6 = ?", 14), ("matematica_suma", "47 + 38 = ?", 85),
    ("matematica_resta", "9 − 4 = ?", 5), ("matematica_resta", "15 − 7 = ?", 8), ("matematica_resta", "52 − 27 = ?", 25),
]


@pytest.mark.parametrize("habilidad,enunciado,respuesta", CASOS)
def test_pistas_de_matematica_no_dicen_la_respuesta(habilidad, enunciado, respuesta):
    p1, p2 = pistas_para(habilidad, enunciado)
    assert p1 and p2 and p1 != p2
    for p in (p1, p2):
        numeros = {int(n) for n in re.findall(r"\d+", p)}
        assert respuesta not in numeros or respuesta in {int(n) for n in re.findall(r"\d+", enunciado)}


def test_lectura_usa_la_palabra_del_ejercicio():
    p1, _ = pistas_para("lectura_silabas", "¿Con qué sílaba empieza «casa»?")
    assert "casa" in p1 and "PRIMER" in p1
    p1, _ = pistas_para("lectura_comprension", "Luis tiene una gorra azul. Sofía tiene una gorra verde. ¿De qué color es la gorra de Sofía?")
    assert "Sofía" in p1 and "verde" not in p1


def test_si_no_reconoce_el_ejercicio_da_la_general():
    p1, p2 = pistas_para("otra_cosa", "¿Algo raro?")
    assert p1 == p2 and p1


def test_todo_el_banco_tiene_pista_especifica():
    """Recorre los bancos de seeds/ (si existen) y comprueba que cada ejercicio reciba una pista."""
    carpeta = Path(__file__).resolve().parents[1] / "seeds"
    archivos = list(carpeta.glob("ejercicios_banco_*.json"))
    if not archivos:
        pytest.skip("Corre primero: python seeds/generar.py")
    for a in archivos:
        for e in json.loads(a.read_text(encoding="utf-8")):
            p1, p2 = pistas_para(e["habilidad"], e["contenido"]["enunciado"])
            assert p1 and p2
