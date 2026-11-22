"""Genera el banco de ejercicios en borrador (seeds/ejercicios_banco_*.json).

Uso, desde backend/:   python seeds/generar.py
Es determinista: siempre produce los mismos ejercicios. Las respuestas correctas se CALCULAN
(aritmética) o salen de listas revisables (palabras y sílabas); nunca se escriben a mano una a una.

Cada ejercicio trae además DOS PISTAS propias (contenido.pistas), calculadas a partir de sus números
o de su palabra, que NUNCA dicen la respuesta:
  pista 1 = una forma de pensarlo · pista 2 = un paso más concreto.
Si el equipo escribe otra pista desde el panel (Pistas y apoyo), esa tiene prioridad.

Los ejercicios originales (…-b01 a …-b15) NO cambian: los nuevos van en ejercicios_banco_extra.json
con códigos …-e01 en adelante, para no pisar lo que ya está cargado.

Todo queda como BORRADOR al cargarlo (seeds/cargar.py): un docente debe revisarlo y activarlo
desde el panel de administración antes de que lo vea un niño."""
import json
import random
from pathlib import Path

DESTINO = Path(__file__).parent
POR_NIVEL = 15
EXTRA_POR_NIVEL = 10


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


def _item(codigo, habilidad, nivel, enunciado, opciones, correcta, pistas=None):
    contenido = {"tipo": "opcion_multiple", "enunciado": enunciado, "opciones": opciones, "correcta": correcta}
    if pistas:
        contenido["pistas"] = [p for p in pistas if p][:2]
    return {"codigo": codigo, "habilidad": habilidad, "nivel": nivel, "contenido": contenido}


# ------------------------------ Pistas (nunca dicen la respuesta) ------------------------------
def pistas_suma(a, b, nivel):
    if nivel == 1:
        return [f"Levanta {a} dedos y después {b} dedos más. Cuenta todos tus dedos levantados.",
                f"Empieza en {a} y di en voz alta los {b} números que siguen. El último es la respuesta."]
    if nivel == 2:
        grande, chico = max(a, b), min(a, b)
        falta = 10 - grande
        if 0 < falta < chico:
            return [f"Completa primero el 10: {grande} + {falta} = 10.",
                    f"Ya usaste {falta} de los {chico}. Te quedan {chico - falta} para sumarle al 10."]
        return [f"Empieza en el número más grande, {grande}, y cuenta {chico} hacia adelante.",
                "Usa tus dedos para no perder la cuenta."]
    return [f"Suma primero las unidades: {a % 10} + {b % 10}. Si te da 10 o más, llevas 1 a las decenas.",
            f"Ahora las decenas: {a // 10} + {b // 10}, y no olvides sumar el 1 que llevaste."]


def pistas_resta(a, b, nivel):
    if nivel == 1:
        return [f"Levanta {a} dedos y baja {b}. Cuenta los que quedan arriba.",
                f"Empieza en {a} y cuenta {b} números hacia atrás."]
    if nivel == 2:
        hasta10 = a - 10
        if 0 < hasta10 < b:
            return [f"Quita primero hasta llegar a 10: {a} − {hasta10} = 10.",
                    f"Ya quitaste {hasta10}. Te falta quitarle {b - hasta10} al 10."]
        return [f"Empieza en {a} y cuenta {b} hacia atrás.", "Usa tus dedos para no perder la cuenta."]
    return [f"Mira las unidades: {a % 10} es menos que {b % 10}. Pide prestada una decena: el {a % 10} se vuelve {a % 10 + 10}.",
            f"Ahora resta las unidades ({a % 10 + 10} − {b % 10}) y en las decenas recuerda que te quedan {a // 10 - 1}."]


# ------------------------------ Matemática ------------------------------
def _pares(nivel, op, rng, cantidad=POR_NIVEL, evitar=frozenset()):
    """Pares (a, b) de cada nivel. Suma: n1 hasta 10, n2 hasta 20, n3 hasta 100 con llevada."""
    vistos, salida = set(evitar), []
    while len(salida) < cantidad:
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


