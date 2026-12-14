"""Pruebas HTTP con PostgreSQL real y un intervalo aislado."""
from datetime import datetime, timezone, timedelta
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from app.database import conectar
from app.main import app


def sesion(nombre):
    """Inicia sesión igual que la interfaz web."""
    api = TestClient(app)
    token = api.post("/login", json={"correo": nombre+"@luz35.test", "clave": "DemoLuz35!"}).json()["token"]
    api.headers["Authorization"] = "Bearer " + token
    return api


@pytest.fixture
def horario():
    """Crea un horario de prueba y limpia únicamente sus registros."""
    admin = sesion("admin")
    fecha = datetime.now(timezone.utc) + timedelta(days=5000, seconds=uuid4().int % 86400)
    datos = {"inicio": fecha.isoformat(), "fin": (fecha + timedelta(minutes=30)).isoformat()}
    respuesta = admin.post("/horarios", json=datos)
    assert respuesta.status_code == 201
    turno = respuesta.json()["id"]
    try:
        yield admin, turno, datos
    finally:
        with conectar() as db:
            db.execute("DELETE FROM reservas WHERE horario_id=%s", (turno,))
            db.execute("DELETE FROM horarios WHERE id=%s", (turno,))


def test_permisos():
    """Verifica los dos rechazos JWT, el acceso válido y el límite del rol."""
    api = TestClient(app)
    assert api.get("/reservas").status_code == 401
    assert api.get("/reservas", headers={"Authorization": "Bearer falso"}).status_code == 401
    ana = sesion("ana")
    assert ana.get("/reservas").status_code == 200
    assert ana.post("/demostracion/1").status_code == 403


def test_reservar(horario):
    """Comprueba edición, rollback, exclusividad, propiedad y reutilización."""
    admin, turno, datos = horario
    assert admin.put(f"/horarios/{turno}", json=datos).status_code == 200
    assert admin.post(f"/demostracion/{turno}").json() == {
        "antes": True, "durante": False, "despues": True, "revertida": True}
    ana = sesion("ana")
    ruta = f"/reservas/{turno}"
    reserva = ana.post(ruta).json()["id"]
    assert any(r["id"] == reserva for r in ana.get("/reservas").json())
    assert admin.put(f"/horarios/{turno}", json=datos).status_code == 409
    assert admin.post(ruta).status_code == 409
    cancelar = f"/reservas/{reserva}"
    assert admin.delete(cancelar).status_code == 409
    assert ana.delete(cancelar).status_code == 200
    assert ana.delete(cancelar).status_code == 409
    assert admin.post(ruta).status_code == 201


def test_errores(horario):
    """Un conflicto SQL y un dato inválido deben dar mensajes seguros."""
    admin, turno, datos = horario
    conflicto = admin.post("/horarios", json=datos)
    assert conflicto.status_code == 409
    assert set(conflicto.json()) == {"mensaje"} and "INSERT" not in conflicto.text
    invalido = admin.post("/registro", json={"clave": "secreto"})
    assert invalido.status_code == 422 and "secreto" not in invalido.text
    assert admin.get("/ruta-inexistente").status_code == 404
