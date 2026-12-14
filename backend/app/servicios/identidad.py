"""Reglas de registro y autenticación."""
from app.observabilidad import trazador
import os
import secrets
from datetime import datetime, timedelta, timezone

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError

from app.excepciones import ErrorNegocio
from app.interfaces.usuarios import Usuarios

CLAVE = os.getenv("JWT_SECRET") or secrets.token_urlsafe(48)
hash_clave = PasswordHasher()


# EXPO-23 [SOLID - D] El servicio depende del contrato Usuarios. El controlador elige el repositorio.
# El constructor recibe un objeto que sabe buscar y crear cuentas. El controlador le pasa
# UsuariosSQL y la prueba puede pasarle UsuariosMemoria sin cambiar la lógica de Identidad.
class Identidad:
    """Gestiona cuentas sin conocer SQL ni los detalles del transporte HTTP."""

    def __init__(self, usuarios: Usuarios):
        """Recibe la implementación para poder sustituirla en pruebas."""
        self.usuarios = usuarios

    @trazador.start_as_current_span("servicio.registrar")
    # EXPO-06 3.3 · Registro y JWT
    # En registrar guardamos el hash de Argon2. En entrar verificamos la contraseña y firmamos
    # un JWT que dura una hora. En verificar revisamos la firma y el vencimiento antes de buscar la cuenta.
    def registrar(self, datos):
        """El registro público siempre crea clientes."""
        if not self.usuarios.crear(datos.nombre, datos.correo, hash_clave.hash(datos.clave), "cliente"):
            raise ErrorNegocio(409, "Ya existe una cuenta con ese correo.")
        return {"mensaje": "Cuenta creada. Ya puedes iniciar sesión."}

    @trazador.start_as_current_span("servicio.entrar")
    def entrar(self, datos):
        """Valida Argon2 y firma un token que caduca en una hora."""
        usuario = self.usuarios.buscar(datos.correo)
        try:
            if usuario and hash_clave.verify(usuario["password_hash"], datos.clave):
                token = jwt.encode({
                    "sub": datos.correo,
                    "exp": datetime.now(timezone.utc) + timedelta(hours=1),
                }, CLAVE, algorithm="HS256")
                return {"token": token, "nombre": usuario["nombre"], "rol": usuario["rol"]}
        except VerificationError:
            # La respuesta no revela si el correo existe.
            pass
        raise ErrorNegocio(401, "Correo o contraseña incorrectos.")

    @trazador.start_as_current_span("servicio.verificar")
    def verificar(self, token):
        """Comprueba firma y vencimiento antes de consultar el rol en la base."""
        try:
            datos = jwt.decode(token, CLAVE, algorithms=["HS256"], options={"require": ["exp", "sub"]})
            usuario = self.usuarios.buscar(datos["sub"])
            if usuario:
                return usuario
        except jwt.InvalidTokenError:
            pass
        raise ErrorNegocio(401, "Inicia sesión para continuar.")

    @trazador.start_as_current_span("servicio.preparar_demo")
    def preparar_demo(self):
        """Crea solo las cuentas de práctica que faltan al iniciar el estudio local."""
        for nombre, rol in [("Ana", "cliente"), ("Luis", "cliente"), ("Admin", "admin")]:
            correo = nombre.lower() + "@luz35.test"
            if not self.usuarios.buscar(correo):
                self.usuarios.crear(nombre, correo, hash_clave.hash("DemoLuz35!"), rol)