def _item_mate(op, nivel, a, b, codigo, rng):
    habilidad = "matematica_suma" if op == "+" else "matematica_resta"
    r = a + b if op == "+" else a - b
    paso = 10 if nivel == 3 else 1
    err = [r + 1, r - 1, r + 2, r - 2, r + paso, r - paso]
    if op == "-":
        err.append(a + b)          # error típico: sumar en vez de restar
    else:
        err.append(abs(a - b))     # error típico: restar en vez de sumar
    err = [e for e in err if e >= 0]
    ops, ok = _opciones(r, err, rng, cuantas=3 if nivel < 3 else 4)
    pistas = pistas_suma(a, b, nivel) if op == "+" else pistas_resta(a, b, nivel)
    return _item(codigo, habilidad, nivel, f"{a} {'+' if op == '+' else '−'} {b} = ?", ops, ok, pistas)


def banco_matematica():
    """Los 90 ejercicios base (…-b01 a …-b15). Devuelve solo la lista, como antes."""
    return _banco_matematica()[0]


def _banco_matematica():
    """Igual que banco_matematica, pero además devuelve los pares usados (para que los extra no se repitan)."""
    rng = random.Random(2026)
    salida, usados = [], {}
    for op, pref in (("+", "suma"), ("-", "resta")):
        for nivel in (1, 2, 3):
            pares = _pares(nivel, op, rng)
            usados[(op, nivel)] = frozenset(pares)
            for i, (a, b) in enumerate(pares, start=1):
                salida.append(_item_mate(op, nivel, a, b, f"{pref}-n{nivel}-b{i:02d}", rng))
    return salida, usados


# ------------------------------ Lectura: sílabas ------------------------------
# (palabra, [sílabas]) revisadas a mano; el docente puede ajustarlas.
PALABRAS = [
    ("casa", ["ca", "sa"]), ("mesa", ["me", "sa"]), ("luna", ["lu", "na"]), ("pato", ["pa", "to"]),
    ("sapo", ["sa", "po"]), ("gato", ["ga", "to"]), ("mano", ["ma", "no"]), ("pelo", ["pe", "lo"]),
    ("dedo", ["de", "do"]), ("foca", ["fo", "ca"]), ("lima", ["li", "ma"]), ("mono", ["mo", "no"]),
    ("nube", ["nu", "be"]), ("ropa", ["ro", "pa"]), ("taza", ["ta", "za"]), ("vaca", ["va", "ca"]),
    ("bota", ["bo", "ta"]), ("rana", ["ra", "na"]), ("copa", ["co", "pa"]), ("sopa", ["so", "pa"]),
]
# Palabras nuevas (solo para los ejercicios extra), también separadas a mano
PALABRAS_EXTRA = [
    ("tomate", ["to", "ma", "te"]), ("pelota", ["pe", "lo", "ta"]), ("camino", ["ca", "mi", "no"]),
    ("paloma", ["pa", "lo", "ma"]), ("conejo", ["co", "ne", "jo"]), ("cocina", ["co", "ci", "na"]),
    ("helado", ["he", "la", "do"]), ("sandía", ["san", "dí", "a"]), ("tortuga", ["tor", "tu", "ga"]),
    ("galleta", ["ga", "lle", "ta"]), ("moneda", ["mo", "ne", "da"]), ("vela", ["ve", "la"]),
]
SILABAS_TODAS = sorted({s for _, ss in PALABRAS for s in ss})
SILABAS_EXTRA = sorted({s for _, ss in PALABRAS + PALABRAS_EXTRA for s in ss})
CUENTA = [  # palabra, número de sílabas
    ("sol", 1), ("pan", 1), ("flor", 1), ("mar", 1), ("luz", 1),
    ("casa", 2), ("gato", 2), ("mesa", 2), ("árbol", 2), ("ratón", 2),
    ("pelota", 3), ("zapato", 3), ("ventana", 3), ("escuela", 3), ("camisa", 3),
    ("mariposa", 4), ("elefante", 4), ("cocodrilo", 4), ("teléfono", 4), ("bicicleta", 4),
]
CUENTA_EXTRA = [
    ("tren", 1), ("pez", 1), ("sal", 1), ("nariz", 2), ("lápiz", 2), ("silla", 2),
    ("tomate", 3), ("galleta", 3), ("conejo", 3), ("helicóptero", 5), ("dinosaurio", 4), ("chocolate", 4),
]


