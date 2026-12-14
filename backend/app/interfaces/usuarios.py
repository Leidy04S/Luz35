"""Contrato mínimo para trabajar con las cuentas."""
from typing import Protocol


# [SOLID - I] Autenticación solo necesita buscar y crear usuarios.
class Usuarios(Protocol):
    """Define el comportamiento que debe cumplir cualquier almacenamiento."""

    def buscar(self, correo: str) -> dict | None:
        """Devuelve la cuenta completa o None cuando no existe."""
        ...

    def crear(self, nombre: str, correo: str, clave_hash: str, rol: str) -> bool:
        """Devuelve False si el correo existe y conserva la cuenta original."""
        ...
