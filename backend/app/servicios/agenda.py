"""Reglas del estudio y límites de las transacciones."""
from app.observabilidad import trazador
from datetime import datetime, timezone
from typing import Callable, ContextManager

from app.excepciones import ErrorNegocio
from app.interfaces.agenda import Horarios, Reservas


@trazador.start_as_current_span("servicio.comprobar_existencia")
def comprobar_existencia(fila):
    """Un identificador desconocido no representa un horario ocupado."""
    if not fila:
        raise ErrorNegocio(404, "No encontramos ese horario.")


@trazador.start_as_current_span("servicio.comprobar_disponibilidad")
def comprobar_disponibilidad(fila):
    """Un turno reservado o vencido ya no se puede elegir."""
    if not fila["libre"]:
        raise ErrorNegocio(409, "Ese horario ya no está disponible. Elige otro.")


# EXPO-20 [SOLID - O] Podemos añadir reglas al conjunto sin modificar el proceso de reserva.
# El servicio recorre las reglas en orden. Primero verifica que el horario exista y después
# comprueba si está libre. Puedo pasar otra validación en la colección sin cambiar reservar.
REGLAS = (comprobar_existencia, comprobar_disponibilidad)


class Calendario:
    """Administra intervalos sin tocar las reservas existentes."""

    def __init__(self, abrir: Callable[[], ContextManager[Horarios]]):
        """Recibe la fábrica que abre el repositorio por operación."""
        self.abrir = abrir

    @trazador.start_as_current_span("servicio.disponibles")
    def disponibles(self):
        """Consulta los turnos que se pueden ofrecer."""
        with self.abrir() as repo:
            return repo.disponibles()

    @trazador.start_as_current_span("servicio.guardar")
    def guardar(self, datos, horario_id=None):
        """Evita alterar sesiones ya reservadas y fechas inválidas."""
        if datos.inicio <= datetime.now(timezone.utc) or datos.fin <= datos.inicio:
            raise ErrorNegocio(422, "Elige un inicio futuro y una hora final posterior.")
        with self.abrir() as repo:
            if horario_id is not None:
                fila = repo.bloquear(horario_id)
                for regla in REGLAS:
                    regla(fila)
            return repo.guardar(datos, horario_id)


class FalloControlado(Exception):
    """Transporta el identificador temporal fuera de la transacción para comprobar el rollback."""


# EXPO-19 [SOLID - S] Este servicio solo coordina el ciclo de una reserva. El SQL vive en AgendaSQL.
# Si cambia la regla para aceptar un turno, reviso el servicio. Si cambia la consulta
# que guarda la reserva, reviso el método insertar de AgendaSQL.
class ServicioReservas:
    """Aplica las mismas reglas en la operación real y en la demostración."""

    def __init__(self, abrir: Callable[[], ContextManager[Reservas]], reglas=REGLAS):
        """Recibe la fábrica y las validaciones que se ejecutarán en orden."""
        self.abrir = abrir
        self.reglas = reglas

    @trazador.start_as_current_span("servicio.reservar")
    def reservar(self, horario_id, usuario_id, simular=False):
        # EXPO-08 3.3 · Atomicidad
        # Al insertar la reserva, el horario deja de aparecer en la vista de disponibles.
        # La demostración provoca el fallo antes de confirmar. Capturamos la excepción fuera del
        # bloque with para que la conexión revierta la inserción antes de comprobar el resultado.
        """[ACID - Atomicidad] Valida, ocupa y comprueba el horario antes del commit."""
        try:
            with self.abrir() as repo:
                fila = repo.bloquear(horario_id)
                for regla in self.reglas:
                    regla(fila)
                reserva_id = repo.insertar(horario_id, usuario_id)
                if simular:
                    durante = repo.bloquear(horario_id)["libre"]
                    raise FalloControlado(reserva_id, durante)
                return {"id": reserva_id, "mensaje": "Tu reserva está confirmada."}
        except FalloControlado as fallo:
            # Solo aquí, tras salir del bloque, la transacción ya se revirtió.
            reserva_id, durante = fallo.args
            with self.abrir() as repo:
                despues = repo.bloquear(horario_id)
                return {"antes": fila["libre"], "durante": durante,
                        "despues": despues["libre"], "revertida": not repo.existe(reserva_id)}

    @trazador.start_as_current_span("servicio.cancelar")
    def cancelar(self, reserva_id, usuario_id):
        """No revela si la reserva que falta pertenece a otra persona."""
        with self.abrir() as repo:
            if not repo.cancelar(reserva_id, usuario_id):
                raise ErrorNegocio(409, "No tienes esa reserva activa.")
        return {"mensaje": "Cancelaste tu reserva."}

    @trazador.start_as_current_span("servicio.mias")
    def mias(self, usuario_id):
        """Restringe la consulta a la identidad del token."""
        with self.abrir() as repo:
            return repo.listar(usuario_id)
