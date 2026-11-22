import logging
import smtplib
import ssl
from email.message import EmailMessage

from app.config import get_settings

log = logging.getLogger("neurobridge.correo")

# Solo en modo "memoria" (pruebas): aquí quedan los correos "enviados".
BUZON: list[dict] = []


def enviar(destino: str, asunto: str, texto: str) -> None:
    """Envía un correo. Nunca lanza excepciones: se ejecuta en segundo plano, después de
    responder al usuario, y en los logs no se escribe ni el destinatario ni el contenido."""
    s = get_settings()
    try:
        if s.email_modo == "memoria":
            BUZON.append({"destino": destino, "asunto": asunto, "texto": texto})
            return
        if s.email_modo == "consola":
            # Solo para desarrollo: el "correo" aparece en la terminal donde corre uvicorn.
            print(f"\n=== CORREO (modo consola) ===\nPara: {destino}\nAsunto: {asunto}\n\n{texto}\n"
                  f"=============================\n", flush=True)
            return

        msg = EmailMessage()
        msg["From"] = s.email_remitente
        msg["To"] = destino
        msg["Subject"] = asunto
        msg.set_content(texto)
        contexto = ssl.create_default_context()
        if s.smtp_ssl:
            with smtplib.SMTP_SSL(s.smtp_host, s.smtp_port, context=contexto, timeout=20) as srv:
                srv.login(s.smtp_usuario, s.smtp_password)
                srv.send_message(msg)
        else:
            with smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=20) as srv:
                srv.starttls(context=contexto)
                srv.login(s.smtp_usuario, s.smtp_password)
                srv.send_message(msg)
    except Exception as e:  # noqa: BLE001
        log.error("No se pudo enviar un correo (%s)", type(e).__name__)


def enviar_codigo_verificacion(destino: str, codigo: str) -> None:
    minutos = get_settings().codigo_minutos
    enviar(
        destino,
        "Tu código de verificación de NeuroBridge",
        f"Hola,\n\nTu código para confirmar tu correo es:\n\n    {codigo}\n\n"
        f"Vence en {minutos} minutos. Si no creaste una cuenta en NeuroBridge, ignora este mensaje.\n",
    )


def enviar_codigo_recuperacion(destino: str, codigo: str) -> None:
    minutos = get_settings().codigo_minutos
    enviar(
        destino,
        "Recupera tu contraseña de NeuroBridge",
        f"Hola,\n\nTu código para cambiar tu contraseña es:\n\n    {codigo}\n\n"
        f"Vence en {minutos} minutos. Si no lo pediste tú, ignora este mensaje: tu contraseña "
        f"no cambiará.\n",
    )