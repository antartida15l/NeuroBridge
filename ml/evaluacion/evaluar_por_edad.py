"""Evalúa el modelo de emociones por franja de edad.

Entrada: un CSV con una fila por cara ya recortada:
    ruta,emocion,edad
    caras/0001.jpg,feliz,6
    caras/0002.jpg,Sadness,9
`ruta` es relativa a --raiz (por defecto, la carpeta del CSV). `emocion` acepta el nombre de la app
(enojo, desprecio, asco, miedo, feliz, neutral, triste, sorpresa) o el inglés del dataset.
Columna opcional `grupo` (por ejemplo «atipica») para ver aparte las expresiones atípicas.

Salida (en --salida, por defecto ml/salida/evaluacion/):
    resumen.csv                    una fila por franja: n, exactitud, F1 macro y tasa de «sin dato»
    confusion_<franja>.csv         matriz de confusión (filas = real, columnas = predicha)
    predicciones.csv               cada cara con su predicción y confianza

Las franjas son las mismas del dataset de investigación (backend/app/modules/admin/investigacion.py).
Las caras deben venir de un dataset con licencia que lo permita: el sistema nunca guarda imágenes
de los niños, así que nunca habrá fotos de la demo ni del piloto para esto.

Uso (desde la raíz, con el venv de ml/ activo):
    python ml/evaluacion/evaluar_por_edad.py --csv datos/caras.csv
"""
from __future__ import annotations

import argparse
import csv
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from comun import (EMOCIONES, MODELO_POR_DEFECTO, UMBRAL_CONFIANZA, abrir_sesion,  # noqa: E402
                   normalizar_etiqueta, predecir, preprocesar)

SALIDA_POR_DEFECTO = Path(__file__).resolve().parents[1] / "salida" / "evaluacion"
SIN_DATO = "sin dato"


def franja_edad(edad: int | None) -> str:
    """Igual que investigacion.franja_edad."""
    if edad is None:
        return "desconocida"
    if edad <= 5:
        return "4-5"
    if edad <= 7:
        return "6-7"
    if edad <= 10:
        return "8-10"
    return "11+"


def leer_csv(ruta_csv: Path, raiz: Path) -> list[dict]:
    filas = []
    with ruta_csv.open(encoding="utf-8-sig", newline="") as f:
        for i, fila in enumerate(csv.DictReader(f), start=2):
            try:
                edad = int(fila["edad"]) if fila.get("edad", "").strip() else None
                filas.append({
                    "ruta": raiz / fila["ruta"].strip(),
                    "real": normalizar_etiqueta(fila["emocion"]),
                    "edad": edad,
                    "franja": franja_edad(edad),
                    "grupo": (fila.get("grupo") or "").strip() or "tipica",
                })
            except (KeyError, ValueError) as e:
                raise SystemExit(f"{ruta_csv}, línea {i}: {e}")
    if not filas:
        raise SystemExit("El CSV no tiene filas.")
    faltan = [str(f["ruta"]) for f in filas if not f["ruta"].exists()]
    if faltan:
        raise SystemExit(f"No existen {len(faltan)} imágenes, por ejemplo: {faltan[0]}")
    return filas


def metricas(filas: list[dict]) -> dict:
    from sklearn.metrics import f1_score

    con_dato = [f for f in filas if f["pred"] != SIN_DATO]
    n = len(filas)
    res = {"n": n, "sin_dato": 1 - len(con_dato) / n if n else 0.0, "exactitud": None, "f1_macro": None}
    if con_dato:
        reales = [f["real"] for f in con_dato]
        preds = [f["pred"] for f in con_dato]
        res["exactitud"] = float(np.mean([r == p for r, p in zip(reales, preds)]))
        res["f1_macro"] = float(f1_score(reales, preds, labels=sorted(set(reales)), average="macro", zero_division=0))
    return res


def guardar_confusion(filas: list[dict], destino: Path) -> None:
    columnas = list(EMOCIONES) + [SIN_DATO]
    m = {r: {c: 0 for c in columnas} for r in EMOCIONES}
    for f in filas:
        m[f["real"]][f["pred"]] += 1
    with destino.open("w", encoding="utf-8", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["real \\ predicha"] + columnas)
        for r in EMOCIONES:
            if any(m[r].values()):
                w.writerow([r] + [m[r][c] for c in columnas])


def fmt(v: float | None) -> str:
    return "—" if v is None else f"{v:.1%}"


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--csv", type=Path, required=True)
    ap.add_argument("--raiz", type=Path, help="carpeta base de las rutas (por defecto, la del CSV)")
    ap.add_argument("--modelo", type=Path, default=MODELO_POR_DEFECTO)
    ap.add_argument("--salida", type=Path, default=SALIDA_POR_DEFECTO)
    ap.add_argument("--umbral", type=float, default=UMBRAL_CONFIANZA, help="confianza mínima (como la app)")
    a = ap.parse_args()

    filas = leer_csv(a.csv, a.raiz or a.csv.parent)
    sesion = abrir_sesion(a.modelo)
    for f in filas:
        p = predecir(sesion, preprocesar(f["ruta"]))[0]
        f["confianza"] = float(p.max())
        f["pred"] = EMOCIONES[int(p.argmax())] if p.max() >= a.umbral else SIN_DATO

    a.salida.mkdir(parents=True, exist_ok=True)
    grupos: dict[str, list[dict]] = defaultdict(list)
    for f in filas:
        grupos[f["franja"]].append(f)
        if f["grupo"] != "tipica":
            grupos[f"{f['franja']} · {f['grupo']}"].append(f)
    franjas = ("4-5", "6-7", "8-10", "11+", "desconocida")
    orden = sorted(grupos, key=lambda k: (franjas.index(k.split(" ")[0]), k))

    print(f"Modelo: {a.modelo.name} · umbral de confianza {a.umbral:.0%} · {len(filas)} caras\n")
    print(f"{'Franja':24}{'n':>6}{'Exactitud':>12}{'F1 macro':>11}{'Sin dato':>11}")
    with (a.salida / "resumen.csv").open("w", encoding="utf-8", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["franja", "n", "exactitud", "f1_macro", "sin_dato"])
        for clave in orden + ["total"]:
            sub = filas if clave == "total" else grupos[clave]
            m = metricas(sub)
            print(f"{clave:24}{m['n']:>6}{fmt(m['exactitud']):>12}{fmt(m['f1_macro']):>11}{fmt(m['sin_dato']):>11}")
            w.writerow([clave, m["n"], m["exactitud"], m["f1_macro"], round(m["sin_dato"], 4)])
            nombre = clave.replace(" · ", "_").replace("+", "mas")
            guardar_confusion(sub, a.salida / f"confusion_{nombre}.csv")

    with (a.salida / "predicciones.csv").open("w", encoding="utf-8", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["ruta", "edad", "franja", "grupo", "real", "predicha", "confianza"])
        for f in filas:
            w.writerow([f["ruta"], f["edad"], f["franja"], f["grupo"], f["real"], f["pred"], round(f["confianza"], 4)])

    print(f"\nResultados en {a.salida}")
    print("Recuerda: con el perfil TEA la expresión nunca decide avisos, sea cual sea el resultado.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
