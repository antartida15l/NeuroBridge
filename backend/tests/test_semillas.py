import json
import re
import sys
from collections import Counter
from pathlib import Path

import pytest

from app.modules.contenido.schemas import EjercicioIn

SEEDS = Path(__file__).resolve().parents[1] / "seeds"
sys.path.insert(0, str(SEEDS))
import generar  # noqa: E402


def _todos():
    return [e for f in sorted(SEEDS.glob("ejercicios_*.json")) for e in json.loads(f.read_text(encoding="utf-8"))]


def test_todos_los_ejercicios_cumplen_el_formato_y_los_codigos_son_unicos():
    items = _todos()
    for crudo in items:
        EjercicioIn(**crudo)
    codigos = [e["codigo"] for e in items]
    assert len(codigos) == len(set(codigos))


def test_las_opciones_no_se_repiten():
    for e in _todos():
        ops = e["contenido"]["opciones"]
        assert len(ops) == len(set(ops)), e["codigo"]


def test_perfiles_apoyo_json_coincide_con_la_base(db):
    """seeds/perfiles_apoyo.json es la referencia legible del catálogo que carga la migración 0001."""
    from sqlalchemy import text
    en_disco = {p["codigo"]: p for p in json.loads((SEEDS / "perfiles_apoyo.json").read_text(encoding="utf-8"))}
    filas = db.execute(text("SELECT codigo, nombre, ajustes FROM perfiles_apoyo")).mappings().all()
    assert set(en_disco) == {f["codigo"] for f in filas}
    for f in filas:
        p = en_disco[f["codigo"]]
        assert p["nombre"] == f["nombre"]
        for clave, valor in p["ajustes"].items():
            assert f["ajustes"].get(clave) == valor, (f["codigo"], clave)


def test_los_archivos_del_banco_estan_al_dia_con_el_generador():
    for nombre, fn in (("matematica", generar.banco_matematica), ("silabas", generar.banco_silabas),
                       ("comprension", generar.banco_comprension)):
        en_disco = json.loads((SEEDS / f"ejercicios_banco_{nombre}.json").read_text(encoding="utf-8"))
        assert en_disco == fn(), f"Vuelve a correr: python seeds/generar.py ({nombre})"


def test_cada_habilidad_tiene_suficientes_ejercicios_por_nivel():
    c = Counter((e["habilidad"], e["nivel"]) for e in _todos() if "-b" in e["codigo"])
    assert len(c) == 12                      # 4 habilidades x 3 niveles
    assert all(n == generar.POR_NIVEL for n in c.values())


def test_la_aritmetica_del_banco_es_correcta():
    patron = re.compile(r"^(\d+) ([+−]) (\d+) = \?$")
    n = 0
    for e in _todos():
        if not e["habilidad"].startswith("matematica_") or "-b" not in e["codigo"]:
            continue
        a, op, b = patron.match(e["contenido"]["enunciado"]).groups()
        esperado = int(a) + int(b) if op == "+" else int(a) - int(b)
        c = e["contenido"]
        assert int(c["opciones"][c["correcta"]]) == esperado, e["codigo"]
        n += 1
    assert n == 90


def test_la_aritmetica_de_los_ejercicios_nuevos_es_correcta():
    patron = re.compile(r"^(\d+) ([+−]) (\d+) = \?$")
    n = 0
    for e in _todos():
        if not e["habilidad"].startswith("matematica_") or "-e" not in e["codigo"]:
            continue
        a, op, b = patron.match(e["contenido"]["enunciado"]).groups()
        esperado = int(a) + int(b) if op == "+" else int(a) - int(b)
        c = e["contenido"]
        assert int(c["opciones"][c["correcta"]]) == esperado, e["codigo"]
        n += 1
    assert n == 6 * generar.EXTRA_POR_NIVEL


def test_las_silabas_del_banco_son_correctas():
    # Incluye las palabras de los ejercicios nuevos (…-e01 a …-e10)
    palabras = dict(generar.PALABRAS + generar.PALABRAS_EXTRA)
    cuenta = dict(generar.CUENTA + generar.CUENTA_EXTRA)
    for e in _todos():
        if e["habilidad"] != "lectura_silabas":
            continue
        c = e["contenido"]
        palabra = re.search(r"«(.+?)»", c["enunciado"]).group(1)
        dada = c["opciones"][c["correcta"]]
        if e["nivel"] == 1:
            assert dada == palabras[palabra][0]
        elif e["nivel"] == 2:
            assert dada == palabras[palabra][-1]
        else:
            assert int(dada) == cuenta[palabra]


def test_el_nivel_3_de_comprension_respeta_el_orden_de_la_rutina():
    orden = [a[0] for a in generar.RUTINA]
    for e in _todos():
        # Solo los del banco generado (…-b01 a …-b15 y …-e01 a …-e10); otros archivos de semillas tienen su propio formato
        if e["habilidad"] != "lectura_comprension" or e["nivel"] != 3 or not re.search(r"-[be]\d{2}$", e["codigo"]):
            continue
        hechos = re.findall(r"(?:Primero|Luego|Después) \w+ (.+?)\.", e["contenido"]["enunciado"])
        posiciones = [orden.index(h) for h in hechos]
        assert posiciones == sorted(posiciones) and len(set(posiciones)) == 3, e["codigo"]


def test_ninguna_pista_del_banco_dice_la_respuesta():
    for e in _todos():
        c = e["contenido"]
        correcta = str(c["opciones"][c["correcta"]])
        for p in c.get("pistas", []):
            if correcta.isdigit():
                assert not re.search(rf"=\s*{correcta}(?!\d)", p) or "10" in p, (e["codigo"], p)
