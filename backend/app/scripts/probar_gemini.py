"""Diagnóstico de la conexión con Gemini.

    python -m app.scripts.probar_gemini

1. Prueba la conexión a generativelanguage.googleapis.com (10 s).
2. Lista los modelos de la clave y dice si GEMINI_MODELO está entre ellos.
3. Hace una pregunta corta y muestra status, segundos y texto.

Nunca imprime la clave: va en la cabecera x-goog-api-key, no en la URL.
"""
import sys
import time

import httpx

from app.config import get_settings

BASE = "https://generativelanguage.googleapis.com"
TIEMPO = httpx.Timeout(10.0)
OK, MAL, AVISO = "  ✓", "  ✗", "  !"


def _seg(t0: float) -> str:
    return f"{time.monotonic() - t0:.1f} s"


def conexion() -> bool:
    print("1. Conexión")
    t0 = time.monotonic()
    try:
        r = httpx.get(f"{BASE}/", timeout=TIEMPO)
        print(f"{OK} responde (HTTP {r.status_code}) en {_seg(t0)}")
        return True
    except httpx.HTTPError as e:
        print(f"{MAL} sin conexión: {e.__class__.__name__} tras {_seg(t0)}")
        return False


def modelos(clave: str, modelo: str) -> None:
    print("2. Modelos disponibles para la clave")
    t0 = time.monotonic()
    nombres: list[str] = []
    pagina = None
    try:
        while True:
            params = {"pageSize": 1000, **({"pageToken": pagina} if pagina else {})}
            r = httpx.get(f"{BASE}/v1beta/models", headers={"x-goog-api-key": clave},
                          params=params, timeout=TIEMPO)
            if r.status_code != 200:
                print(f"{MAL} HTTP {r.status_code} en {_seg(t0)}: {r.text[:200]}")
                return
            datos = r.json()
            nombres += [
                m["name"].removeprefix("models/")
                for m in datos.get("models", [])
                if "generateContent" in m.get("supportedGenerationMethods", [])
            ]
            pagina = datos.get("nextPageToken")
            if not pagina:
                break
    except httpx.HTTPError as e:
        print(f"{MAL} {e.__class__.__name__} tras {_seg(t0)}")
        return
    print(f"{OK} {len(nombres)} modelos con generateContent ({_seg(t0)})")
    for n in sorted(x for x in nombres if x.startswith("gemini")):
        print(f"      {n}")
    if modelo in nombres:
        print(f"{OK} GEMINI_MODELO={modelo!r} existe")
    else:
        print(f"{MAL} GEMINI_MODELO={modelo!r} NO está en la lista")


def pregunta(clave: str, modelo: str, url: str) -> None:
    print(f"3. Pregunta corta a {modelo}")
    cuerpo = {
        "contents": [{"role": "user", "parts": [{"text": "Responde en español, en una frase: ¿qué es la atención?"}]}],
        "generationConfig": {"maxOutputTokens": 200},
    }
    t0 = time.monotonic()
    try:
        r = httpx.post(url.format(modelo=modelo), headers={"x-goog-api-key": clave},
                       json=cuerpo, timeout=httpx.Timeout(20.0, connect=5.0))
    except httpx.HTTPError as e:
        print(f"{MAL} {e.__class__.__name__} tras {_seg(t0)}")
        return
    print(f"  status {r.status_code} en {_seg(t0)}")
    if r.status_code != 200:
        print(f"  {r.text[:300]}")
        return
    partes = (r.json().get("candidates") or [{}])[0].get("content", {}).get("parts", [])
    texto = "".join(p.get("text", "") for p in partes if not p.get("thought"))
    print(f"  texto: {texto.strip()[:300] or '(vacío)'}")


def main() -> int:
    s = get_settings()
    clave = (s.gemini_api_key or "").strip()
    modelo = (s.gemini_modelo or "").strip()
    print(f"GEMINI_API_KEY: {'puesta' if clave else 'VACÍA'} · GEMINI_MODELO: {modelo!r}")
    if not clave:
        return 1
    if not conexion():
        return 1
    modelos(clave, modelo)
    pregunta(clave, modelo, s.gemini_url)
    return 0


if __name__ == "__main__":
    sys.exit(main())
