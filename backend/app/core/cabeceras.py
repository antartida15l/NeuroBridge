"""Cabeceras de seguridad HTTP en todas las respuestas de la API.

La API solo devuelve JSON (salvo /docs de FastAPI), así que la política es muy estricta:
no se puede incrustar en otra página, no carga nada de fuera y no se guarda en cachés compartidas.
/docs y /redoc necesitan los scripts de su CDN y reciben una política más amplia.
"""
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

CSP_API = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
CSP_DOCS = (
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
    "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; img-src 'self' data: https://fastapi.tiangolo.com; "
    "frame-ancestors 'none'"
)
_DOCS = ("/docs", "/redoc", "/openapi.json")

COMUNES = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    # La API no usa cámara, micrófono ni ubicación: la cámara vive en el frontend
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
}


class CabecerasSeguridad(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        respuesta = await call_next(request)
        for k, v in COMUNES.items():
            respuesta.headers.setdefault(k, v)
        docs = request.url.path.startswith(_DOCS)
        respuesta.headers.setdefault("Content-Security-Policy", CSP_DOCS if docs else CSP_API)
        # Datos de niños: que ningún proxy ni el navegador los guarde en disco
        if not docs:
            respuesta.headers.setdefault("Cache-Control", "no-store")
        if request.url.scheme == "https":
            respuesta.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        return respuesta
