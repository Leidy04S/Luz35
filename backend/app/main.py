"""Ensambla los componentes de la API Luz 35."""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.staticfiles import StaticFiles
from app.controladores import cuentas, agenda
from app.database import conectar
from app.excepciones import configurar_errores
from app.observabilidad import configurar_trazas, observar, metricas


@asynccontextmanager
async def inicio(app):
    """Prepara las cuentas locales antes de recibir solicitudes."""
    configurar_trazas()
    cuentas.identidad.preparar_demo()
    yield


# EXPO-18 3.4 · Arquitectura
# Este archivo conecta las rutas con FastAPI y registra el manejo de errores y la observabilidad.
# Para seguir una reserva, abro controladores/agenda.py y desde allí paso al servicio y al repositorio.
app = FastAPI(title="Luz 35", description="Reservas del estudio fotográfico",
              lifespan=inicio, docs_url=None, redoc_url=None)
app.mount("/swagger", StaticFiles(directory="/srv/swagger"), name="swagger")
configurar_errores(app)
app.middleware("http")(observar)
app.get("/metrics", include_in_schema=False)(metricas)
app.include_router(cuentas.router)
app.include_router(agenda.router)


@app.get("/docs", include_in_schema=False)
def documentacion():
    """Carga Swagger desde la imagen local incluso si el aula no tiene internet."""
    return get_swagger_ui_html(
        openapi_url=app.openapi_url, title="Luz 35 · API",
        swagger_js_url="/swagger/swagger-ui-bundle.js",
        swagger_css_url="/swagger/swagger-ui.css",
        swagger_favicon_url="/swagger/favicon-32x32.png",
        swagger_ui_parameters={"validatorUrl": None},
    )


@app.get("/salud", tags=["Sistema"])
# EXPO-03 3.2 · Salud
# La consulta puede devolver cero filas si la agenda está llena. Eso sigue siendo válido.
# Lo que comprobamos aquí es que la API pueda leer la vista de PostgreSQL.
def verificar_salud():
    """Comprueba que la API puede consultar la vista de disponibilidad."""
    with conectar() as db:
        db.execute("SELECT 1 FROM horarios_disponibles LIMIT 1")
    return {"estado": "ok"}
