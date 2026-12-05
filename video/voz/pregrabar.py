"""Pregraba la voz premium (Supertonic 3) para la app y genera muestras de las 10 voces.

    python pregrabar.py --muestras            # una frase con cada voz en muestras/ (para elegir)
    python pregrabar.py --voz F1              # todas las frases de frases.json (incremental)

Las frases salen de `npx vite-node scripts/exportar-frases.ts` (frontend), normalizadas igual que en voz.ts.
Salida: frontend/public/audio/voz/<VOZ>/<hash>.mp3 + indice.json {frase: archivo}.
Modelo: Supertone/supertonic-3 (OpenRAIL-M; ver modelo/LICENSE-modelo-OpenRAIL-M.txt). Se descarga solo.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
from supertonic import Supertonic  # noqa: E402

MODELO = AQUI / "modelo"
HF = "https://huggingface.co/Supertone/supertonic-3/resolve/main"
ARCHIVOS = ["onnx/tts.json", "onnx/unicode_indexer.json", "onnx/duration_predictor.onnx", "onnx/text_encoder.onnx",
            "onnx/vector_estimator.onnx", "onnx/vocoder.onnx"] + [f"voice_styles/{v}.json" for v in
                                                                 ["F1", "F2", "F3", "F4", "F5", "M1", "M2", "M3", "M4", "M5"]]
FFMPEG = AQUI.parent / "node_modules" / "@remotion" / "compositor-win32-x64-msvc" / "ffmpeg.exe"
SALIDA = AQUI.parent.parent / "frontend" / "public" / "audio" / "voz"
MUESTRA = "¡Hola! Soy la voz de NeuroBridge. ¿Cuánto es tres más dos? ¡Muy bien, lo lograste!"


def descargar_modelo() -> None:
    for a in ARCHIVOS:
        destino = MODELO / a
        if destino.exists() and destino.stat().st_size > 0:
            continue
        destino.parent.mkdir(parents=True, exist_ok=True)
        print(f"Descargando {a}…")
        urllib.request.urlretrieve(f"{HF}/{a}", destino)


def a_mp3(audio: np.ndarray, sr: int, destino: Path) -> None:
    """PCM float → MP3 mono de 24 kHz y 48 kbps (voz clara y liviana)."""
    audio = recortar(audio, sr)
    pcm = (np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes()
    # El ffmpeg de Remotion es mínimo (sin filtros): se le pasa el audio ya recortado
    subprocess.run([str(FFMPEG), "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(sr), "-ac", "1", "-i", "pipe:0",
                    "-ar", "24000", "-b:a", "48k", str(destino)], input=pcm, check=True, cwd=FFMPEG.parent)


def recortar(audio: np.ndarray, sr: int, umbral: float = 0.01, margen: float = 0.06) -> np.ndarray:
    """Quita el silencio del principio y del final (deja 60 ms de aire para que no suene cortado)."""
    voz = np.flatnonzero(np.abs(audio) > umbral)
    if voz.size == 0:
        return audio
    m = int(margen * sr)
    return audio[max(0, voz[0] - m): min(len(audio), voz[-1] + m)]


def clave(frase: str) -> str:
    return hashlib.sha1(frase.encode("utf-8")).hexdigest()[:12]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--voz", default="F1")
    ap.add_argument("--pasos", type=int, default=8, help="pasos de refinado (más = más natural y más lento)")
    ap.add_argument("--muestras", action="store_true")
    a = ap.parse_args()
    if not FFMPEG.exists():
        raise SystemExit(f"Falta ffmpeg de Remotion: {FFMPEG} (corre npm install en video/)")
    descargar_modelo()
    tts = Supertonic(MODELO)

    if a.muestras:
        carpeta = AQUI / "muestras"
        carpeta.mkdir(exist_ok=True)
        for v in ["F1", "F2", "F3", "F4", "F5", "M1", "M2", "M3", "M4", "M5"]:
            a_mp3(tts.texto(MUESTRA, v, a.pasos), tts.sr, carpeta / f"{v}.mp3")
            print(f"muestra {v}")
        return 0

    frases = json.loads((AQUI / "frases.json").read_text(encoding="utf-8"))
    carpeta = SALIDA / a.voz
    carpeta.mkdir(parents=True, exist_ok=True)
    ruta_indice = carpeta / "indice.json"
    indice: dict[str, str] = json.loads(ruta_indice.read_text(encoding="utf-8")) if ruta_indice.exists() else {}
    t0, nuevas = time.time(), 0
    for i, f in enumerate(frases, 1):
        archivo = f"{clave(f)}.mp3"
        if indice.get(f) == archivo and (carpeta / archivo).exists():
            continue
        a_mp3(tts.texto(f, a.voz, a.pasos), tts.sr, carpeta / archivo)
        indice[f] = archivo
        nuevas += 1
        if nuevas % 50 == 0:
            ruta_indice.write_text(json.dumps(indice, ensure_ascii=False, indent=0), encoding="utf-8")
            print(f"{i}/{len(frases)} · {time.time() - t0:.0f} s", flush=True)
    # Solo quedan en el índice las frases vigentes
    vigentes = set(frases)
    indice = {k: v for k, v in indice.items() if k in vigentes}
    ruta_indice.write_text(json.dumps(indice, ensure_ascii=False, indent=0), encoding="utf-8")
    print(f"Listo: {nuevas} frases nuevas, {len(indice)} en total, en {time.time() - t0:.0f} s → {carpeta}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