def _pistas_silaba(palabra, donde):
    if donde == "empieza":
        return [f"Di «{palabra}» muy despacio. Escucha el primer golpe de voz.",
                "Aplaude mientras la dices: lo que suena en la PRIMERA palmada es la respuesta."]
    return [f"Di «{palabra}» muy despacio. Escucha el último golpe de voz.",
            "Aplaude mientras la dices: lo que suena en la ÚLTIMA palmada es la respuesta."]


def _pistas_cuenta(palabra):
    return [f"Di «{palabra}» despacio y aplaude con cada golpe de voz.",
            "Levanta un dedo por cada aplauso y cuenta tus dedos."]


def banco_silabas():
    rng = random.Random(2027)
    habilidad, salida = "lectura_silabas", []
    primeras = rng.sample(PALABRAS, POR_NIVEL)
    for i, (p, ss) in enumerate(primeras, start=1):
        ops, ok = _opciones(ss[0], SILABAS_TODAS, rng)
        salida.append(_item(f"silabas-n1-b{i:02d}", habilidad, 1,
                            f"¿Con qué sílaba empieza «{p}»?", ops, ok, _pistas_silaba(p, "empieza")))
    ultimas = rng.sample(PALABRAS, POR_NIVEL)
    for i, (p, ss) in enumerate(ultimas, start=1):
        ops, ok = _opciones(ss[-1], SILABAS_TODAS, rng)
        salida.append(_item(f"silabas-n2-b{i:02d}", habilidad, 2,
                            f"¿Con qué sílaba termina «{p}»?", ops, ok, _pistas_silaba(p, "termina")))
    for i, (p, n) in enumerate(rng.sample(CUENTA, POR_NIVEL), start=1):
        ops, ok = _opciones(n, [1, 2, 3, 4], rng, cuantas=3)
        salida.append(_item(f"silabas-n3-b{i:02d}", habilidad, 3,
                            f"¿Cuántas sílabas tiene «{p}»? (aplaude al decirla)", ops, ok, _pistas_cuenta(p)))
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


def _unicos(generar, cantidad, evitar=frozenset()):
    """Llama a `generar()` hasta reunir `cantidad` ejercicios con enunciados distintos."""
    vistos, salida = set(evitar), []
    while len(salida) < cantidad:
        enunciado, ops, ok, pistas = generar()
        if enunciado not in vistos:
            vistos.add(enunciado)
            salida.append((enunciado, ops, ok, pistas))
    return salida


def _generadores_comprension(rng):
    def nivel1():  # una oración, pregunta literal
        nom = rng.choice(NOMBRES)
        cosa, correcta = rng.choice(COSAS)
        ops, ok = _opciones(correcta, [c[1] for c in COSAS], rng)
        pistas = [f"Lee la frase otra vez y busca la palabra «tiene».",
                  f"La respuesta está en la frase, justo después de «{nom} tiene»."]
        return f"{nom} tiene {cosa}. ¿Qué tiene {nom}?", ops, ok, pistas

    def nivel2():  # dos personajes, detalle (color)
        n1, n2 = rng.sample(NOMBRES, 2)
        c1, c2 = rng.sample(COLORES, 2)
        objeto = rng.choice(OBJETOS_F)
        quien, correcta = rng.choice([(n1, c1), (n2, c2)])
        ops, ok = _opciones(correcta, COLORES, rng)
        pistas = [f"Hay dos oraciones. Busca la que habla de {quien}.",
                  f"En esa oración, el color está justo después de «{objeto}»."]
        return (f"{n1} tiene una {objeto} {c1}. {n2} tiene una {objeto} {c2}. "
                f"¿De qué color es la {objeto} de {quien}?"), ops, ok, pistas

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
        pistas = [f"Busca en la historia la parte que dice «{tres[sobre][0]}».",
                  f"Lee la oración que viene justo después: empieza con «{orden[sobre + 1]}»."]
        return f"{texto} ¿Qué hizo {nom} justo después de que {tres[sobre][0]}?", ops, ok, pistas

    return ((1, nivel1), (2, nivel2), (3, nivel3))


def banco_comprension():
    """Los 45 ejercicios base (…-b01 a …-b15). Devuelve solo la lista, como antes."""
    return _banco_comprension()[0]


