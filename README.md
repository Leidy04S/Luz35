# Luz 35 · Reservas de estudio fotográfico

<!-- EXPO-01 3.1 · Problema y funciones -->
<!-- El conflicto aparece cuando dos clientes eligen el mismo turno. La regla central es una sola reserva activa por horario. -->
En un estudio con una sola sala, dos personas podrían elegir la misma hora. Luz 35 permite consultar la agenda, reservar una sesión y recuperar el horario cuando la persona cancela. PostgreSQL protege la disponibilidad incluso si dos solicitudes llegan juntas.

## Requisitos funcionales

- Cualquier visitante puede consultar los horarios libres, registrarse e iniciar sesión.
- Cada persona autenticada puede reservar, ver sus reservas activas y cancelar las propias.
- El administrador crea horarios y edita los que siguen libres. Solo él puede ejecutar la demostración del rollback.

Los intervalos se muestran en hora de Ecuador continental. Se permiten sesiones consecutivas. El final de una puede coincidir con el inicio de la siguiente.

## Ejecución local

Instala Docker Desktop con contenedores Linux y Compose v2. Abre una terminal en la carpeta que contiene este archivo. La primera construcción necesita internet. El archivo `.env.example` muestra los valores de práctica. Copiarlo como `.env` es opcional.

```powershell
docker compose up --build
```

También puedes ejecutar en segundo plano y esperar a que los cinco servicios estén listos.

```powershell
docker compose up --build -d --wait
docker compose ps
```

Abre [Luz 35](http://localhost:3000) y elige un día. La primera inicialización crea tres turnos diarios durante los siguientes 30 días. Si necesitas más fechas, puedes crearlas como administrador o volver a ejecutar la carga de ejemplo con los valores predeterminados.

```powershell
docker compose exec db psql -U luz35 -d luz35 -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/02_datos.sql
```

| Cuenta local | Contraseña de práctica | Rol |
|---|---|---|
| ana@luz35.test | DemoLuz35! | Cliente |
| luis@luz35.test | DemoLuz35! | Cliente |
| admin@luz35.test | DemoLuz35! | Administrador |

La API genera una clave de firma aleatoria al arrancar si no defines `JWT_SECRET`. En ese caso, vuelve a iniciar sesión después del reinicio. Los JWT duran una hora. Usa estas cuentas únicamente en el entorno local. Los puertos se publican en la interfaz de bucle local y PostgreSQL permanece en la red de Docker.

## Arquitectura

```text
Navegador → Nginx (HTML, CSS y JavaScript) → /api/
                                             ↓
Swagger UI ─────────────────────────────→ FastAPI
                                             ↓
                                  Controladores y permisos
                                             ↓
                                   Servicios de negocio
                                             ↓
                                  Interfaces con Protocol
                                             ↓
                                  Repositorios con Psycopg
                                             ↓
                                  PostgreSQL 17 + volumen

FastAPI → registros JSON en Docker
        → /metrics ← Prometheus
        → OpenTelemetry → Jaeger
```

La API se encuentra en `backend/app`. Los controladores conectan cada servicio con un repositorio. El servicio abre la transacción y decide si la operación puede completarse. La vista SQL calcula los turnos libres mirando las reservas activas. Por eso no hace falta mantener una segunda columna de disponibilidad.

| Herramienta | Uso |
|---|---|
| [Swagger UI](http://localhost:8000/docs) | Probar las rutas. Copia el campo token de POST /login y pégalo en Authorize sin añadir Bearer. |
| [Salud](http://localhost:8000/salud) | Comprobar el acceso a la base. |
| [Métricas](http://localhost:8000/metrics) | Consultar contadores y duración. |
| [Prometheus](http://localhost:9090) | Ejecutar consultas sobre las mediciones. |
| [Jaeger](http://localhost:16686) | Seleccionar el servicio luz35 o buscar un trace_id. |

## Defensa automática en Windows

Desde la carpeta Luz35, con Docker Desktop y las imágenes preparadas, ejecuto en PowerShell

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Exponer.ps1
```

El cambio de política se aplica solo al proceso que ejecuta el script. También puedo iniciarlo con `node defensa/iniciar.cjs`. Se abre un Chrome independiente y se ejecutan operaciones reales. Con **P** pauso o continúo y con **→** avanzo sin saltarme las comprobaciones.

En otro equipo preparo primero Docker Compose 2.24.4 o superior, Chrome, Node.js 22 o 24 y npm. Desde la raíz del proyecto, con conexión a internet, ejecuto una vez y repito la construcción si cambia la aplicación.

```powershell
npm.cmd ci --prefix defensa --ignore-scripts
docker compose pull db prometheus
docker compose build
```

La defensa usa Playwright únicamente para manejar el navegador. La aplicación sigue funcionando sin Node.js. El ensayo monta los mismos archivos de Compose con ajustes de puertos, crea su propia base y retira sus recursos al terminar. Más detalles en la [guía de exposición](GUIA_EXPOSICION.md).

## Verificación

Ejecuta en orden con el sistema levantado. Las pruebas de contrato y API crean datos temporales. El script concurrente utiliza dos cuentas de práctica, cancela la reserva ganadora y conserva su registro cancelado. Deja al menos un horario futuro libre.

```powershell
docker compose exec backend python -m pytest -q -p no:cacheprovider
docker compose exec backend python /pruebas/prueba_concurrencia.py
docker compose exec db psql -U luz35 -d luz35 -v ON_ERROR_STOP=1 -f /pruebas/prueba_reservas.sql
```

Para detener el sistema usa `docker compose down`. Evita la opción `-v` si quieres conservar los datos. Si algún servicio falla, revisa `docker compose logs --tail 50`.

La [guía de exposición](GUIA_EXPOSICION.md) incluye el ensayo de 15 minutos, las pruebas de ACID, la explicación de SOLID y la tabla de requisitos. Para la entrega, publica el repositorio en GitHub y comparte su enlace en la plataforma de la Universidad.
