# Luz 35 · Guion de defensa

El recorrido dura 14 minutos y deja un minuto para preguntas o demoras. Durante la defensa sigo el orden de la sección 3. Los preparativos y la tabla de consulta quedan fuera del guion oral.

## Recorrido automático para proyectar en clase

Abro la carpeta Luz35 en VS Code y dejo Docker Desktop encendido. Con las imágenes y las dependencias ya preparadas según el README, ejecuto una sola vez en PowerShell

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Exponer.ps1
```

Comparto la ventana completa del Chrome que abre la demostración porque cambia de pestaña. Mantengo el foco en la página. La franja inferior indica el tiempo restante de cada explicación. Pulso **P** para pausar o reanudar y **flecha derecha** para terminar la espera actual. Los comandos que estén en ejecución terminan antes de pasar al siguiente bloque. Para ensayar en menos tiempo añado `-Rapido` al comando. Para detener la presentación uso Ctrl+C en su terminal y espero la limpieza.

| Cuando aparezca | Qué explico en voz alta |
|---|---|
| 3.1 · Presentación | «El estudio tiene una sola sala. Dos personas pueden elegir la misma hora, pero solo una puede confirmarla. El cliente reserva y el administrador organiza los horarios». |
| 3.2 · Docker | «Las imágenes ya están preparadas. Ahora se crean los cinco contenedores y se comprueba que la API pueda consultar PostgreSQL». |
| 3.3 · Eva y Swagger | «Eva se registra y el frontend inicia su sesión. Muestro el prefijo del hash, sin exponer el JWT. El 401 indica que falta una identidad válida. El 403 indica que la cuenta de cliente no tiene permisos de administración». |
| Reserva y administración | «Eva confirma un turno y lo consulta. En otra pestaña el administrador añade una sesión a las 17:00 y cambia su hora de salida». |
| Atomicidad | «El fallo ocurre después de insertar y antes de confirmar. La segunda conexión comprueba que la reserva temporal desapareció». |
| Consistencia y aislamiento | «El índice impide duplicados. En la carrera, el primer cliente obtiene 201 y el segundo 409. El script libera el horario al terminar». |
| Durabilidad y excepciones | «Después del reinicio coinciden los datos de Eva. Cancelo su reserva, muestro el rechazo de la segunda cancelación y vuelvo a reservar el mismo turno». |
| Logs, Prometheus y Jaeger | «El código 201 confirma la nueva reserva. Prometheus resume las solicitudes y los tiempos. El identificador del log permite localizar esta operación en Jaeger hasta el INSERT». |
| 3.4 · Código | «Estos fragmentos se leen de los archivos del proyecto». Explico la decisión que aparece en cada pantalla. Para Liskov señalo que la misma prueba pasa con memoria y PostgreSQL. |
| Pruebas y cierre | «Estas pruebas se acaban de ejecutar. El sistema mantiene una sola reserva activa por horario y permite investigar el recorrido de la solicitud». |

El guion manual de abajo sirve para responder preguntas o repetir una parte por separado. No ejecuto ambos recorridos durante los 15 minutos.

**Entorno de práctica.** Compose utiliza un nombre aleatorio que empieza por `luz35ensayo`, con puertos locales 13000, 18000, 19090 y 26686. Las cuentas y las reservas se crean en su propio volumen. Al terminar se elimina únicamente esa instancia. No hace falta apagar el proyecto habitual. Si se cierra la terminal a la fuerza, compruebo `docker compose ls` y reviso el nombre temporal que imprimió el script antes de iniciar otro ensayo.

**Búsqueda de código.** En VS Code abro Luz35 como carpeta raíz y dejo activada la opción de respetar los archivos de exclusión en la búsqueda. La guía sigue en el explorador. Puedo buscar dentro de ella con Ctrl+F.

## Atajos de la defensa en VS Code

Abro la carpeta `Luz35`, pulso **Ctrl + Shift + F** y escribo `EXPO-` seguido del número de dos cifras de la tabla, sin espacios. Cada búsqueda completa me lleva a una sola marca. Con **Ctrl + G** dentro del archivo también puedo saltar a una línea. Las marcas siguen funcionando aunque cambien los números de línea.

| Nº | Momento | Archivo | Qué explico |
|---|---|---|---|
| 01 | 3.1 · Problema y funciones | [README.md](README.md) | Una sala admite una sola sesión a la vez. |
| 02 | 3.2 · Docker | [docker-compose.yml](docker-compose.yml) | Presento los cinco servicios y el arranque con las imágenes locales. |
| 03 | 3.2 · Salud | [backend/app/main.py](backend/app/main.py) | La API comprueba que puede consultar PostgreSQL. |
| 04 | 3.3 · Interfaz | [frontend/app.js](frontend/app.js) | Al confirmar, JavaScript envía la acción elegida a la API. |
| 05 | 3.3 · Reserva | [backend/app/controladores/agenda.py](backend/app/controladores/agenda.py) | El controlador toma la identidad del token y delega la reserva. |
| 06 | 3.3 · Registro y JWT | [backend/app/servicios/identidad.py](backend/app/servicios/identidad.py) | Registro con Argon2. En entrar firmo el JWT y en verificar compruebo su validez. |
| 07 | 3.3 · Permisos | [backend/app/controladores/cuentas.py](backend/app/controladores/cuentas.py) | Sin identidad válida devuelvo 401. Sin el rol necesario devuelvo 403. |
| 08 | 3.3 · Atomicidad | [backend/app/servicios/agenda.py](backend/app/servicios/agenda.py) | Provoco el fallo tras insertar y compruebo el resultado en otra conexión. |
| 09 | 3.3 · Commit y rollback | [backend/app/repositorios/agenda.py](backend/app/repositorios/agenda.py) | Al salir del bloque, Psycopg confirma o revierte los cambios. |
| 10 | 3.3 · Consistencia | [database/01_esquema.sql](database/01_esquema.sql) | El índice impide dos reservas activas y permite reutilizar el horario. |
| 11 | 3.3 · Aislamiento | [backend/app/repositorios/agenda.py](backend/app/repositorios/agenda.py) | Bloqueo la fila y vuelvo a consultar la disponibilidad después de esperar. |
| 12 | 3.3 · Concurrencia | [scripts/prueba_concurrencia.py](scripts/prueba_concurrencia.py) | Dos clientes compiten por un turno. Espero un 201 y un 409. |
| 13 | 3.3 · Durabilidad | [docker-compose.yml](docker-compose.yml) | El volumen mantiene los datos al recrear el contenedor. |
| 14 | 3.3 · Excepciones | [backend/app/excepciones.py](backend/app/excepciones.py) | Convierto las excepciones en respuestas uniformes sin exponer detalles internos. |
| 15 | 3.3 · Logs | [backend/app/observabilidad.py](backend/app/observabilidad.py) | Uso el trace_id del registro para abrir la misma solicitud en Jaeger. |
| 16 | 3.3 · Métricas | [backend/app/observabilidad.py](backend/app/observabilidad.py) | Cuento solicitudes y errores y registro la duración para Prometheus. |
| 17 | 3.3 · Trazas | [backend/app/observabilidad.py](backend/app/observabilidad.py) | OpenTelemetry envía las trazas a Jaeger e instrumenta las consultas SQL. |
| 18 | 3.4 · Arquitectura | [backend/app/main.py](backend/app/main.py) | Aquí conecto los controladores, el manejo de errores y la observabilidad. |
| 19 | 3.4 · SOLID S | [backend/app/servicios/agenda.py](backend/app/servicios/agenda.py) | El servicio coordina las reservas y delega las consultas SQL. |
| 20 | 3.4 · SOLID O | [backend/app/servicios/agenda.py](backend/app/servicios/agenda.py) | Puedo añadir reglas sin reescribir el proceso de reserva. |
| 21 | 3.4 · SOLID L | [backend/tests/test_cuentas.py](backend/tests/test_cuentas.py) | La misma prueba comprueba el comportamiento de los dos repositorios. |
| 22 | 3.4 · SOLID I | [backend/app/interfaces/agenda.py](backend/app/interfaces/agenda.py) | Cada servicio recibe solo las operaciones que utiliza. |
| 23 | 3.4 · SOLID D | [backend/app/servicios/identidad.py](backend/app/servicios/identidad.py) | Identidad recibe el contrato Usuarios y puedo cambiar su implementación. |

En 3.4 vuelvo a las marcas 06–17 si necesito enseñar la implementación. Para seguir una reserva uso 04 → 05 → 08 → 11 → 09. Para justificar mis decisiones explico qué problema evita cada una.

## Antes de entrar al aula

Con internet y Docker Desktop abierto, preparo todas las imágenes desde la raíz del proyecto. Si cambio el código, repito la construcción.

```powershell
docker compose pull db prometheus
docker compose build
docker compose up -d --no-build --pull never --wait
docker compose ps
docker compose exec backend python -m pytest -q -p no:cacheprovider
docker compose exec backend python /pruebas/prueba_concurrencia.py
```

Espero cinco servicios saludables, seis pruebas aprobadas y los estados 201 y 409. Abro la agenda y verifico que haya por lo menos dos horarios futuros libres. Si hace falta, creo horarios con la cuenta de administración. Preparo dos ventanas, una normal para Ana y otra privada para el administrador. Dejo abiertas las pestañas del editor indicadas en la tabla final y dos terminales PowerShell. Termino la preparación con `docker compose down`. Las imágenes y el volumen se conservan. No uso `-v`.

## 3.1. Presentación del sistema · 0:00 a 1:00

«En Luz 35 hay una sola sala. Si dos personas la reservan a la misma hora, una llegará y encontrará el estudio ocupado. Mi objetivo es que ambas puedan consultar la agenda, pero solo una pueda confirmar el mismo horario».

Muestro los requisitos del README. Explico que se puede crear una cuenta, iniciar sesión, consultar horarios, reservar, ver las reservas propias y cancelar. El administrador crea y edita horarios y tiene una demostración de rollback.

## 3.2. Levantamiento en vivo · 1:00 a 2:00

Abro `docker-compose.yml`. Señalo los cinco servicios, el volumen datos y la condición que hace esperar al backend hasta que PostgreSQL responda. Ya construí las imágenes para que funcione incluso sin internet.

```powershell
docker compose up -d --no-build --pull never --wait
docker compose ps
Invoke-RestMethod http://localhost:8000/salud
```

Busco cinco estados healthy y la respuesta ok. Si un servicio falla, consulto `docker compose logs --tail 30` antes de afirmar que está listo.

## 3.3. Demostración funcional · 2:00 a 9:00

### Funciones y autenticación · 2:00 a 4:00

1. Abro [la agenda](http://localhost:3000). En Iniciar sesión enseño Crear cuenta y regreso con Ya tengo cuenta. Entro como ana@luz35.test con la contraseña de práctica DemoLuz35!.
2. Elijo un día, pulso Reservar y Confirmar reserva. En Mis reservas enseño la fecha y la hora. Dejo activa la reserva para demostrar la persistencia.
3. En PowerShell ejecuto estas líneas. El token se guarda en memoria y no necesito proyectarlo.

```powershell
$api = "http://localhost:8000"
$datos = @{correo="ana@luz35.test"; clave="DemoLuz35!"} | ConvertTo-Json
$login = Invoke-RestMethod "$api/login" -Method Post -Body $datos -ContentType application/json
$login.nombre
$auth = @{Authorization="Bearer $($login.token)"}
Invoke-RestMethod "$api/reservas" -Headers $auth
curl.exe -i "$api/reservas"
curl.exe -i "$api/reservas" -H "Authorization: Bearer invalido"
```

Espero ver Ana, sus reservas y dos respuestas 401. Explico que Argon2 comprueba la contraseña y que la firma del JWT permite detectar cambios. El servidor consulta el rol de la cuenta. El botón oculto por sí solo no protege el acceso.

### ACID y excepciones · 4:00 a 7:30

**Atomicidad.** En la ventana privada entro como admin@luz35.test con DemoLuz35!. Creo un intervalo futuro libre y lo edito cambiando la hora final. En Demostración elijo un horario y confirmo Simular fallo. Leo libre → ocupado → libre. La reserva se insertó y fue visible dentro de la transacción. La excepción salió del bloque antes del commit. Otra conexión comprobó que desapareció el identificador temporal.

**Consistencia.** Ejecuto la prueba SQL. Intenta insertar dos reservas activas para el mismo turno y comprueba el nombre del índice que rechazó la segunda. Después cancela, vuelve a reservar y deshace los datos temporales.

```powershell
docker compose exec db psql -U luz35 -d luz35 -v ON_ERROR_STOP=1 -f /pruebas/prueba_reservas.sql
```

**Aislamiento.** Ejecuto dos solicitudes HTTP coordinadas por una barrera. Cada horario tiene una única plaza.

```powershell
docker compose exec backend python /pruebas/prueba_concurrencia.py
```

El ganador puede cambiar. Espero un 201 y un 409. El segundo espera el bloqueo y consulta de nuevo la disponibilidad. La prueba cancela la reserva ganadora.

**Durabilidad.** Reinicio solo PostgreSQL para mantener las sesiones del backend y los datos de Jaeger. Espero a que la base acepte conexiones.

```powershell
docker compose restart db
docker compose up -d --no-build --pull never --wait db
Invoke-RestMethod "$api/reservas" -Headers $auth
```

Compruebo que la reserva de Ana sigue ahí. En Mis reservas la cancelo y muestro que el horario se puede reservar otra vez.

**Excepciones.** Uso el siguiente comando para intentar la demostración con la identidad de Ana. El resultado esperado es 403 y un mensaje en español. En el 401 anterior faltaba una identidad válida. Aquí la identidad es válida y el permiso es insuficiente.

```powershell
curl.exe -i -X POST "$api/demostracion/1" -H "Authorization: $($auth.Authorization)"
```

### Observabilidad · 7:30 a 9:00

Busco la última reserva exitosa. Copio el valor de trace_id del registro JSON.

```powershell
docker compose logs --no-log-prefix backend 2>&1 | Select-String 'POST /reservas.*trace_id.*"estado": 201' | Select-Object -Last 1
```

En [Prometheus](http://localhost:9090) espero un intervalo de recolección de 10 segundos y ejecuto cada expresión en la vista de tabla.

- `sum by (estado) (luz_solicitudes_total)` cuenta las respuestas por código.
- `sum(luz_errores_total)` cuenta los errores, incluidos los 401 y 409 provocados.
- `sum(luz_duracion_segundos_sum) / sum(luz_duracion_segundos_count)` calcula la duración media en segundos.

En [Jaeger](http://localhost:16686) pego el trace_id en la búsqueda por identificador. También puedo abrir `http://localhost:16686/trace/IDENTIFICADOR` sustituyendo la última parte. Expando controlador.reservar, servicio.reservar, repositorio.bloquear y repositorio.insertar. Enseño los SELECT y el INSERT. La traza explica una petición concreta y las métricas resumen muchas.

