"""Probamos la sustitución y el registro con datos desechables."""
from uuid import uuid4
import pytest
from fastapi.testclient import TestClient

from app.database import conectar
from app.main import app
from app.repositorios.usuarios import UsuariosSQL
from app.servicios.identidad import Identidad
from app.controladores.cuentas import Credenciales


class UsuariosMemoria:
    """Doble de prueba que conserva las reglas públicas de UsuariosSQL."""

    def __init__(self):
        """Cada prueba empieza sin cuentas."""
        self.filas = {}

    def buscar(self, correo):
        """Igual que una consulta SQL, devuelve una copia o None."""
        fila = self.filas.get(correo)
        return fila.copy() if fila else None

    def crear(self, nombre, correo, clave_hash, rol):
        """Rechaza duplicados sin sobrescribir el registro anterior."""
        if correo in self.filas:
            return False
        self.filas[correo] = dict(id=len(self.filas)+1, nombre=nombre, correo=correo,
                                  password_hash=clave_hash, rol=rol)
        return True


@pytest.fixture
def correo():
    """Aísla cada prueba y borra solo su cuenta al terminar."""
    valor = uuid4().hex + "@example.invalid"
    yield valor
    with conectar() as db:
        db.execute("DELETE FROM usuarios WHERE correo=%s", (valor,))


# EXPO-21 [SOLID - L] La misma prueba y el mismo servicio funcionan con ambas implementaciones.
# pytest ejecuta el mismo escenario con PostgreSQL y con memoria. Ambos deben conservar la
# primera cuenta ante un duplicado. Si uno la reemplaza, falla la misma prueba de contrato.
@pytest.mark.parametrize("tipo", [UsuariosSQL, UsuariosMemoria])
def test_contrato(tipo, correo):
    """Ambos repositorios deben preservar la primera cuenta y permitir su login."""
    from app.servicios.identidad import hash_clave
    repo = tipo()
    assert repo.buscar(correo) is None
    clave = hash_clave.hash("prueba35")
    assert repo.crear("Eva", correo, clave, "cliente")
    assert not repo.crear("Otra", correo, "otra", "admin")
    cuenta = repo.buscar(correo)
    assert cuenta["nombre"] == "Eva" and cuenta["rol"] == "cliente"
    assert cuenta["id"] > 0 and cuenta["correo"] == correo
    servicio = Identidad(repo)
    token = servicio.entrar(Credenciales(correo=correo, clave="prueba35"))["token"]
    assert servicio.verificar(token) == cuenta


def test_registro(correo):
    """Verifica hash, duplicados, credenciales incorrectas y emisión de JWT."""
    api = TestClient(app)
    datos = dict(correo=correo, clave="prueba35")
    assert api.post("/registro", json=dict(datos, nombre="Eva")).status_code == 201
    assert UsuariosSQL().buscar(correo)["password_hash"].startswith("$argon2id$")
    assert api.post("/registro", json=dict(datos, nombre="Eva")).status_code == 409
    assert api.post("/login", json=dict(datos, clave="incorrecta")).status_code == 401
    assert api.post("/login", json=datos).json()["token"]
