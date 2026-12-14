# Tomamos los recursos de Swagger UI 5 para leer OpenAPI 3.1 sin internet.
FROM swaggerapi/swagger-ui:v5.20.0 AS swagger

# Instalamos primero las dependencias para reutilizarlas al cambiar el código.
FROM python:3.12-slim
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app
COPY tests ./tests
COPY --from=swagger /usr/share/nginx/html /srv/swagger
# El servidor puede ejecutarse sin permisos de administrador.
USER 10001
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
