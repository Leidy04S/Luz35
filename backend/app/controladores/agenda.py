"""Rutas de agenda y permisos de cada acción."""
from app.observabilidad import trazador
from fastapi import APIRouter, Depends
from pydantic import BaseModel, AwareDatetime, PositiveInt

from app.controladores.cuentas import actual, administrador
from app.repositorios.agenda import AgendaSQL
from app.servicios.agenda import Calendario, ServicioReservas

router = APIRouter(tags=["Agenda"])
reservas = ServicioReservas(AgendaSQL)
calendario = Calendario(AgendaSQL)


class Intervalo(BaseModel):
    """Exige zona horaria para interpretar correctamente cada sesión."""
    inicio: AwareDatetime
    fin: AwareDatetime


@router.get("/horarios")
@trazador.start_as_current_span("controlador.horarios")
def horarios():
    """Consultar la disponibilidad es público."""
    return calendario.disponibles()


@router.post("/horarios", status_code=201, dependencies=[Depends(administrador)])
@trazador.start_as_current_span("controlador.crear")
def crear(datos: Intervalo):
    """Publica un nuevo horario."""
    return calendario.guardar(datos)


@router.put("/horarios/{horario_id}", dependencies=[Depends(administrador)])
@trazador.start_as_current_span("controlador.editar")
def editar(horario_id: PositiveInt, datos: Intervalo):
    """Cambia un intervalo libre."""
    return calendario.guardar(datos, horario_id)


@router.get("/reservas")
@trazador.start_as_current_span("controlador.mias")
def mias(usuario=Depends(actual)):
    """Devuelve solo mis reservas activas."""
    return reservas.mias(usuario["id"])


# EXPO-05 3.3 · Reserva
# El navegador elige el horario. Depends(actual) identifica a la persona mediante su token.
# El servicio comprueba la disponibilidad antes de que el controlador responda con 201.
@router.post("/reservas/{horario_id}", status_code=201)
@trazador.start_as_current_span("controlador.reservar")
def reservar(horario_id: PositiveInt, usuario=Depends(actual)):
    """Reserva el horario para quien inició sesión."""
    return reservas.reservar(horario_id, usuario["id"])


@router.delete("/reservas/{reserva_id}")
@trazador.start_as_current_span("controlador.cancelar")
def cancelar(reserva_id: PositiveInt, usuario=Depends(actual)):
    """Cancela una reserva propia."""
    return reservas.cancelar(reserva_id, usuario["id"])


@router.post("/demostracion/{horario_id}")
@trazador.start_as_current_span("controlador.demostrar")
def demostrar(horario_id: PositiveInt, usuario=Depends(administrador)):
    """Ejecuta la reserva y provoca una excepción antes del commit."""
    return reservas.reservar(horario_id, usuario["id"], simular=True)
