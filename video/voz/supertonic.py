"""Supertonic 3 (Supertone, modelo OpenRAIL-M; código de ejemplo MIT) portado a Python con onnxruntime.

Genera narraciones en español para los videos de los mundos y las frases fijas de la app. Corre en la
computadora del equipo, una sola vez: el niño nunca usa este modelo directamente.
Port fiel de web/helper.js del repositorio oficial (supertone-inc/supertonic).
"""
from __future__ import annotations

import json
import re
import unicodedata
import wave
from pathlib import Path

import numpy as np
import onnxruntime as ort

EMOJI = re.compile("[\U0001F600-\U0001F64F\U0001F300-\U0001F5FF\U0001F680-\U0001F6FF\U0001F700-\U0001FAFF\u2600-\u27BF\U0001F1E6-\U0001F1FF]+")
REEMPLAZOS = {"–": "-", "‑": "-", "—": "-", "_": " ", "\u201C": '"', "\u201D": '"', "\u2018": "'", "\u2019": "'", "´": "'", "`": "'",
              "[": " ", "]": " ", "|": " ", "/": " ", "#": " ", "→": " ", "←": " "}


def preprocesar(texto: str, lang: str = "es") -> str:
    t = unicodedata.normalize("NFKD", texto)
    t = EMOJI.sub("", t)
    for a, b in REEMPLAZOS.items():
        t = t.replace(a, b)
    t = re.sub("[♥☆♡©\\\\]", "", t)
    for a, b in ((" ,", ","), (" .", "."), (" !", "!"), (" ?", "?"), (" ;", ";"), (" :", ":"), (" '", "'")):
        t = t.replace(a, b)
    while '""' in t:
        t = t.replace('""', '"')
    t = re.sub(r"\s+", " ", t).strip()
    if not re.search(r"[.!?;:,'\"')\]}…»]$", t):
        t += "."
    return f"<{lang}>{t}</{lang}>"


class Supertonic:
    def __init__(self, carpeta: Path):
        onnx = carpeta / "onnx"
        self.cfg = json.loads((onnx / "tts.json").read_text(encoding="utf-8"))
        self.indexer = json.loads((onnx / "unicode_indexer.json").read_text(encoding="utf-8"))
        op = ort.SessionOptions()
        op.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        prov = ["CPUExecutionProvider"]
        self.dp = ort.InferenceSession(str(onnx / "duration_predictor.onnx"), op, providers=prov)
        self.enc = ort.InferenceSession(str(onnx / "text_encoder.onnx"), op, providers=prov)
        self.vec = ort.InferenceSession(str(onnx / "vector_estimator.onnx"), op, providers=prov)
        self.voc = ort.InferenceSession(str(onnx / "vocoder.onnx"), op, providers=prov)
        self.sr = self.cfg["ae"]["sample_rate"]
        self.carpeta = carpeta

    def estilo(self, voz: str) -> tuple[np.ndarray, np.ndarray]:
        d = json.loads((self.carpeta / "voice_styles" / f"{voz}.json").read_text(encoding="utf-8"))
        ttl = np.array(d["style_ttl"]["data"], dtype=np.float32).reshape(d["style_ttl"]["dims"])
        dpe = np.array(d["style_dp"]["data"], dtype=np.float32).reshape(d["style_dp"]["dims"])
        return ttl, dpe

    def frase(self, texto: str, voz: str = "F1", pasos: int = 8, velocidad: float = 1.0, semilla: int = 7) -> np.ndarray:
        ttl, dpe = self.estilo(voz)
        t = preprocesar(texto)
        ids = np.array([[self.indexer[ord(c)] if ord(c) < len(self.indexer) else -1 for c in t]], dtype=np.int64)
        mask = np.ones((1, 1, ids.shape[1]), dtype=np.float32)
        dur = self.dp.run(None, {"text_ids": ids, "style_dp": dpe, "text_mask": mask})[0] / velocidad
        emb = self.enc.run(None, {"text_ids": ids, "style_ttl": ttl, "text_mask": mask})[0]
        chunk = self.cfg["ae"]["base_chunk_size"] * self.cfg["ttl"]["chunk_compress_factor"]
        dim = self.cfg["ttl"]["latent_dim"] * self.cfg["ttl"]["chunk_compress_factor"]
        largo = int((int(float(dur.max()) * self.sr) + chunk - 1) // chunk)
        rng = np.random.default_rng(semilla)
        xt = rng.standard_normal((1, dim, largo)).astype(np.float32)
        lmask = np.ones((1, 1, largo), dtype=np.float32)
        total = np.full((1,), pasos, dtype=np.float32)
        for paso in range(pasos):
            xt = self.vec.run(None, {"noisy_latent": xt, "text_emb": emb, "style_ttl": ttl, "latent_mask": lmask,
                                     "text_mask": mask, "current_step": np.full((1,), paso, dtype=np.float32),
                                     "total_step": total})[0]
        wav = self.voc.run(None, {"latent": xt})[0].reshape(-1)
        return wav[: int(float(dur.max()) * self.sr)]

    def texto(self, texto: str, voz: str = "F1", pasos: int = 8, velocidad: float = 1.0, pausa: float = 0.3) -> np.ndarray:
        """Varias oraciones: una por una, con una pausa corta entre ellas."""
        partes = [p for p in re.split(r"(?<=[.!?])\s+", texto.strip()) if p]
        silencio = np.zeros(int(pausa * self.sr), dtype=np.float32)
        audio = []
        for i, p in enumerate(partes):
            if i:
                audio.append(silencio)
            audio.append(self.frase(p, voz, pasos, velocidad, semilla=7 + i))
        return np.concatenate(audio) if audio else np.zeros(1, dtype=np.float32)


def guardar_wav(ruta: Path, audio: np.ndarray, sr: int) -> None:
    pcm = (np.clip(audio, -1, 1) * 32767).astype("<i2")
    with wave.open(str(ruta), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())
