"""Genera el banco de ejercicios en borrador (seeds/ejercicios_banco_*.json).

Uso, desde backend/:   python seeds/generar.py
Es determinista: siempre produce los mismos ejercicios. Las respuestas correctas se CALCULAN
(aritmética) o salen de listas revisables (palabras y sílabas); nunca se escriben a mano una a una.

Todo queda como BORRADOR al cargarlo (seeds/cargar.py): un docente debe revisarlo y activarlo
desde el panel de administración antes de que lo vea un niño."""
import json
import random
from pathlib import Path

DESTINO = Path(__file__).parent
POR_NIVEL = 15


def _opciones(correcta, distractores, rng, cuantas=3):
    """Devuelve (opciones_como_texto, indice_de_la_correcta) sin repetidos y con orden aleatorio."""
    malos = []
    for d in distractores:
        if d != correcta and d not in malos:
            malos.append(d)
    rng.shuffle(malos)
    ops = [correcta] + malos[: cuantas - 1]
    rng.shuffle(ops)
    return [str(o) for o in ops], ops.index(correcta)


def _item(codigo, habilidad, nivel, enunciado, opciones, correcta):
    return {"codigo": codigo, "habilidad": habilidad, "nivel": nivel,
            "contenido": {"tipo": "opcion_multiple", "enunciado": enunciado,
                          "opciones": opciones, "correcta": correcta}}


# ------------------------------ Matemática ------------------------------
def _pares(nivel, op, rng):
    """Pares (a, b) de cada nivel. Suma: n1 hasta 10, n2 hasta 20, n3 hasta 100 con llevada."""
    vistos, salida = set(), []
    while len(salida) < POR_NIVEL:
        if op == "+":
            if nivel == 1:
                a, b = rng.randint(1, 9), rng.randint(1, 9)
                ok = a + b <= 10
            elif nivel == 2:
                a, b = rng.randint(2, 15), rng.randint(2, 15)
                ok = 11 <= a + b <= 20
            else:
                a, b = rng.randint(15, 79), rng.randint(11, 49)
                ok = (a % 10) + (b % 10) >= 10 and a + b <= 100
        else:
            if nivel == 1:
                a, b = rng.randint(2, 10), rng.randint(1, 9)
                ok = b < a
            elif nivel == 2:
                a, b = rng.randint(11, 20), rng.randint(2, 12)
                ok = b < a
            else:
                a, b = rng.randint(31, 99), rng.randint(12, 59)
                ok = b < a and (a % 10) < (b % 10)  # pide pedir prestado
        if ok and (a, b) not in vistos:
            vistos.add((a, b))
            salida.append((a, b))
    return salida


def banco_matematica():
    rng = random.Random(2026)
    salida = []
    for op, habilidad, pref in (("+", "matematica_suma", "suma"), ("-", "matematica_resta", "resta")):
        for nivel in (1, 2, 3):
            for i, (a, b) in enumerate(_pares(nivel, op, rng), start=1):
                r = a + b if op == "+" else a - b
                paso = 10 if nivel == 3 else 1
                err = [r + 1, r - 1, r + 2, r - 2, r + paso, r - paso]
                if op == "-":
                    err.append(a + b)          # error típico: sumar en vez de restar
                else:
                    err.append(abs(a - b))     # error típico: restar en vez de sumar
                err = [e for e in err if e >= 0]
                ops, ok = _opciones(r, err, rng, cuantas=3 if nivel < 3 else 4)
                salida.append(_item(f"{pref}-n{nivel}-b{i:02d}", habilidad, nivel,
                                    f"{a} {'+' if op == '+' else '−'} {b} = ?", ops, ok))
    return salida


# ------------------------------ Lectura: sílabas ------------------------------
# (palabra, [sílabas]) revisadas a mano; el docente puede ajustarlas.
PALABRAS = [
    ("casa", ["ca", "sa"]), ("mesa", ["me", "sa"]), ("luna", ["lu", "na"]), ("pato", ["pa", "to"]),
    ("sapo", ["sa", "po"]), ("gato", ["ga", "to"]), ("mano", ["ma", "no"]), ("pelo", ["pe", "lo"]),
    ("dedo", ["de", "do"]), ("foca", ["fo", "ca"]), ("lima", ["li", "ma"]), ("mono", ["mo", "no"]),
    ("nube", ["nu", "be"]), ("ropa", ["ro", "pa"]), ("taza", ["ta", "za"]), ("vaca", ["va", "ca"]),
    ("bota", ["bo", "ta"]), ("rana", ["ra", "na"]), ("copa", ["co", "pa"]), ("sopa", ["so", "pa"]),
]
SILABAS_TODAS = sorted({s for _, ss in PALABRAS for s in ss})
CUENTA = [  # palabra, número de sílabas
    ("sol", 1), ("pan", 1), ("flor", 1), ("mar", 1), ("luz", 1),
    ("casa", 2), ("gato", 2), ("mesa", 2), ("árbol", 2), ("ratón", 2),
    ("pelota", 3), ("zapato", 3), ("ventana", 3), ("escuela", 3), ("camisa", 3),
    ("mariposa", 4), ("elefante", 4), ("cocodrilo", 4), ("teléfono", 4), ("bicicleta", 4),
]


