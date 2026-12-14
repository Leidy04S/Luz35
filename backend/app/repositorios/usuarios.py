"""Consultas parametrizadas de cuentas."""
from app.observabilidad import trazador
from app.database import conectar


class UsuariosSQL:
    """Implementa el contrato Usuarios usando la restricción única de correo."""

    @trazador.start_as_current_span("repositorio.buscar")
    def buscar(self, correo):
        """Recupera la cuenta para verificar la identidad y su rol actual."""
        with conectar() as db:
            return db.execute("SELECT * FROM usuarios WHERE correo=%s", (correo,)).fetchone()

    @trazador.start_as_current_span("repositorio.crear")
    def crear(self, nombre, correo, clave_hash, rol):
        """El índice único resuelve también dos registros simultáneos."""
        with conectar() as db:
            return db.execute(
                """INSERT INTO usuarios(nombre,correo,password_hash,rol)
                   VALUES (%s,%s,%s,%s) ON CONFLICT (correo) DO NOTHING""",
                (nombre, correo, clave_hash, rol),
            ).rowcount == 1
