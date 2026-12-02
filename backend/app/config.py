from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # uvicorn y pytest se ejecutan desde backend/, el .env está en la raíz
    model_config = SettingsConfigDict(env_file="../.env", extra="ignore")

    database_url: str
    condicion_key: str
    cifrado_key: str = ""  # AES-256-GCM para notas; vacío = se deriva de condicion_key
    jwt_secret: str
    jwt_access_minutes: int = 15
    jwt_refresh_days: int = 30
    cookie_secure: bool = False  # True en producción (HTTPS)
    zona_padres_minutes: int = 5
    cors_origins: list[str] = ["http://localhost:5173"]

    # --- Correo: confirmación del correo y recuperación de contraseña ---
    requiere_verificacion_email: bool = True
    email_modo: str = "consola"      # "consola" (desarrollo) | "smtp" (real) | "memoria" (pruebas)
    email_remitente: str = "NeuroBridge <no-responder@neurobridge.local>"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_usuario: str = ""
    smtp_password: str = ""
    smtp_ssl: bool = False           # True = puerto 465 (SSL directo); False = 587 con STARTTLS
    codigo_minutos: int = 10         # vigencia de los códigos

    # --- Asistente guía para padres ---
    # "local": solo respuestas guiadas, sin enviar nada a nadie. "anthropic": además usa un modelo de IA
    # (requiere ASISTENTE_API_KEY y que el adulto active el consentimiento «Asistente con IA»).
    # --- Guía para padres ---
    asistente_proveedor: str = "local"
    gemini_api_key: str = ""
    gemini_api_key_2: str = ""
    gemini_api_key_3: str = ""
    gemini_api_key_4: str = ""
    gemini_api_key_5: str = ""
    gemini_api_keys: str = ""  # Opcional: varias separadas por coma
    gemini_modelo: str = "gemini-3.6-flash"
    gemini_url: str = "https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent"
    huggingface_api_key: str = ""
    huggingface_api_keys: str = ""  # Opcional: varias separadas por coma
    huggingface_url: str = "https://api-inference.huggingface.co/models/mistralai/Mistral-7B-Instruct-v0.3"
    asistente_limite_diario: int = 30
    # Si la IA tarda más, se responde con la guía escrita. Siempre MAYOR que el read de httpx (20 s):
    # así un error rápido (429/503) deja tiempo para probar otra clave o Hugging Face.
    asistente_espera_max_s: float = 25.0
    # Fotos a Gemini: apagado por defecto. Una foto puede mostrar la cara del niño y la regla es
    # que ninguna imagen del niño sale del equipo. Solo se activa a propósito con ASISTENTE_IMAGENES=true.
    asistente_imagenes: bool = False

    # --- Ingreso con Google ---
    google_client_id: str = ""

    jitsi_dominio: str = "meet.jit.si"
    webrtc_stun: str = ""
    
@lru_cache
def get_settings() -> Settings:
    return Settings()