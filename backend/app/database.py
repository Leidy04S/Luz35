"""Configuración compartida para consultar PostgreSQL."""
import psycopg
from psycopg.rows import dict_row


def conectar():
    """Cada operación usa una conexión propia y recibe filas con nombres."""
    return psycopg.connect(connect_timeout=3, row_factory=dict_row)
