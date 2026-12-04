"""Piezas compartidas por los scripts de ml/: mismas constantes y el mismo preprocesado que el navegador.

Tiene que coincidir con frontend/src/ia/emociones.ts. Si cambias algo allí, cámbialo aquí.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image

RAIZ = Path(__file__).resolve().parents[1]
MODELO_POR_DEFECTO = RAIZ / "frontend" / "public" / "models" / "enet_b0_8_best_vgaf.onnx"

TAM_ENTRADA = 224
MEDIA = np.array([0.485, 0.456, 0.406], dtype=np.float32)
DESV = np.array([0.229, 0.224, 0.225], dtype=np.float32)

# Orden de salida del modelo (HSEmotion, 8 clases) con los nombres que usa la app
EMOCIONES = ("enojo", "desprecio", "asco", "miedo", "feliz", "neutral", "triste", "sorpresa")
# Por debajo de esta confianza la app registra «sin dato» (UMBRAL_CONFIANZA en filtroSenales.ts)
UMBRAL_CONFIANZA = 0.45

# Etiquetas en inglés de los datasets más comunes -> nombre de la app
SINONIMOS = {
    "anger": "enojo", "angry": "enojo", "contempt": "desprecio", "disgust": "asco",
    "fear": "miedo", "happiness": "feliz", "happy": "feliz", "neutral": "neutral",
    "sadness": "triste", "sad": "triste", "surprise": "sorpresa",
}

EXTENSIONES = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}


def normalizar_etiqueta(etiqueta: str) -> str:
    e = etiqueta.strip().lower()
    e = SINONIMOS.get(e, e)
    if e not in EMOCIONES:
        raise ValueError(f"Etiqueta desconocida: {etiqueta!r}. Usa una de {EMOCIONES} o su nombre en inglés.")
    return e


def preprocesar(ruta: Path) -> np.ndarray:
    """Imagen de una cara YA recortada -> tensor [1, 3, 224, 224] normalizado como en el navegador."""
    with Image.open(ruta) as img:
        rgb = img.convert("RGB").resize((TAM_ENTRADA, TAM_ENTRADA), Image.BILINEAR)
    x = np.asarray(rgb, dtype=np.float32) / 255.0
    x = (x - MEDIA) / DESV
    return x.transpose(2, 0, 1)[None, ...].astype(np.float32)


def softmax(z: np.ndarray) -> np.ndarray:
    z = z - z.max(axis=-1, keepdims=True)
    e = np.exp(z)
    return e / e.sum(axis=-1, keepdims=True)


def abrir_sesion(modelo: Path):
    import onnxruntime as ort

    if not modelo.exists():
        raise SystemExit(f"No existe el modelo: {modelo}\nCópialo como indica frontend/public/models/LEEME.txt")
    return ort.InferenceSession(str(modelo), providers=["CPUExecutionProvider"])


def predecir(sesion, x: np.ndarray) -> np.ndarray:
    """Probabilidades [N, 8]."""
    nombre = sesion.get_inputs()[0].name
    return softmax(sesion.run(None, {nombre: x})[0])


def imagenes_de(carpeta: Path) -> list[Path]:
    return sorted(p for p in carpeta.rglob("*") if p.suffix.lower() in EXTENSIONES)
