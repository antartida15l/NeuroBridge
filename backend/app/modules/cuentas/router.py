from fastapi import (
    APIRouter, BackgroundTasks, Cookie, Depends, HTTPException, Request, Response, status,
)
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core import correo, google_auth
from app.core.rate_limit import limiter
from app.core.security import (
    COOKIE_REFRESH, TokenInvalido, borrar_cookie_refresh, crear_access_token,
    crear_refresh_token, crear_zona_token, decodificar_token, hash_secreto,
    poner_cookie_refresh, verificar_secreto,
)
from app.db import get_db
from app.deps import usuario_actual
from app.modules.consentimientos import service as consentimientos
from app.modules.cuentas import codigos, service
from app.modules.cuentas.schemas import (
    CodigoIn, EmailIn, GoogleIn, LoginIn, PinIn, PinSetIn, RegistroIn, RegistroOut,
    RestablecerIn, TokenOut, UsuarioOut,
)

router = APIRouter(prefix="/auth", tags=["cuentas"])

_HASH_FALSO = hash_secreto("hash-para-igualar-tiempos")
_CRED_MALAS = HTTPException(status.HTTP_401_UNAUTHORIZED, "Credenciales incorrectas")
_CODIGO_MALO = HTTPException(status.HTTP_400_BAD_REQUEST, "El código es incorrecto o ya venció")
# Misma respuesta exista o no la cuenta: así nadie puede averiguar qué correos están registrados
_GENERICO = {"mensaje": "Si el correo corresponde a una cuenta, te enviamos un código."}


def _emitir(response: Response, u: dict) -> TokenOut:
    poner_cookie_refresh(
        response, crear_refresh_token(u["id"], u["rol"], u["token_version"]))
    return TokenOut(access_token=crear_access_token(u["id"], u["rol"], u["token_version"]))


# ---------- Registro, login, sesión ----------
@router.post("/registro", response_model=RegistroOut, status_code=201)
@limiter.limit("5/minute")
def registro(request: Request, datos: RegistroIn, response: Response, tareas: BackgroundTasks,
             db: Session = Depends(get_db)):
    if not datos.acepta_terminos:
        raise HTTPException(422, "Debes aceptar los términos para registrarte")
    u = service.crear_usuario(db, datos.email, datos.password)
    if u is None:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Ese correo ya está registrado")
    consentimientos.registrar(db, u["id"], "terminos", True)

    if get_settings().requiere_verificacion_email:
        codigo = codigos.crear(db, u["id"], "verificar")
        db.commit()
        tareas.add_task(correo.enviar_codigo_verificacion, u["email"], codigo)
        return RegistroOut(necesita_verificacion=True)  # todavía sin sesión: falta confirmar el correo

    db.commit()
    return RegistroOut(access_token=_emitir(response, u).access_token)


@router.post("/login", response_model=TokenOut)
@limiter.limit("10/minute")
def login(request: Request, datos: LoginIn, response: Response,
          db: Session = Depends(get_db)):
    u = service.buscar_por_email(db, datos.email)
    if u is None:
        verificar_secreto(_HASH_FALSO, datos.password)
        raise _CRED_MALAS
    if not verificar_secreto(u["pass_hash"], datos.password):
        raise _CRED_MALAS
    # Solo se avisa de que falta confirmar el correo a quien ya demostró saber la contraseña
    if get_settings().requiere_verificacion_email and not u["email_verificado"]:
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail={"codigo": "email_no_verificado"})
    return _emitir(response, u)


@router.post("/refresh", response_model=TokenOut)
@limiter.limit("30/minute")
def refresh(request: Request, response: Response,
            nb_refresh: str | None = Cookie(default=None, alias=COOKIE_REFRESH),
            db: Session = Depends(get_db)):
    no_auth = HTTPException(status.HTTP_401_UNAUTHORIZED, "Sesión no válida")
    if nb_refresh is None:
        raise no_auth
    try:
        payload = decodificar_token(nb_refresh, "refresh")
    except TokenInvalido:
        raise no_auth
    u = service.buscar_por_id(db, payload["sub"])
    if u is None or u["token_version"] != payload["ver"]:
        raise no_auth
    return _emitir(response, u)  # rota también el refresh


@router.post("/logout", status_code=204)
def logout(response: Response):
    borrar_cookie_refresh(response)


@router.post("/logout-todo", status_code=204)
def logout_todo(response: Response, u: dict = Depends(usuario_actual),
                db: Session = Depends(get_db)):
    service.cerrar_todas_las_sesiones(db, u["id"])
    borrar_cookie_refresh(response)


@router.get("/yo", response_model=UsuarioOut)
def yo(u: dict = Depends(usuario_actual)):
    return UsuarioOut(id=u["id"], email=u["email"], rol=u["rol"],
                      tiene_password=u["tiene_password"], tiene_pin=u["tiene_pin"])


# ---------- Confirmar el correo ----------
@router.post("/verificar-email/reenviar", status_code=202)
@limiter.limit("5/minute")
def reenviar_verificacion(request: Request, datos: EmailIn, tareas: BackgroundTasks,
                          db: Session = Depends(get_db)):
    u = service.buscar_por_email(db, datos.email)
    if u and not u["email_verificado"] and codigos.puede_pedir(db, u["id"], "verificar"):
        codigo = codigos.crear(db, u["id"], "verificar")
        db.commit()
        tareas.add_task(correo.enviar_codigo_verificacion, u["email"], codigo)
    return _GENERICO


