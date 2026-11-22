"""Correos con diseño de NeuroBridge (confirmar correo, recuperar contraseña, cuenta creada por el admin).

Funciona en Gmail, Outlook y celulares: tablas y estilos en línea, sin imágenes externas
(el logo está hecho con HTML, así no lo bloquea el correo). Siempre va también la versión en texto.

Uso (con el logo incrustado, se ve aunque el correo bloquee imágenes externas):
    from email.message import EmailMessage
    from app.core.plantillas_correo import armar_mensaje
    msg = EmailMessage()
    msg["From"], msg["To"] = remitente, destino
    armar_mensaje(msg, "verificar", "482913", minutos=15)
    smtp.send_message(msg)
"""
from email.message import EmailMessage
from html import escape
from pathlib import Path
from typing import Literal

LOGO = Path(__file__).resolve().parent.parent / "static" / "correo-logo.png"
LOGO_CID = "nb-logo"

Proposito = Literal["verificar", "recuperar", "invitacion"]

_TEXTOS = {
    "verificar": {
        "asunto": "Tu código para confirmar tu correo · NeuroBridge",
        "titulo": "Confirma tu correo",
        "intro": "Gracias por crear tu cuenta. Escribe este código en NeuroBridge para confirmar que este correo es tuyo.",
        "despues": "Después vas a elegir los permisos (cámara, guía con IA y más) y crear el perfil de tu hijo o hija.",
    },
    "recuperar": {
        "asunto": "Tu código para cambiar la contraseña · NeuroBridge",
        "titulo": "Cambia tu contraseña",
        "intro": "Recibimos un pedido para cambiar la contraseña de tu cuenta. Escribe este código en NeuroBridge para elegir una nueva.",
        "despues": "Si no lo pediste tú, ignora este correo: tu contraseña no cambia.",
    },
    "invitacion": {
        "asunto": "Te crearon una cuenta en NeuroBridge",
        "titulo": "Tu cuenta está lista",
        "intro": "El equipo de NeuroBridge te creó una cuenta. Para entrar, ve a «Olvidé mi contraseña», escribe tu correo y usa este código para elegir tu contraseña.",
        "despues": "Si no esperabas esta cuenta, ignora este correo.",
    },
}

_PASOS = [
    ("#12b5a6", "Aprende a su ritmo", "Los ejercicios suben o bajan de nivel."),
    ("#ffb020", "La familia acompaña", "Ves su avance y sus avisos con tu PIN."),
    ("#7c5cfa", "Tú decides", "Cada permiso dice qué hace y qué no."),
]


