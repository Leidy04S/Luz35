"""Conecta los registros, las métricas y las trazas de una petición."""
import json
import logging
from time import perf_counter

from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.psycopg import PsycopgInstrumentor
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from prometheus_client import Counter, Histogram, generate_latest, CONTENT_TYPE_LATEST
from fastapi import Response

from app.excepciones import responder_error

trazador = trace.get_tracer("luz35")
registro = logging.getLogger("luz35")
registro.setLevel(logging.INFO)
registro.addHandler(logging.StreamHandler())
# EXPO-16 3.3 · Métricas
# Los contadores acumulan solicitudes y errores. El histograma agrupa los tiempos en segundos.
# Prometheus lee estos valores en /metrics cada diez segundos.
solicitudes = Counter("luz_solicitudes", "Solicitudes HTTP", ["operacion", "estado"])
errores = Counter("luz_errores", "Respuestas fallidas", ["operacion"])
tiempos = Histogram("luz_duracion_segundos", "Tiempo de respuesta", ["operacion"])


# EXPO-17 3.3 · Trazas
# Cada tramo de la traza representa una operación, como reservar o insertar.
# OpenTelemetry incluye las consultas de Psycopg y envía los tramos a Jaeger en lotes.
def configurar_trazas():
    """Exporta en lotes para que las solicitudes no esperen a Jaeger."""
    proveedor = TracerProvider(resource=Resource.create({"service.name": "luz35"}))
    exportador = OTLPSpanExporter(endpoint="http://jaeger:4318/v1/traces", timeout=2)
    proveedor.add_span_processor(BatchSpanProcessor(exportador, schedule_delay_millis=800))
    trace.set_tracer_provider(proveedor)
    # Los parámetros de las consultas quedan fuera de las trazas.
    PsycopgInstrumentor().instrument()


def metricas():
    """Publica las mediciones en el formato que entiende Prometheus."""
    return Response(generate_latest(), headers={"Content-Type": CONTENT_TYPE_LATEST})


async def observar(request, call_next):
    """Usa el mismo identificador en la respuesta, el registro JSON y Jaeger."""
    if request.url.path in ("/salud", "/metrics"):
        return await call_next(request)
    inicio = perf_counter()
    with trazador.start_as_current_span("HTTP", kind=trace.SpanKind.SERVER) as tramo:
        identificador = format(tramo.get_span_context().trace_id, "032x")
        try:
            respuesta = await call_next(request)
        except Exception as error:
            tramo.set_attribute("error.type", type(error).__name__)
            respuesta = await responder_error(request, error)

        # Usar la plantilla agrupa todos los identificadores en una sola métrica.
        ruta = getattr(request.scope.get("route"), "path", "desconocida")
        operacion = request.method + " " + ruta
        estado = respuesta.status_code
        duracion = perf_counter() - inicio
        tramo.update_name(operacion)
        tramo.set_attribute("http.response.status_code", estado)
        solicitudes.labels(operacion, str(estado)).inc()
        tiempos.labels(operacion).observe(duracion)
        if estado >= 400:
            errores.labels(operacion).inc()
            tramo.set_status(trace.StatusCode.ERROR)
        nivel = logging.ERROR if estado >= 500 else logging.WARNING if estado >= 400 else logging.INFO
        # EXPO-15 3.3 · Logs
        # Cada línea JSON describe una solicitud. El estado indica el resultado y ms indica cuánto tardó.
        # Al buscar este mismo trace_id en Jaeger vemos las operaciones que consumieron ese tiempo.
        registro.log(nivel, json.dumps(dict(nivel=logging.getLevelName(nivel), operacion=operacion,
                     trace_id=identificador, estado=estado, ms=round(duracion*1000, 2))))
        respuesta.headers["X-Trace-Id"] = identificador
        return respuesta