def banco_silabas():
    rng = random.Random(2027)
    habilidad, salida = "lectura_silabas", []
    primeras = rng.sample(PALABRAS, POR_NIVEL)
    for i, (p, ss) in enumerate(primeras, start=1):
        ops, ok = _opciones(ss[0], SILABAS_TODAS, rng)
        salida.append(_item(f"silabas-n1-b{i:02d}", habilidad, 1,
                            f"¿Con qué sílaba empieza «{p}»?", ops, ok))
    ultimas = rng.sample(PALABRAS, POR_NIVEL)
    for i, (p, ss) in enumerate(ultimas, start=1):
        ops, ok = _opciones(ss[-1], SILABAS_TODAS, rng)
        salida.append(_item(f"silabas-n2-b{i:02d}", habilidad, 2,
                            f"¿Con qué sílaba termina «{p}»?", ops, ok))
    for i, (p, n) in enumerate(rng.sample(CUENTA, POR_NIVEL), start=1):
        ops, ok = _opciones(n, [1, 2, 3, 4], rng, cuantas=3)
        salida.append(_item(f"silabas-n3-b{i:02d}", habilidad, 3,
                            f"¿Cuántas sílabas tiene «{p}»? (aplaude al decirla)", ops, ok))
    return salida


# ------------------------------ Lectura: comprensión ------------------------------
NOMBRES = ["Ana", "Luis", "Sofía", "Mateo", "Lucía", "Diego", "Valeria", "Pablo", "Camila", "Andrés"]
COSAS = [("un gato", "Un gato"), ("un perro", "Un perro"), ("una pelota", "Una pelota"),
         ("un libro", "Un libro"), ("una muñeca", "Una muñeca"), ("un carro", "Un carro"),
         ("un pez", "Un pez"), ("una bici", "Una bici"), ("un loro", "Un loro"), ("una flor", "Una flor")]
# Solo colores que no cambian con el género (una pelota azul / un carro azul) para no inducir errores.
COLORES = ["azul", "verde", "gris", "naranja", "café", "celeste"]
OBJETOS_F = ["pelota", "gorra", "mochila", "bufanda", "taza", "bolsa"]
# Rutina de un día EN ORDEN real: las historias del nivel 3 siempre respetan este orden.
RUTINA = [("se levantó", "Se levantó"), ("desayunó", "Desayunó"), ("se lavó los dientes", "Se lavó los dientes"),
          ("fue a la escuela", "Fue a la escuela"), ("hizo la tarea", "Hizo la tarea"),
          ("jugó con sus amigos", "Jugó con sus amigos"), ("cenó", "Cenó"), ("se durmió", "Se durmió")]


def _unicos(generar, cantidad):
    """Llama a `generar()` hasta reunir `cantidad` ejercicios con enunciados distintos."""
    vistos, salida = set(), []
    while len(salida) < cantidad:
        enunciado, ops, ok = generar()
        if enunciado not in vistos:
            vistos.add(enunciado)
            salida.append((enunciado, ops, ok))
    return salida


def banco_comprension():
    rng = random.Random(2028)
    habilidad, salida = "lectura_comprension", []

    def nivel1():  # una oración, pregunta literal
        nom = rng.choice(NOMBRES)
        cosa, correcta = rng.choice(COSAS)
        ops, ok = _opciones(correcta, [c[1] for c in COSAS], rng)
        return f"{nom} tiene {cosa}. ¿Qué tiene {nom}?", ops, ok

    def nivel2():  # dos personajes, detalle (color)
        n1, n2 = rng.sample(NOMBRES, 2)
        c1, c2 = rng.sample(COLORES, 2)
        objeto = rng.choice(OBJETOS_F)
        quien, correcta = rng.choice([(n1, c1), (n2, c2)])
        ops, ok = _opciones(correcta, COLORES, rng)
        return (f"{n1} tiene una {objeto} {c1}. {n2} tiene una {objeto} {c2}. "
                f"¿De qué color es la {objeto} de {quien}?"), ops, ok

    def nivel3():  # tres hechos en orden real, pregunta de secuencia
        nom = rng.choice(NOMBRES)
        idx = sorted(rng.sample(range(len(RUTINA)), 3))
        tres = [RUTINA[k] for k in idx]
        orden = ("Primero", "Luego", "Después")
        texto = " ".join(f"{orden[k]} {nom} {tres[k][0]}." for k in range(3))
        sobre = rng.choice([0, 1])
        correcta = tres[sobre + 1][1]
        otras = [a[1] for k, a in enumerate(RUTINA) if k not in idx]   # nunca aparecen en la historia
        ops, ok = _opciones(correcta, otras, rng)
        return f"{texto} ¿Qué hizo {nom} justo después de que {tres[sobre][0]}?", ops, ok

    for nivel, generar in ((1, nivel1), (2, nivel2), (3, nivel3)):
        for i, (enun, ops, ok) in enumerate(_unicos(generar, POR_NIVEL), start=1):
            salida.append(_item(f"comprension-n{nivel}-b{i:02d}", habilidad, nivel, enun, ops, ok))
    return salida


def main() -> None:
    bancos = {
        "ejercicios_banco_matematica.json": banco_matematica(),
        "ejercicios_banco_silabas.json": banco_silabas(),
        "ejercicios_banco_comprension.json": banco_comprension(),
    }
    for nombre, items in bancos.items():
        (DESTINO / nombre).write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"{nombre}: {len(items)} ejercicios")


if __name__ == "__main__":
    main()