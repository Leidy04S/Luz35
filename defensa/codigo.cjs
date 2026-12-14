// Cada recorte conserva el archivo y los números de línea reales de VS Code.
const fs = require("node:fs");
const { ficha } = require("./pantalla.cjs");

// Busca por texto para que los números se actualicen cuando cambien los comentarios.
function fragmento(archivo, id, ...rangos) {
  const lineas = fs.readFileSync(archivo,"utf8").split(/\r?\n/);
  const filas = [];
  for (const [inicio,cantidad] of rangos) {
    const desde = lineas.findIndex((l,i) => i >= (filas.at(-1)?.numero || 0) && l.trimStart().startsWith(inicio.trimStart()));
    if (desde < 0) throw Error("Revisa "+inicio+" en "+archivo);
    for (let i=desde; i<desde+cantidad; i++) filas.push({numero:i+1, texto:lineas[i]});
  }
  return {archivo, etiqueta:"EXPO-"+String(id).padStart(2,"0"), filas};
}

// Una tarjeta por archivo. Los saltos en la numeración indican fragmentos omitidos.
async function explicar(docker) {
  const etapa = "3.4   /   CÓDIGO FUENTE";
  const app = "backend/app/";
  const servicio = app+"servicios/agenda.py";
  const repo = app+"repositorios/agenda.py";
  const identidad = app+"servicios/identidad.py";
  const cuentas = app+"controladores/cuentas.py";
  const contratos = app+"interfaces/agenda.py";
  const obs = app+"observabilidad.py";
  const f = fragmento;
  const pasos = [
    ["Una API organizada en capas","backend/app/   →   controladores/   →   servicios/   →   interfaces/   →   repositorios/   →   PostgreSQL",
      f(app+"controladores/agenda.py",5,['@router.post("/reservas/',5])],
    ["S · Responsabilidad única","El servicio aplica las reglas de reserva. El repositorio se ocupa de la conexión y de las consultas SQL.",
      f(servicio,19,["class ServicioReservas",2],["def reservar(",1]),
      f(repo,9,["class AgendaSQL",2],["def insertar(",1])],
    ["O · Abierto y cerrado","Puedo añadir una validación a la colección de reglas sin reescribir el proceso de reserva.",
      f(servicio,20,["REGLAS =",1],["def __init__(self, abrir: Callable[[], ContextManager[Reservas]]",4],["for regla in self.reglas",3])],
    ["L · Sustitución de Liskov","La misma prueba exige que ambos repositorios rechacen un correo duplicado y mantengan la cuenta original.",
      f("backend/tests/test_cuentas.py",21,["@pytest.mark.parametrize",2],["repo = tipo()",6])],
    ["I · Segregación de interfaces","Calendario solo necesita las operaciones de Horarios. Las cancelaciones pertenecen al contrato Reservas.",
      f(contratos,22,["class Horarios",1],["def disponibles(",1],["def guardar(",1],["class Reservas",1],["def insertar(",1],["def cancelar(",1])],
    ["D · Inversión de dependencias","Identidad recibe el contrato Usuarios. En el controlador elijo la implementación de PostgreSQL.",
      f(identidad,23,["class Identidad",1],["def __init__(",3]),
      f(cuentas,7,["identidad = Identidad",1])],
    ["La transacción de reserva","La excepción sale del bloque with antes de atraparla. Solo después del rollback consulto el resultado.",
      f(servicio,8,["def reservar(",1],["with self.abrir() as repo:",1],["reserva_id = repo.insertar",6])],
    ["Confirmar o revertir","Psycopg confirma al salir normalmente del bloque. Si recibe una excepción, revierte los cambios.",
      f(repo,9,["def __enter__",4],["def __exit__",3])],
    ["Una reserva activa por turno","El índice único solo incluye las reservas cuya fecha de cancelación sigue vacía.",
      f("database/01_esquema.sql",10,["CREATE UNIQUE INDEX",2])],
    ["Bloqueo de la fila","La segunda petición espera el bloqueo. Con READ COMMITTED, la siguiente consulta ve lo que confirmó la primera.",
      f(repo,11,["fila = self.db.execute",8])],
    ["Datos persistentes","El volumen conserva los archivos de PostgreSQL incluso al recrear el contenedor.",
      f("docker-compose.yml",13,["- datos:/var",1],["datos:",1])],
    ["Excepciones y respuestas HTTP","Cada excepción se traduce a un código y un mensaje seguro. Un 401 pide autenticación Bearer.",
      f(app+"excepciones.py",14,["async def responder_error",4],["cabeceras =",2])],
    ["Registros y tiempos","El registro JSON y la cabecera de respuesta comparten el identificador de la traza.",
      f(obs,15,["registro.log(",4])],
    ["Métricas de la API","Los contadores acumulan solicitudes y errores. El histograma registra la duración de cada petición.",
      f(obs,16,["solicitudes = Counter",3],["def metricas()",3])],
    ["Trazas de SQL","OpenTelemetry instrumenta Psycopg y envía los tramos a Jaeger en lotes.",
      f(obs,17,["def configurar_trazas",5],["PsycopgInstrumentor()",1])],
    ["Autenticación con Argon2 y JWT","Al registrar una cuenta guardo el hash. Al iniciar sesión, Argon2 verifica la contraseña antes de firmar el token.",
      f(identidad,6,["def registrar(",5],["if usuario and hash_clave.verify",1])],
    ["Acceso protegido","Primero se valida la identidad. Después se comprueba si el rol permite realizar la acción.",
      f(cuentas,7,["def actual(",3],["def administrador(",5])],
    ["Del token al usuario","El JWT firmado contiene el correo y la expiración. La API recupera el rol actual desde PostgreSQL.",
      f(identidad,6,["token = jwt.encode",4],["datos = jwt.decode",4])]
  ];
  for (const [i,[titulo,resumen,...archivos]] of pasos.entries()) {
    await ficha(etapa,titulo,resumen,archivos,i===0 ? 18 : i===pasos.length-1 ? 14 : 13);
    if (titulo.startsWith("L ·")) {
      const salida = await docker.ejecutar(["exec","-T","backend","python","-m","pytest","-v","-p","no:cacheprovider","tests/test_cuentas.py","-k","contrato"]);
      const casos = salida.split("\n").filter(l=>l.includes("PASSED"));
      if (casos.length !== 2) throw Error("No se confirmaron los dos contratos.");
      await ficha(etapa,"El mismo contrato, dos repositorios",
        "Ambos conservan la primera cuenta ante un correo duplicado y permiten autenticar al usuario.",casos.join("\n"),13);
    }
  }
}
module.exports = { explicar, fragmento };