@router.post("/verificar-email", response_model=TokenOut)
@limiter.limit("10/minute")
def verificar_email(request: Request, datos: CodigoIn, response: Response,
                    db: Session = Depends(get_db)):
    u = service.buscar_por_email(db, datos.email)
    if u is None or not codigos.consumir(db, u["id"], "verificar", datos.codigo):
        raise _CODIGO_MALO
    service.marcar_email_verificado(db, u["id"])
    return _emitir(response, u)  # al confirmar el correo, la sesión queda abierta


# ---------- Recuperar la contraseña ----------
@router.post("/olvide-password", status_code=202)
@limiter.limit("5/minute")
def olvide_password(request: Request, datos: EmailIn, tareas: BackgroundTasks,
                    db: Session = Depends(get_db)):
    u = service.buscar_por_email(db, datos.email)
    if u and codigos.puede_pedir(db, u["id"], "recuperar"):
        codigo = codigos.crear(db, u["id"], "recuperar")
        db.commit()
        tareas.add_task(correo.enviar_codigo_recuperacion, u["email"], codigo)
    return _GENERICO


@router.post("/restablecer-password", status_code=204)
@limiter.limit("10/minute")
def restablecer_password(request: Request, datos: RestablecerIn, db: Session = Depends(get_db)):
    u = service.buscar_por_email(db, datos.email)
    if u is None or not codigos.consumir(db, u["id"], "recuperar", datos.codigo):
        raise _CODIGO_MALO
    service.cambiar_password(db, u["id"], datos.nueva_password)


# ---------- Ingreso con Google ----------
@router.post("/google", response_model=TokenOut)
@limiter.limit("10/minute")
def entrar_con_google(request: Request, datos: GoogleIn, response: Response,
                      db: Session = Depends(get_db)):
    try:
        g = google_auth.verificar_credencial(datos.credential)
    except google_auth.NoConfigurado:
        raise HTTPException(status.HTTP_501_NOT_IMPLEMENTED,
                            "El ingreso con Google no está configurado")
    except google_auth.CredencialInvalida:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "No pudimos verificar tu cuenta de Google")

    u = service.buscar_por_google_sub(db, g["sub"]) or service.buscar_por_email(db, g["email"])
    # Google es solo para familias: especialistas y administración entran siempre con su contraseña
    # (así nadie que controle ese correo en Google puede saltarse la clave de una cuenta con más permisos).
    if u is not None and u["rol"] != "padre":
        raise HTTPException(status.HTTP_403_FORBIDDEN,
                            "Las cuentas de especialista y de administración entran con correo y contraseña.")
    if u is None:
        if not datos.acepta_terminos:
            raise HTTPException(status.HTTP_409_CONFLICT, detail={"codigo": "terminos_requeridos"})
        u = service.crear_usuario_google(db, g["email"], g["sub"])
        consentimientos.registrar(db, u["id"], "terminos", True)
        db.commit()
    elif u["google_sub"] is None:
        service.vincular_google(db, u, g["sub"])
        u = service.buscar_por_id(db, u["id"])
    elif u["google_sub"] != g["sub"]:
        raise HTTPException(status.HTTP_409_CONFLICT,
                            "Ese correo ya está vinculado a otra cuenta de Google")
    return _emitir(response, u)


# ---------- PIN de la zona de padres ----------
@router.put("/pin", status_code=204)
@limiter.limit("10/minute")
def definir_pin(request: Request, datos: PinSetIn, u: dict = Depends(usuario_actual),
                db: Session = Depends(get_db)):
    completo = service.buscar_por_id(db, u["id"])
    if completo["tiene_password"]:
        if not datos.password or not verificar_secreto(completo["pass_hash"], datos.password):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Contraseña incorrecta")
    elif service.tiene_pin(db, u["id"]):
        # Cuenta de Google (sin contraseña): el primer PIN se define libremente;
        # para cambiarlo hay que demostrar el PIN actual.
        if not datos.pin_actual or service.verificar_pin(db, u["id"], datos.pin_actual) != "ok":
            raise HTTPException(status.HTTP_403_FORBIDDEN, "PIN actual incorrecto")
    service.guardar_pin(db, u["id"], datos.pin)


@router.post("/pin/verificar")
@limiter.limit("20/minute")
def verificar_pin(request: Request, datos: PinIn, u: dict = Depends(usuario_actual),
                  db: Session = Depends(get_db)):
    resultado = service.verificar_pin(db, u["id"], datos.pin)
    if resultado == "ok":
        return {
            "ok": True,
            "zona_token": crear_zona_token(u["id"], u["rol"], u["token_version"]),
            "expira_en_min": get_settings().zona_padres_minutes,
        }
    if resultado == "bloqueado":
        raise HTTPException(
            status.HTTP_423_LOCKED,
            f"PIN bloqueado por {service.BLOQUEO_PIN_MIN} minutos por demasiados intentos")
    if resultado == "sin_pin":
        raise HTTPException(status.HTTP_409_CONFLICT, "Aún no has definido un PIN")
    raise HTTPException(status.HTTP_403_FORBIDDEN, "PIN incorrecto")