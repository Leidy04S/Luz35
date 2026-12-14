"""Errores de negocio con mensajes que se pueden mostrar al usuario."""
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException
from psycopg.errors import ExclusionViolation, UniqueViolation
from psycopg import OperationalError


class ErrorNegocio(Exception):
    """Distingue una regla incumplida de un fallo de programación."""

    def __init__(self, estado, mensaje):
        """Guarda el código HTTP y una explicación segura."""
        super().__init__(mensaje)
        self.estado = estado


# EXPO-14 3.3 · Excepciones
# El tipo de excepción determina el código HTTP. Todas las respuestas usan el campo mensaje
# para que la interfaz pueda mostrar el error sin revelar consultas SQL ni datos internos.
async def responder_error(request, error):
    """Presenta todos los errores de negocio con la misma estructura."""
    if isinstance(error, ErrorNegocio):
        codigo, mensaje = error.estado, str(error)
    elif isinstance(error, RequestValidationError):
        codigo, mensaje = 422, "Revisa los datos. Usa un correo válido y una contraseña de 8 a 128 caracteres." if request.url.path in ("/login", "/registro") else "Revisa las fechas y el identificador."
    elif isinstance(error, (ExclusionViolation, UniqueViolation)):
        codigo, mensaje = 409, "El horario coincide con otro que ya existe."
    elif isinstance(error, HTTPException):
        codigo, mensaje = error.status_code, "Esta ruta o método no está disponible."
    elif isinstance(error, OperationalError):
        codigo, mensaje = 503, "La base de datos no está disponible. Inténtalo más tarde."
    else:
        codigo, mensaje = 500, "No pudimos completar la operación. Inténtalo más tarde."
    cabeceras = {"WWW-Authenticate": "Bearer"} if codigo == 401 else {}
    return JSONResponse({"mensaje": mensaje}, status_code=codigo, headers=cabeceras)


def configurar_errores(app):
    """Centraliza las respuestas para no filtrar SQL, contraseñas ni trazas internas."""
    for tipo in (ErrorNegocio, RequestValidationError, HTTPException, ExclusionViolation,
                 UniqueViolation, OperationalError, Exception):
        app.add_exception_handler(tipo, responder_error)
