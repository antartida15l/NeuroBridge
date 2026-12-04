"""Cuantiza el modelo de emociones a INT8 y comprueba que siga decidiendo lo mismo.

Nunca toca el modelo que usa la app: escribe uno nuevo en ml/salida/. Solo si pasa la comparación
se copia a mano a frontend/public/models/ y se cambia el nombre en frontend/src/config.ts (modeloEmociones).

Uso (desde la raíz, con el venv de ml/ activo):
    python ml/cuantizacion/cuantizar_int8.py --caras CARPETA_CON_CARAS_RECORTADAS
    python ml/cuantizacion/cuantizar_int8.py                       # sin caras: solo una prueba rápida

Criterio para aceptarlo: la emoción ganadora coincide con la del modelo original en al menos el 97 %
de las caras (--min-acuerdo). Sale con código 1 si no lo cumple.

Las caras deben ser de un dataset con licencia que lo permita. Nunca de niños de la demo o del piloto.
"""
from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from comun import (EMOCIONES, MODELO_POR_DEFECTO, TAM_ENTRADA, UMBRAL_CONFIANZA, abrir_sesion,  # noqa: E402
                   imagenes_de, predecir, preprocesar)

SALIDA_POR_DEFECTO = Path(__file__).resolve().parents[1] / "salida" / "enet_b0_8_best_vgaf_int8.onnx"


def cuantizar(origen: Path, destino: Path) -> None:
    from onnxruntime.quantization import QuantType, quantize_dynamic
    from onnxruntime.quantization.shape_inference import quant_pre_process

    destino.parent.mkdir(parents=True, exist_ok=True)
    preparado = destino.with_name(destino.stem + "_pre.onnx")
    try:
        quant_pre_process(str(origen), str(preparado), skip_symbolic_shape=True)
        fuente = preparado
    except Exception as e:  # el preprocesado es una mejora, no un requisito
        print(f"  (aviso) sin preprocesado de formas: {e}")
        fuente = origen
    quantize_dynamic(str(fuente), str(destino), weight_type=QuantType.QUInt8)
    if preparado.exists():
        preparado.unlink()


def entradas(caras: Path | None, n_aleatorias: int) -> tuple[list[np.ndarray], bool]:
    if caras:
        rutas = imagenes_de(caras)
        if not rutas:
            raise SystemExit(f"No hay imágenes en {caras}")
        return [preprocesar(r) for r in rutas], True
    rng = np.random.default_rng(0)
    return [rng.standard_normal((1, 3, TAM_ENTRADA, TAM_ENTRADA), dtype=np.float32) for _ in range(n_aleatorias)], False


def medir(sesion, xs: list[np.ndarray]) -> tuple[np.ndarray, float]:
    predecir(sesion, xs[0])  # calentamiento
    t0 = time.perf_counter()
    probs = np.concatenate([predecir(sesion, x) for x in xs])
    return probs, (time.perf_counter() - t0) * 1000 / len(xs)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--modelo", type=Path, default=MODELO_POR_DEFECTO)
    ap.add_argument("--salida", type=Path, default=SALIDA_POR_DEFECTO)
    ap.add_argument("--caras", type=Path, help="carpeta con caras ya recortadas (jpg/png)")
    ap.add_argument("--aleatorias", type=int, default=32, help="entradas al azar si no hay --caras")
    ap.add_argument("--min-acuerdo", type=float, default=0.97)
    a = ap.parse_args()

    if a.salida.resolve() == a.modelo.resolve():
        raise SystemExit("La salida no puede ser el mismo archivo que el modelo original.")

    print(f"Cuantizando {a.modelo.name} -> {a.salida}")
    cuantizar(a.modelo, a.salida)

    xs, reales = entradas(a.caras, a.aleatorias)
    p_orig, ms_orig = medir(abrir_sesion(a.modelo), xs)
    p_int8, ms_int8 = medir(abrir_sesion(a.salida), xs)

    gana_orig, gana_int8 = p_orig.argmax(1), p_int8.argmax(1)
    acuerdo = float((gana_orig == gana_int8).mean())
    dif_media = float(np.abs(p_orig - p_int8).mean())
    sin_dato_orig = float((p_orig.max(1) < UMBRAL_CONFIANZA).mean())
    sin_dato_int8 = float((p_int8.max(1) < UMBRAL_CONFIANZA).mean())
    mb = lambda p: p.stat().st_size / 1_000_000  # noqa: E731

    print()
    print(f"{'':28}{'original':>12}{'INT8':>12}")
    print(f"{'Tamaño (MB)':28}{mb(a.modelo):>12.1f}{mb(a.salida):>12.1f}")
    print(f"{'Tiempo por cara (ms, CPU)':28}{ms_orig:>12.1f}{ms_int8:>12.1f}")
    print(f"{'«Sin dato» (< 45 %)':28}{sin_dato_orig:>12.1%}{sin_dato_int8:>12.1%}")
    print(f"\nEntradas: {len(xs)} {'caras reales' if reales else 'al azar (solo prueba técnica)'}")
    print(f"Acuerdo en la emoción ganadora: {acuerdo:.1%} (mínimo {a.min_acuerdo:.0%})")
    print(f"Diferencia media de probabilidades: {dif_media:.4f}")
    cambios = [(EMOCIONES[o], EMOCIONES[q]) for o, q in zip(gana_orig, gana_int8) if o != q]
    if cambios:
        from collections import Counter
        print("Cambios más frecuentes:", ", ".join(f"{o}→{q} ×{n}" for (o, q), n in Counter(cambios).most_common(5)))

    if ms_int8 > ms_orig:
        print(f"\nAviso: en esta CPU el INT8 es {ms_int8 / ms_orig:.1f} veces más lento (ConvInteger). Pesa menos al"
              "\ndescargar, pero mide en /laboratorio que la lectura cada 3 s no se retrase en equipos lentos.")
    if not reales:
        print("\nSin --caras no se puede decidir: repite con caras reales recortadas.")
        return 0
    if acuerdo < a.min_acuerdo:
        print("\nNO PASA: no uses este modelo en la app.")
        return 1
    print("\nPASA. Pruébalo también en el navegador (/laboratorio) antes de cambiarlo en la app.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