def _banco_comprension():
    """Igual que banco_comprension, pero además devuelve los enunciados usados (para no repetirlos en los extra)."""
    rng = random.Random(2028)
    habilidad, salida, usados = "lectura_comprension", [], {}
    for nivel, generar in _generadores_comprension(rng):
        items = _unicos(generar, POR_NIVEL)
        usados[nivel] = frozenset(e for e, *_ in items)
        for i, (enun, ops, ok, pistas) in enumerate(items, start=1):
            salida.append(_item(f"comprension-n{nivel}-b{i:02d}", habilidad, nivel, enun, ops, ok, pistas))
    return salida, usados


# ------------------------------ Ejercicios nuevos (extra) ------------------------------
def banco_extra(usados_mate, usados_comp):
    """10 ejercicios más por nivel y actividad (120 en total). Semillas propias: no cambian los b01–b15."""
    salida = []
    rng = random.Random(3026)
    for op, pref in (("+", "suma"), ("-", "resta")):
        for nivel in (1, 2, 3):
            for i, (a, b) in enumerate(_pares(nivel, op, rng, EXTRA_POR_NIVEL, usados_mate[(op, nivel)]), start=1):
                salida.append(_item_mate(op, nivel, a, b, f"{pref}-n{nivel}-e{i:02d}", rng))

    rng = random.Random(3027)
    habilidad = "lectura_silabas"
    for i, (p, ss) in enumerate(rng.sample(PALABRAS_EXTRA, EXTRA_POR_NIVEL), start=1):
        ops, ok = _opciones(ss[0], SILABAS_EXTRA, rng)
        salida.append(_item(f"silabas-n1-e{i:02d}", habilidad, 1, f"¿Con qué sílaba empieza «{p}»?", ops, ok, _pistas_silaba(p, "empieza")))
    for i, (p, ss) in enumerate(rng.sample(PALABRAS_EXTRA, EXTRA_POR_NIVEL), start=1):
        ops, ok = _opciones(ss[-1], SILABAS_EXTRA, rng)
        salida.append(_item(f"silabas-n2-e{i:02d}", habilidad, 2, f"¿Con qué sílaba termina «{p}»?", ops, ok, _pistas_silaba(p, "termina")))
    for i, (p, n) in enumerate(rng.sample(CUENTA_EXTRA, EXTRA_POR_NIVEL), start=1):
        ops, ok = _opciones(n, [1, 2, 3, 4, 5], rng, cuantas=3)
        salida.append(_item(f"silabas-n3-e{i:02d}", habilidad, 3, f"¿Cuántas sílabas tiene «{p}»? (aplaude al decirla)", ops, ok, _pistas_cuenta(p)))

    rng = random.Random(3028)
    for nivel, generar in _generadores_comprension(rng):
        for i, (enun, ops, ok, pistas) in enumerate(_unicos(generar, EXTRA_POR_NIVEL, usados_comp[nivel]), start=1):
            salida.append(_item(f"comprension-n{nivel}-e{i:02d}", "lectura_comprension", nivel, enun, ops, ok, pistas))
    return salida


def _revisar(items):
    """Ninguna pista puede regalar la respuesta: ni la palabra correcta, ni «= resultado»."""
    import re
    for it in items:
        c = it["contenido"]
        correcta = str(c["opciones"][c["correcta"]]).lower()
        for p in c.get("pistas", []):
            texto = p.lower()
            if correcta.isdigit():
                if re.search(rf"=\s*{correcta}(?!\d)", texto) and not texto.startswith(("completa primero el 10", "quita primero hasta llegar a 10")):
                    raise SystemExit(f"La pista de {it['codigo']} da el resultado: {p!r}")
            elif it["habilidad"] != "lectura_silabas" and re.search(rf"(?<![\w]){re.escape(correcta)}(?![\w])", texto):
                # (en sílabas la respuesta es un trocito como «la» o «sa»: las pistas nunca separan la palabra)
                raise SystemExit(f"La pista de {it['codigo']} contiene la respuesta: {p!r}")


def main() -> None:
    mate, usados_mate = _banco_matematica()
    comp, usados_comp = _banco_comprension()
    bancos = {
        "ejercicios_banco_matematica.json": mate,
        "ejercicios_banco_silabas.json": banco_silabas(),
        "ejercicios_banco_comprension.json": comp,
        "ejercicios_banco_extra.json": banco_extra(usados_mate, usados_comp),
    }
    for items in bancos.values():
        _revisar(items)
    for nombre, items in bancos.items():
        (DESTINO / nombre).write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"{nombre}: {len(items)} ejercicios")


if __name__ == "__main__":
    main()
