"""Audio propio de los videos de los mundos: narración, música y efectos. Nada con derechos de autor.

    python audio/generar_audio.py            # todos los mundos
    python audio/generar_audio.py oceano     # solo algunos

Entrada: historias.json (lo crea `npx vite-node scripts/exportar-historias.ts` en frontend/).
Salida:  public/audio/<mundo>/<escena>.mp3, public/audio/<mundo>/musica.mp3, public/audio/sfx/*.mp3
         y src/audio.json (duración y «boca» de cada narración, para animar a la mascota).
- Narración: Supertonic 3 (voz F1, la misma de la app; cada guía con su voz).
- Música: compuesta por código para cada mundo (tonalidad, tempo e instrumento propios).
- Efectos: sintetizados (campana, whoosh, pop, chispas, golpe).
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ / "voz"))
from pregrabar import FFMPEG, descargar_modelo, MODELO, recortar  # noqa: E402
import subprocess  # noqa: E402
from supertonic import Supertonic  # noqa: E402

SR = 44100
FPS = 30
PUB = RAIZ / "public" / "audio"
NARRADOR = "F1"

def a_mp3(audio: np.ndarray, sr: int, destino: Path, kbps: int = 128) -> None:
    """MP3 de calidad para video (44,1 kHz). La voz de la app usa otro formato más liviano."""
    pcm = (np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes()
    subprocess.run([str(FFMPEG), "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(sr), "-ac", "1", "-i", "pipe:0",
                    "-b:a", f"{kbps}k", str(destino)], input=pcm, check=True, cwd=FFMPEG.parent)


def nivelar(a: np.ndarray, rms_objetivo: float = 0.16, pico: float = 0.95) -> np.ndarray:
    """Supertonic sale con poco volumen (pico ~0,4): la narración se lleva a un nivel parejo y claro."""
    voz = a[np.abs(a) > 0.01]
    rms = float(np.sqrt(np.mean(voz ** 2))) if voz.size else 0.0
    return a if rms == 0 else a * min(rms_objetivo / rms, pico / float(np.abs(a).max()))


# ---------- Música ----------
# (tempo, tónica MIDI, modo, instrumento del arpegio, batería)
ESTILO = {
    "oceano": (84, 60, "mayor", "marimba", "suave"), "granja": (100, 67, "mayor", "pluck", "alegre"),
    "frutas": (108, 65, "mayor", "pluck", "alegre"), "espacio": (76, 57, "menor", "campana", "nada"),
    "dinos": (92, 62, "menor", "marimba", "tambores"), "vehiculos": (112, 64, "mayor", "chip", "alegre"),
    "selva": (96, 62, "mayor", "marimba", "tambores"), "heroes": (104, 58, "mayor", "metal", "heroico"),
    "deportes": (120, 64, "mayor", "chip", "alegre"),
}
GRADOS = {"mayor": [0, 2, 4, 5, 7, 9, 11], "menor": [0, 2, 3, 5, 7, 8, 10]}
PROGRESION = {"mayor": [0, 4, 5, 3], "menor": [0, 5, 2, 6]}  # I V vi IV  /  i VI III VII


def hz(midi: float) -> float:
    return 440.0 * 2 ** ((midi - 69) / 12)


def env(n: int, ataque: float, caida: float) -> np.ndarray:
    t = np.arange(n) / SR
    return np.minimum(1.0, t / max(ataque, 1e-4)) * np.exp(-t / caida)


def tono(f: float, dur: float, timbre: str) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    if timbre == "marimba":
        s = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t * 30)
        return s * env(n, 0.003, 0.35)
    if timbre == "pluck":
        s = 2 / np.pi * np.arcsin(np.sin(2 * np.pi * f * t))  # triangular
        return s * env(n, 0.004, 0.22)
    if timbre == "campana":
        s = np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * 2.76 * f * t) + 0.25 * np.sin(2 * np.pi * 5.4 * f * t)
        return s * env(n, 0.002, 0.9) * 0.6
    if timbre == "chip":
        s = np.sign(np.sin(2 * np.pi * f * t)) * 0.35 + 0.4 * np.sin(2 * np.pi * f * t)
        return s * env(n, 0.003, 0.18)
    if timbre == "metal":  # tipo metales: sierra suavizada
        s = sum(np.sin(2 * np.pi * f * k * t) / k for k in range(1, 7))
        return s * env(n, 0.03, 0.5) * 0.5
    return np.sin(2 * np.pi * f * t) * env(n, 0.01, 0.5)


def ruido(dur: float, caida: float, rng: np.random.Generator, brillo: float = 1.0) -> np.ndarray:
    n = int(dur * SR)
    r = rng.standard_normal(n)
    if brillo > 1:  # agudo: diferencia de muestras
        r = np.diff(r, prepend=0)
    return r * env(n, 0.001, caida)


def bombo(dur: float = 0.35) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 110 * np.exp(-t * 18) + 45
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.001, 0.15)


def poner(pista: np.ndarray, sonido: np.ndarray, seg: float, vol: float) -> None:
    i = int(seg * SR)
    if i >= len(pista):
        return
    fin = min(len(pista), i + len(sonido))
    pista[i:fin] += sonido[: fin - i] * vol


def musica(mundo: str, duracion: float) -> np.ndarray:
    tempo, tonica, modo, timbre, bateria = ESTILO[mundo]
    rng = np.random.default_rng(sum(map(ord, mundo)))
    pulso = 60 / tempo
    pista = np.zeros(int((duracion + 1) * SR))
    escala = GRADOS[modo]
    compas = 0
    t = 0.0
    while t < duracion:
        grado = PROGRESION[modo][compas % 4]
        acorde = [tonica + escala[(grado + k) % 7] + 12 * ((grado + k) // 7) for k in (0, 2, 4)]
        # colchón (pad) suave
        for nota in acorde:
            poner(pista, tono(hz(nota - 12), pulso * 4.2, "pad") * env(int(pulso * 4.2 * SR), 0.4, 3.0), t, 0.05)
        # bajo en el 1 y el 3
        for b in (0, 2):
            poner(pista, tono(hz(acorde[0] - 24), pulso * 1.6, "pad"), t + b * pulso, 0.16)
        # arpegio en corcheas
        for k in range(8):
            nota = acorde[[0, 1, 2, 1, 0, 2, 1, 2][k]] + (12 if k in (2, 5) else 0)
            poner(pista, tono(hz(nota), pulso * 1.5, timbre), t + k * pulso / 2, 0.10)
        # melodía: una nota del acorde por pulso, con silencios a veces
        for k in range(4):
            if rng.random() < 0.7:
                nota = acorde[rng.integers(0, 3)] + 12
                poner(pista, tono(hz(nota), pulso * 0.95, timbre), t + k * pulso, 0.12)
        # batería
        for k in range(4):
            if bateria in ("alegre", "heroico", "tambores") and k in (0, 2):
                poner(pista, bombo(), t + k * pulso, 0.35)
            if bateria in ("alegre", "heroico") and k in (1, 3):
                poner(pista, ruido(0.18, 0.06, rng), t + k * pulso, 0.10)
            if bateria == "tambores":
                poner(pista, tono(hz(45 + (k % 2) * 5), 0.3, "pad") * env(int(0.3 * SR), 0.001, 0.08), t + k * pulso + pulso / 2, 0.25)
            if bateria != "nada":
                for h in range(2):
                    poner(pista, ruido(0.05, 0.015, rng, 2), t + k * pulso + h * pulso / 2, 0.025)
        compas += 1
        t += pulso * 4
    pista = pista[: int(duracion * SR)]
    desv = int(1.5 * SR)  # se apaga al final
    pista[-desv:] *= np.linspace(1, 0, desv)
    pista[: int(0.3 * SR)] *= np.linspace(0, 1, int(0.3 * SR))
    return pista / (np.abs(pista).max() + 1e-9) * 0.8


# ---------- Efectos ----------
def efectos() -> dict[str, np.ndarray]:
    rng = np.random.default_rng(3)
    campana = sum(tono(hz(n), 1.6, "campana") for n in (84, 88, 91, 96))
    n = int(0.6 * SR)
    t = np.arange(n) / SR
    whoosh = rng.standard_normal(n)
    whoosh = np.convolve(whoosh, np.ones(40) / 40, mode="same") * np.sin(np.pi * t / t[-1]) ** 2
    pop = tono(880, 0.15, "pad") * env(int(0.15 * SR), 0.001, 0.04) + tono(1320, 0.15, "pad") * env(int(0.15 * SR), 0.001, 0.03)
    chispas = np.zeros(int(1.4 * SR))
    for i in range(14):
        poner(chispas, tono(hz(84 + rng.integers(0, 16)), 0.3, "campana"), i * 0.08, 0.5)
    golpe = bombo(0.6) + 0.5 * ruido(0.6, 0.12, rng)
    return {k: v / (np.abs(v).max() + 1e-9) * 0.9 for k, v in
            {"campana": campana, "whoosh": whoosh, "pop": pop, "chispas": chispas, "golpe": golpe}.items()}


def boca(audio: np.ndarray) -> list[float]:
    """Volumen de la voz en cada cuadro (0 a 1): la mascota abre la boca cuando habla."""
    paso = SR // FPS
    rms = [float(np.sqrt(np.mean(audio[i:i + paso] ** 2))) for i in range(0, len(audio), paso)]
    tope = max(rms) or 1
    return [round(min(1, r / tope * 1.4), 2) for r in rms]


def main() -> int:
    historias = json.loads((RAIZ / "historias.json").read_text(encoding="utf-8"))
    pedidos = [m for m in sys.argv[1:] if m in historias] or list(historias)
    descargar_modelo()
    tts = Supertonic(MODELO)
    (PUB / "sfx").mkdir(parents=True, exist_ok=True)
    for nombre, audio in efectos().items():
        a_mp3(audio, SR, PUB / "sfx" / f"{nombre}.mp3")
    ruta_meta = RAIZ / "src" / "audio.json"
    meta = json.loads(ruta_meta.read_text(encoding="utf-8")) if ruta_meta.exists() else {}
    for m in pedidos:
        h = historias[m]
        carpeta = PUB / m
        carpeta.mkdir(parents=True, exist_ok=True)
        escenas = {}
        for e in h["escenas"]:
            voz = NARRADOR if e["voz"] == "narrador" else h["vozGuia"]
            audio = nivelar(recortar(tts.texto(e["texto"], voz, pasos=10, velocidad=0.95, pausa=0.35), SR))
            a_mp3(audio, SR, carpeta / f"{e['id']}.mp3", 96)
            escenas[e["id"]] = {"duracion": round(len(audio) / SR, 3), "boca": boca(audio)}
        # Cada escena dura su narración + aire; la música cubre todo el video
        total = sum(v["duracion"] + 1.2 for v in escenas.values()) + 1.0
        a_mp3(musica(m, total), SR, carpeta / "musica.mp3")
        meta[m] = {"escenas": escenas, "total": round(total, 3)}
        print(f"{m}: {total:.1f} s", flush=True)
        ruta_meta.write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