## 3.4. Explicación del código · 9:00 a 14:00

**9:00 a 10:00.** Muestro el diagrama del README. En `backend/app/controladores/agenda.py`, reservar toma el usuario del token. Sigo el llamado hasta ServicioReservas, el contrato Reservas, AgendaSQL y PostgreSQL. Elegí FastAPI por su validación y Swagger. El SQL explícito me permite explicar el bloqueo sin esconderlo detrás de un ORM.

**10:00 a 12:00.** Abro las marcas 19 a 23 en orden.

| Principio | Archivo y lugar | Cómo lo explico |
|---|---|---|
| S | backend/app/servicios/agenda.py · ServicioReservas | Coordino las reservas. Si cambio el SQL, trabajo en AgendaSQL. |
| O | backend/app/servicios/agenda.py · REGLAS y reservar | Las validaciones se reciben en orden. Puedo añadir una función de validación y conservar el mismo proceso de reserva. |
| L | backend/tests/test_cuentas.py · test_contrato | Uso el mismo servicio con dos repositorios. Los dos devuelven None al buscar una cuenta ausente, conservan la primera cuenta ante un duplicado y permiten el mismo login. Si el doble sobrescribiera la cuenta, la prueba fallaría aunque los métodos tuvieran los mismos nombres. |
| I | backend/app/interfaces/usuarios.py y agenda.py · Usuarios, Horarios, Reservas | Cada servicio pide solo las operaciones que necesita. Para autenticarme no necesito saber cancelar una reserva. |
| D | backend/app/servicios/identidad.py · Identidad.__init__ | Recibo un contrato. El controlador elige UsuariosSQL y la prueba puede elegir UsuariosMemoria. |

