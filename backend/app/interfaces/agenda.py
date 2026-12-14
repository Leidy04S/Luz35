"""Contratos separados según las necesidades de cada servicio."""
from typing import Protocol


# EXPO-22 [SOLID - I] Editar horarios no requiere conocer cómo se cancela una reserva.
# Calendario recibe el contrato Horarios y ServicioReservas recibe Reservas.
# Aunque AgendaSQL cumple ambos contratos, cada servicio solo necesita los métodos del suyo.
class Horarios(Protocol):
    """Operaciones del calendario del estudio."""

    def disponibles(self):
        """Lista los intervalos libres y futuros."""
        ...

    def guardar(self, datos, horario_id):
        """Crea un intervalo o cambia uno libre."""
        ...

    def bloquear(self, horario_id):
        """Evita editar el horario mientras otra persona reserva."""
        ...


class Reservas(Protocol):
    """Operaciones de una sesión de trabajo sobre las reservas."""

    def bloquear(self, horario_id):
        """Protege el horario y devuelve su estado."""
        ...

    def insertar(self, horario_id, usuario_id):
        """Devuelve el identificador de la reserva creada."""
        ...

    def cancelar(self, reserva_id, usuario_id):
        """Solo cancela una reserva propia y activa."""
        ...

    def listar(self, usuario_id):
        """Consulta las reservas de una sola persona."""
        ...

    def existe(self, reserva_id):
        """Comprueba si la reserva de prueba quedó guardada."""
        ...
