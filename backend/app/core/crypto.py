"""Cifrado de textos sensibles dentro de la aplicación (AES-256-GCM).

Se usa para lo que escriben las personas sobre un niño (notas del especialista y de la familia).
A diferencia de pgcrypto, la clave nunca viaja en una consulta SQL, así que no puede quedar en
los registros de PostgreSQL. El cifrado es autenticado: si alguien altera el texto en la base,
descifrar falla en lugar de devolver basura.

Clave: CIFRADO_KEY en .env (32 bytes en base64). Si no está, se deriva de CONDICION_KEY con HKDF,
así la demo funciona sin configurar nada nuevo. Formato guardado: «v1:» + base64(nonce ‖ cifrado).
Los textos antiguos sin prefijo se devuelven tal cual (compatibilidad con datos previos).
"""
import base64
import os
from functools import lru_cache

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

from app.config import get_settings

PREFIJO = "v1:"
_NONCE = 12


class TextoAlterado(Exception):
    """El texto cifrado no se pudo autenticar (clave equivocada o dato modificado)."""


@lru_cache
def _clave() -> bytes:
    s = get_settings()
    propia = getattr(s, "cifrado_key", "") or ""
    if propia:
        clave = base64.b64decode(propia)
        if len(clave) != 32:
            raise ValueError("CIFRADO_KEY debe ser de 32 bytes en base64 (python -c \"import os,base64;print(base64.b64encode(os.urandom(32)).decode())\")")
        return clave
    return HKDF(algorithm=hashes.SHA256(), length=32, salt=b"neurobridge-notas", info=b"aes-gcm-v1").derive(
        s.condicion_key.encode()
    )


def cifrar(texto: str, contexto: str = "") -> str:
    """Cifra un texto. `contexto` (p. ej. el id del niño) queda atado al cifrado:
    un texto copiado a otro niño no se puede descifrar."""
    nonce = os.urandom(_NONCE)
    datos = AESGCM(_clave()).encrypt(nonce, texto.encode("utf-8"), contexto.encode() or None)
    return PREFIJO + base64.b64encode(nonce + datos).decode("ascii")


def descifrar(guardado: str, contexto: str = "") -> str:
    if not guardado.startswith(PREFIJO):
        return guardado  # dato anterior al cifrado
    crudo = base64.b64decode(guardado[len(PREFIJO):])
    try:
        return AESGCM(_clave()).decrypt(crudo[:_NONCE], crudo[_NONCE:], contexto.encode() or None).decode("utf-8")
    except Exception as e:  # noqa: BLE001
        raise TextoAlterado() from e


def descifrar_o_aviso(guardado: str, contexto: str = "") -> str:
    """Para listados: una nota dañada no rompe todo el historial."""
    try:
        return descifrar(guardado, contexto)
    except TextoAlterado:
        return "[Esta nota no se pudo leer]"


@lru_cache
def _clave_seudonimo() -> bytes:
    return HKDF(algorithm=hashes.SHA256(), length=32, salt=b"neurobridge-seudonimo", info=b"hmac-v1").derive(_clave())


def seudonimo(valor: str) -> str:
    """Identificador estable pero irreversible (HMAC-SHA256) para exportar datos de investigación.
    Sin la clave del .env no se puede volver al id real ni cruzarlo con otra exportación de otro equipo."""
    import hmac

    return hmac.new(_clave_seudonimo(), valor.encode(), "sha256").hexdigest()[:16]
