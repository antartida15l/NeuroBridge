"""Masteriza el audio de los videos ya renderizados: volumen de video normal, sin distorsión.

    python audio/masterizar.py           # todos los mundos (después de npm run render)
Remotion mezcla la narración, la música y los efectos con atenuación; aquí se sube el conjunto a
RMS ~0,15 (≈ -16 dB, como un video normal) con un limitador suave, y se vuelve a unir sin tocar
la imagen (-c:v copy).
"""
from __future__ import annotations

import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ / "audio"))
from generar_audio import FFMPEG  # noqa: E402

VIDEOS = RAIZ.parent / "frontend" / "public" / "videos" / "mundos"
OBJETIVO = 0.15


def ff(*args: str) -> None:
    subprocess.run([str(FFMPEG), "-v", "error", "-y", *args], check=True, cwd=FFMPEG.parent)


def masterizar(mp4: Path) -> tuple[float, float]:
    crudo, listo, salida = mp4.with_suffix(".crudo.wav"), mp4.with_suffix(".listo.wav"), mp4.with_suffix(".tmp.mp4")
    ff("-i", str(mp4), "-vn", "-ac", "2", "-ar", "48000", str(crudo))
    with wave.open(str(crudo)) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(np.float32).reshape(-1, 2) / 32768
    sonido = a[np.abs(a).max(axis=1) > 0.005]
    antes = float(np.sqrt(np.mean(sonido ** 2))) if sonido.size else 0.0
    if antes > 0:
        a = a * (OBJETIVO / antes)
        # Limitador suave: lo que pasa de 0,8 se comprime hacia 1 sin cortar (tanh)
        alto = np.abs(a) > 0.8
        a[alto] = np.sign(a[alto]) * (0.8 + 0.18 * np.tanh((np.abs(a[alto]) - 0.8) / 0.18))
    with wave.open(str(listo), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(48000)
        w.writeframes((np.clip(a, -1, 1) * 32767).astype("<i2").tobytes())
    ff("-i", str(mp4), "-i", str(listo), "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k",
       "-movflags", "+faststart", str(salida))
    salida.replace(mp4)
    crudo.unlink()
    listo.unlink()
    despues = float(np.sqrt(np.mean(a[np.abs(a).max(axis=1) > 0.005] ** 2)))
    return antes, despues


def main() -> int:
    for mp4 in sorted(VIDEOS.glob("*.mp4")):
        antes, despues = masterizar(mp4)
        print(f"{mp4.stem}: volumen {antes:.3f} → {despues:.3f}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
