# Añadimos una herramienta pequeña para comprobar el estado de Jaeger.
FROM busybox:1.37.0-musl AS utilidades
FROM jaegertracing/all-in-one:1.65.0
COPY --from=utilidades /bin/busybox /busybox
