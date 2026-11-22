from app.config import get_settings


class NoConfigurado(Exception):
    pass


class CredencialInvalida(Exception):
    pass


def verificar_credencial(credential: str) -> dict:
    """Valida el 'ID token' que entrega el botón de Google (firma, caducidad y que esté
    emitido para NUESTRA aplicación) y devuelve {sub, email}."""
    client_id = get_settings().google_client_id
    if not client_id:
        raise NoConfigurado()
    try:
        from google.auth.transport import requests as g_requests  # import tardío
        from google.oauth2 import id_token

        info = id_token.verify_oauth2_token(credential, g_requests.Request(), client_id)
    except ValueError as e:
        raise CredencialInvalida() from e
    except ImportError as e:  # falta instalar google-auth
        raise NoConfigurado() from e
    if not info.get("email") or not info.get("email_verified"):
        raise CredencialInvalida()
    return {"sub": str(info["sub"]), "email": str(info["email"]).lower()}