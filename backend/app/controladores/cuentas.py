"""Entradas HTTP de registro, login y permisos."""
from app.observabilidad import trazador
from fastapi import APIRouter, Depends
from fastapi.security import HTTPBearer
from pydantic import BaseModel, Field, field_validator, ConfigDict

from app.excepciones import ErrorNegocio
from app.repositorios.usuarios import UsuariosSQL
from app.servicios.identidad import Identidad

router = APIRouter(tags=["Cuentas"])
identidad = Identidad(UsuariosSQL())
portador = HTTPBearer(auto_error=False)


class Credenciales(BaseModel):
    """Limita el tamaño de los datos y evita aceptar campos como rol."""
    model_config = ConfigDict(extra="forbid")
    correo: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=150)
    clave: str = Field(min_length=8, max_length=128)

    @field_validator("correo")
    @classmethod
    def normalizar(cls, valor):
        """Evita registrar dos veces un correo escrito con distintas mayúsculas."""
        return valor.lower()


class Registro(Credenciales):
    """El registro necesita además un nombre visible."""
    nombre: str = Field(pattern=r"\S", max_length=60)


@router.post("/registro", status_code=201)
@trazador.start_as_current_span("controlador.registrar")
def registrar(datos: Registro):
    """Crea una cuenta de cliente."""
    return identidad.registrar(datos)


@router.post("/login")
@trazador.start_as_current_span("controlador.iniciar_sesion")
def iniciar_sesion(datos: Credenciales):
    """Devuelve el JWT que pide Swagger en Authorize."""
    return identidad.entrar(datos)


# EXPO-07 3.3 · Permisos
# actual comprueba quién hace la solicitud. Si falta un token válido, responde con 401.
# administrador comprueba el rol de esa cuenta. Si es cliente, responde con 403.
@trazador.start_as_current_span("controlador.actual")
def actual(datos=Depends(portador)):
    """Exige un token válido en las rutas privadas."""
    return identidad.verificar(datos.credentials if datos else "")


@trazador.start_as_current_span("controlador.administrador")
def administrador(usuario=Depends(actual)):
    """Impide que un cliente cambie horarios o provoque fallos."""
    if usuario["rol"] != "admin":
        raise ErrorNegocio(403, "Solo el administrador puede realizar esta acción.")
    return usuario
