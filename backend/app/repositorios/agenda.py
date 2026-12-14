"""SQL de la agenda. El servicio decide cuándo termina la transacción."""
from app.observabilidad import trazador
from app.database import conectar


class AgendaSQL:
    """Agrupa las consultas de un único estudio dentro de una conexión."""

    def __enter__(self):
        """Abre una conexión exclusiva para esta operación."""
        self.db = conectar()
        return self

    # EXPO-09 3.3 · Commit y rollback
    # Python llama a __exit__ al terminar el bloque with y le pasa la excepción, si la hubo.
    # Delegamos esa decisión en la conexión de Psycopg. Por eso aquí se resuelve la transacción.
    def __exit__(self, tipo, error, traza):
        """[ACID - Atomicidad] Psycopg confirma al salir o revierte si salió una excepción."""
        return self.db.__exit__(tipo, error, traza)

    @trazador.start_as_current_span("repositorio.disponibles")
    def disponibles(self):
        """La vista calcula qué horarios siguen libres."""
        return self.db.execute("SELECT * FROM horarios_disponibles ORDER BY inicio").fetchall()

    @trazador.start_as_current_span("repositorio.bloquear")
    def bloquear(self, horario_id):
        # EXPO-11 3.3 · Aislamiento
        # Si Ana ya bloqueó el horario, Luis espera en FOR UPDATE. Cuando obtiene el bloqueo,
        # la segunda consulta le permite ver si Ana confirmó la reserva mientras él esperaba.
        """[ACID - Aislamiento] Serializa los intentos sobre el mismo horario."""
        fila = self.db.execute(
            "SELECT id, inicio FROM horarios WHERE id=%s FOR UPDATE", (horario_id,)
        ).fetchone()
        if fila:
            # En READ COMMITTED esta segunda consulta ve lo confirmado durante la espera.
            fila["libre"] = self.db.execute(
                "SELECT 1 FROM horarios_disponibles WHERE id=%s", (horario_id,)
            ).fetchone() is not None
        return fila

    @trazador.start_as_current_span("repositorio.guardar")
    def guardar(self, datos, horario_id):
        """Guarda el intervalo. PostgreSQL rechaza los solapamientos."""
        if horario_id is None:
            return self.db.execute(
                "INSERT INTO horarios(inicio,fin) VALUES (%s,%s) RETURNING *",
                (datos.inicio, datos.fin),
            ).fetchone()
        return self.db.execute(
            "UPDATE horarios SET inicio=%s,fin=%s WHERE id=%s RETURNING *",
            (datos.inicio, datos.fin, horario_id),
        ).fetchone()

    @trazador.start_as_current_span("repositorio.insertar")
    def insertar(self, horario_id, usuario_id):
        """Una reserva activa retira el horario de la vista en la misma operación."""
        return self.db.execute(
            "INSERT INTO reservas(horario_id,usuario_id) VALUES (%s,%s) RETURNING id",
            (horario_id, usuario_id),
        ).fetchone()["id"]

    @trazador.start_as_current_span("repositorio.cancelar")
    def cancelar(self, reserva_id, usuario_id):
        """[ACID - Consistencia] La condición evita cancelar dos veces o por otra persona."""
        return self.db.execute(
            """UPDATE reservas SET cancelada_en=clock_timestamp()
               WHERE id=%s AND usuario_id=%s AND cancelada_en IS NULL""",
            (reserva_id, usuario_id),
        ).rowcount == 1

    @trazador.start_as_current_span("repositorio.listar")
    def listar(self, usuario_id):
        """Mostrar solo reservas activas evita confundirlas con horarios reutilizados."""
        return self.db.execute(
            """SELECT r.id,h.inicio,h.fin FROM reservas r JOIN horarios h ON h.id=r.horario_id
               WHERE r.usuario_id=%s AND r.cancelada_en IS NULL ORDER BY h.inicio""",
            (usuario_id,),
        ).fetchall()

    @trazador.start_as_current_span("repositorio.existe")
    def existe(self, reserva_id):
        """Verifica la persistencia por el identificador generado en PostgreSQL."""
        return self.db.execute("SELECT 1 FROM reservas WHERE id=%s", (reserva_id,)).fetchone() is not None
