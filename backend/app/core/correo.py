import logging
import smtplib
import ssl
from email.message import EmailMessage

from app.config import get_settings
from app.core.plantillas_correo import Proposito, armar_mensaje, correo_codigo

log = logging.getLogger("neurobridge.correo")

# Solo en modo "memoria" (pruebas): aquí quedan los correos "enviados".
BUZON: list[dict] = []


def _enviar_codigo(destino: str, proposito: Proposito, codigo: str) -> None:
    """Envía un correo con plantilla HTML + texto usando armar_mensaje."""
    s = get_settings()
    minutos = s.codigo_minutos
    try:
        if s.email_modo == "memoria":
            asunto, texto, html = correo_codigo(proposito, codigo, minutos=minutos, con_logo=False)
            BUZON.append({
                "destino": destino,
                "asunto": asunto,
                "texto": texto,
                "html": html,
                "proposito": proposito,
                "codigo": codigo,
            })
            return

        if s.email_modo == "consola":
            asunto, texto, _ = correo_codigo(proposito, codigo, minutos=minutos, con_logo=False)
            print(
                f"\n=== CORREO (modo consola) ===\nPara: {destino}\nAsunto: {asunto}\n\n{texto}\n"
                f"=============================\n",
                flush=True,
            )
            return

        msg = EmailMessage()
        msg["From"] = s.email_remitente
        msg["To"] = destino
        armar_mensaje(msg, proposito, codigo, minutos=minutos)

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


def enviar(destino: str, asunto: str, texto: str) -> None:
    """Envía un correo genérico en texto plano (por si alguna parte del código aún llama a enviar)."""
    s = get_settings()
    try:
        if s.email_modo == "memoria":
            BUZON.append({"destino": destino, "asunto": asunto, "texto": texto})
            return
        if s.email_modo == "consola":
            print(
                f"\n=== CORREO (modo consola) ===\nPara: {destino}\nAsunto: {asunto}\n\n{texto}\n"
                f"=============================\n",
                flush=True,
            )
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
    _enviar_codigo(destino, "verificar", codigo)


def enviar_codigo_recuperacion(destino: str, codigo: str) -> None:
    _enviar_codigo(destino, "recuperar", codigo)


def enviar_invitacion_cuenta(destino: str, codigo: str) -> None:
    _enviar_codigo(destino, "invitacion", codigo)