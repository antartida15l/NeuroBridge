from pydantic import BaseModel, EmailStr, Field, model_validator

from app.core import claves


class RegistroIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=claves.MINIMO, max_length=claves.MAXIMO)
    acepta_terminos: bool

    @model_validator(mode="after")
    def _clave_fuerte(self):
        claves.exigir(self.password, str(self.email))
        return self


class RegistroOut(BaseModel):
    access_token: str | None = None      # None cuando primero hay que confirmar el correo
    token_type: str = "bearer"
    necesita_verificacion: bool = False


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(max_length=128)


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class EmailIn(BaseModel):
    email: EmailStr


class CodigoIn(BaseModel):
    email: EmailStr
    codigo: str = Field(pattern=r"^\d{6}$")


class RestablecerIn(CodigoIn):
    nueva_password: str = Field(min_length=claves.MINIMO, max_length=claves.MAXIMO)

    @model_validator(mode="after")
    def _clave_fuerte(self):
        claves.exigir(self.nueva_password, str(self.email))
        return self


class GoogleIn(BaseModel):
    credential: str = Field(min_length=20, max_length=4096)
    acepta_terminos: bool = False        # solo hace falta al crear una cuenta nueva


class PinIn(BaseModel):
    pin: str = Field(pattern=r"^\d{4,6}$")


class PinSetIn(PinIn):
    password: str | None = Field(default=None, max_length=128)           # cuentas con contraseña
    pin_actual: str | None = Field(default=None, pattern=r"^\d{4,6}$")   # cuentas de Google que cambian su PIN


class UsuarioOut(BaseModel):
    id: str
    email: str
    rol: str
    tiene_password: bool = True
    tiene_pin: bool = False