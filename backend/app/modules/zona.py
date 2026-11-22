"""Dependencias comunes: cuenta de familia, y cuenta de familia con la zona de padres abierta (PIN)."""
from fastapi import Depends, Header, HTTPException, status

from app.core.security import TokenInvalido, decodificar_token
from app.deps import usuario_actual


def padre(u: dict = Depends(usuario_actual)) -> dict:
    if u["rol"] != "padre":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Sin permiso")
    return u


def padre_con_zona(u: dict = Depends(padre), x_zona_padres: str | None = Header(default=None)) -> dict:
    err = HTTPException(status.HTTP_403_FORBIDDEN, detail={"codigo": "zona_padres_requerida"})
    if not x_zona_padres:
        raise err
    try:
        p = decodificar_token(x_zona_padres, "zona")
    except TokenInvalido:
        raise err
    if p["sub"] != u["id"] or p["ver"] != u["token_version"]:
        raise err
    return u
