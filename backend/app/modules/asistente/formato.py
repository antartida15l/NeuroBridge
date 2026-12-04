"""Deja las respuestas de la IA en el formato que la guía sabe mostrar.

El chat entiende un Markdown mínimo: **negrita**, *cursiva*, viñetas que empiezan con «- » y listas
numeradas «1. ». Esto convierte lo que el modelo suele mandar (viñetas con «*», títulos con «#»,
saludos de cortesía, líneas en blanco de más) a ese formato, sin cambiar el contenido.
"""
import re

_SALUDO = re.compile(
    # Solo el saludo en sí («¡Hola!», «Hola,», «Buenos días.») y una frase de cortesía detrás
    r"^\s*¡?\s*(hola|buen[oa]s?(\s+(d[ií]as|tardes|noches))?)\s*[.!,]+\s*"
    r"(¡?\s*(qu[eé]|es un) gusto[^.!?\n]{0,40}[.!?]+\s*)?",
    re.IGNORECASE,
)
_TITULO = re.compile(r"^\s{0,3}#{1,6}\s*(.+?)\s*#*\s*$")
_VINETA = re.compile(r"^(\s*)[*•·‣▪–]\s+")
_SUBRAYADO = re.compile(r"__(.+?)__")


def limpiar(texto: str) -> str:
    texto = texto.replace("\r\n", "\n").strip()
    texto = _SALUDO.sub("", texto, count=1)
    lineas = []
    for linea in texto.split("\n"):
        m = _TITULO.match(linea)
        if m:
            linea = f"**{m.group(1).strip('*').strip()}**"
        linea = _VINETA.sub(r"\1- ", linea)
        linea = _SUBRAYADO.sub(r"**\1**", linea)
        lineas.append(linea.rstrip())
    texto = re.sub(r"\n{3,}", "\n\n", "\n".join(lineas)).strip()
    if texto:
        texto = texto[0].upper() + texto[1:]
    return texto