Para mostrar L en vivo ejecuto esta prueba. Las dos líneas con PASSED corresponden al mismo escenario con implementaciones distintas.

```powershell
docker compose exec backend python -m pytest -v -p no:cacheprovider tests/test_cuentas.py -k contrato
```

**12:00 a 14:00.** Señalo la transacción en reservar y __exit__, el índice parcial y FOR UPDATE. Muestro verificar, configurar_errores y observar. Cierro explicando cómo el trace_id permite investigar una reserva sin registrar contraseñas.

## Preguntas probables · 14:00 a 15:00

**¿Por qué no guardaste una columna ocupado?** Porque una reserva activa ya significa que el turno está ocupado. La vista calcula la disponibilidad con ese dato. Evito tener que sincronizar dos valores.

**¿Qué pasa si falla después de insertar?** Mientras no se confirme la transacción, la excepción provoca rollback. Puede quedar un salto en la numeración porque las secuencias de PostgreSQL no retroceden. La fila sí desaparece.

**¿Por qué usaste READ COMMITTED?** Bloqueo la fila del horario antes de decidir. Cuando termina la espera, una segunda consulta ve las reservas ya confirmadas. El índice único también protege las escrituras directas.

**¿Por qué la cancelación no se repite?** El UPDATE exige que la reserva pertenezca al usuario y siga activa. Si ninguna fila cumple ambas condiciones, el servicio responde 409.