def correo_codigo(proposito: Proposito, codigo: str, minutos: int = 15, con_logo: bool = False) -> tuple[str, str, str]:
    t = _TEXTOS[proposito]
    cod = escape(codigo)
    digitos = "".join(
        f'<td style="padding:0 3px"><div style="width:38px;height:52px;line-height:52px;border-radius:11px;'
        f'background:#eef2ff;border:1px solid #d6defa;font:800 26px/52px Arial,Helvetica,sans-serif;color:#1e3fbf;'
        f'text-align:center">{escape(c)}</div></td>'
        for c in codigo
    )
    pasos = "".join(
        f'<td width="33%" valign="top" style="padding:0 6px">'
        f'<div style="width:22px;height:4px;border-radius:4px;background:{n}"></div>'
        f'<div style="font:700 14px Arial,Helvetica,sans-serif;color:#111c38;margin:4px 0 2px">{escape(a)}</div>'
        f'<div style="font:400 12px/1.45 Arial,Helvetica,sans-serif;color:#5d6a85">{escape(b)}</div></td>'
        for n, a, b in _PASOS
    ) if proposito == "verificar" else ""

    logo = (
        f'<img src="cid:{LOGO_CID}" width="40" height="40" alt="" style="display:block;border:0;border-radius:11px">'
        if con_logo else
        '<div style="width:40px;height:40px;border-radius:11px;background:#ffffff;text-align:center;'
        'font:800 22px/40px Arial,Helvetica,sans-serif;color:#2f5bea">N</div>'
    )
    html = f"""<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>{escape(t["asunto"])}</title></head>
<body style="margin:0;padding:0;background:#f2f5fb">
<div style="display:none;max-height:0;overflow:hidden">Tu código es {cod}. Vence en {minutos} minutos.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f5fb">
<tr><td align="center" style="padding:28px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 8px 30px rgba(17,28,56,.08)">
    <tr><td style="background:#14246b;background-image:linear-gradient(135deg,#1b2d78,#2f5bea 70%,#12b5a6);padding:28px 32px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="width:40px;height:40px">{logo}</td>
        <td style="padding-left:12px;font:800 22px Arial,Helvetica,sans-serif;color:#ffffff;letter-spacing:-.5px">Neuro<span style="color:#a9c0ff">Bridge</span></td>
      </tr></table>
      <div style="font:800 26px/1.2 Arial,Helvetica,sans-serif;color:#ffffff;margin:26px 0 6px">{escape(t["titulo"])}</div>
      <div style="font:400 15px/1.5 Arial,Helvetica,sans-serif;color:#dbe4ff">Aprender a tu ritmo, con apoyo.</div>
    </td></tr>
    <tr><td style="padding:30px 32px 8px;font:400 15px/1.6 Arial,Helvetica,sans-serif;color:#2b3654">{escape(t["intro"])}</td></tr>
    <tr><td align="center" style="padding:18px 20px 6px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>{digitos}</tr></table>
    </td></tr>
    <tr><td align="center" style="padding:10px 32px 24px;font:600 13px Arial,Helvetica,sans-serif;color:#8d97ad">
      Vence en {minutos} minutos · Úsalo una sola vez
    </td></tr>
    {f'<tr><td style="padding:4px 26px 26px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f8fc;border-radius:14px"><tr><td style="padding:18px 10px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>{pasos}</tr></table></td></tr></table></td></tr>' if pasos else ''}
    <tr><td style="padding:0 32px 26px;font:400 14px/1.6 Arial,Helvetica,sans-serif;color:#5d6a85">{escape(t["despues"])}</td></tr>
    <tr><td style="padding:18px 32px;border-top:1px solid #eef1f7;font:400 12px/1.6 Arial,Helvetica,sans-serif;color:#8d97ad">
      Nunca te pediremos este código por teléfono ni por mensaje.<br>
      NeuroBridge no diagnostica ni reemplaza a un profesional de la salud o la educación.
    </td></tr>
  </table>
</td></tr></table>
</body></html>"""

    texto = (
        f"{t['titulo']}\n\n{t['intro']}\n\nTu código: {codigo}\n"
        f"Vence en {minutos} minutos y se usa una sola vez.\n\n{t['despues']}\n\n"
        "Nunca te pediremos este código por teléfono ni por mensaje.\n— NeuroBridge"
    )
    return t["asunto"], texto, html


def armar_mensaje(msg: EmailMessage, proposito: Proposito, codigo: str, minutos: int = 15) -> EmailMessage:
    """Pone asunto, texto y HTML en el mensaje; incrusta el logo si existe app/static/correo-logo.png."""
    con_logo = LOGO.exists()
    asunto, texto, html = correo_codigo(proposito, codigo, minutos, con_logo=con_logo)
    if "Subject" in msg:
        del msg["Subject"]
    msg["Subject"] = asunto
    msg.set_content(texto)
    msg.add_alternative(html, subtype="html")
    if con_logo:
        msg.get_payload()[1].add_related(LOGO.read_bytes(), "image", "png", cid=f"<{LOGO_CID}>")
    return msg


if __name__ == "__main__":
    # Vista previa:  python -m app.core.plantillas_correo > vista.html
    print(correo_codigo("verificar", "482913")[2])
