"""Sube la narración de los videos a volumen completo (Supertonic sale con pico ~0,4).

    python audio/normalizar_narracion.py      # una vez, después de generar_audio.py
Lleva cada narración a un nivel parejo (RMS ~0,16) sin pasar de 0,95 de pico.
"""
from __future__ import annotations

import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ / "audio"))
from generar_audio import FFMPEG, a_mp3, nivelar  # noqa: E402



def leer(mp3: Path) -> tuple[np.ndarray, int]:
    tmp = mp3.with_suffix(".tmp.wav")
    subprocess.run([str(FFMPEG), "-v", "error", "-y", "-i", str(mp3), "-ac", "1", str(tmp)], check=True, cwd=FFMPEG.parent)
    with wave.open(str(tmp)) as w:
        sr = w.getframerate()
        a = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(np.float32) / 32768
    tmp.unlink()
    return a, sr


normalizar = nivelar  # misma regla que generar_audio.py


def main() -> int:
    archivos = [p for p in (RAIZ / "public" / "audio").glob("*/*.mp3") if p.parent.name != "sfx" and p.stem != "musica"]
    for p in archivos:
        a, sr = leer(p)
        antes = float(np.abs(a).max())
        b = normalizar(a)
        a_mp3(b, sr, p, 96)
        print(f"{p.parent.name}/{p.name}: pico {antes:.2f} → {float(np.abs(b).max()):.2f}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