**¿Qué diferencia hay entre D y L?** D explica cómo recibo el repositorio sin depender de una clase concreta. L comprueba que al sustituirlo el servicio sigue obteniendo el comportamiento prometido.

**¿Qué conserva Docker?** PostgreSQL confirma las operaciones y usa su registro de escritura para recuperarse. El volumen conserva los archivos cuando recreo el contenedor. El volumen no sustituye una copia de seguridad.

## Tabla de cumplimiento del examen

Las rutas de Python de esta tabla parten de `backend/app/`, salvo donde se indica otra carpeta.

| Requisito | Archivo y función | Demostración |
|---|---|---|
| 1 y 3.1 · Problema y funciones | README.md y frontend/app.js · cargar | Mostrar agenda, cuenta, reservas y administración. |
| 2.1 · SOLID | servicios/agenda.py, servicios/identidad.py, interfaces/ y backend/tests/test_cuentas.py | Usar las cinco marcas y la prueba de contrato de la sección 3.4. |
| 2.2 · Atomicidad | servicios/agenda.py · reservar y repositorios/agenda.py · __exit__ | Provocar el fallo como administrador y comprobar la lectura posterior. |
| 2.2 · Consistencia | database/01_esquema.sql · una_activa_por_horario y repositorios/agenda.py · cancelar | Ejecutar scripts/prueba_reservas.sql y probar la segunda cancelación con pytest. |
| 2.2 · Aislamiento | repositorios/agenda.py · bloquear | Ejecutar scripts/prueba_concurrencia.py y mostrar 201 y 409. |
| 2.2 · Durabilidad | docker-compose.yml · datos | Reiniciar PostgreSQL y consultar Mis reservas. |
| 2.3 · Excepciones | excepciones.py · responder_error y configurar_errores | Mostrar 401, 403, 409 y la prueba test_errores. |
| 2.4 · Registros | observabilidad.py · observar | Identificar nivel, operación y trace_id en Docker. |
| 2.4 · Métricas | observabilidad.py · metricas y prometheus/prometheus.yml | Consultar solicitudes, tiempo y errores. |
| 2.4 · Trazas | observabilidad.py · configurar_trazas y decoradores de cada capa | Seguir la reserva en Jaeger hasta el INSERT. |
| 2.5 · Autenticación | servicios/identidad.py · entrar y verificar, controladores/cuentas.py · actual | Login, consulta autenticada y dos rechazos 401. |
| 3.6 · Contenedores y 3.2 · Arranque | docker-compose.yml y Dockerfiles de backend, frontend y jaeger | Levantar las imágenes preparadas y mostrar los cinco estados. |
| 3.3 y 3.4 · Defensa | GUIA_EXPOSICION.md | Recorrer las pruebas y explicar las decisiones dentro del tiempo. |
| 4 · Entregable | README.md, .env.example y .gitignore | Publicar en GitHub y entregar el enlace en la plataforma. |
| 5 · Preparación individual | scripts/ y backend/tests/ | Ensayar antes con las cuentas y los horarios previstos. |
