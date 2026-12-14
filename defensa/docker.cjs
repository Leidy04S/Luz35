// Ejecuta Compose en un proyecto exclusivo para esta presentación.
const { spawn } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const { avance } = require("./pantalla.cjs");
const proyecto = "luz35ensayo" + randomUUID().replaceAll("-", "").slice(0,12);
const opciones = ["compose","-p",proyecto,"-f","docker-compose.yml","-f","defensa/compose.yml"];
let activo = false;

// Esperamos el código de salida. Docker también escribe progreso normal en stderr.
function ejecutar(args, vivo = false) {
  return new Promise((resolve, reject) => {
    const hijo = spawn("docker", [...opciones, ...args], {windowsHide:true});
    let texto = "";
    for (const canal of [hijo.stdout, hijo.stderr]) {
      canal.setEncoding("utf8");
      canal.on("data", parte => {
        texto += parte;
        if (vivo) {
          const ultimas = texto.replaceAll(proyecto, "ensayo").trim().split("\n").slice(-8);
          avance("docker compose " + args.join(" ") + "\n\n" + ultimas.join("\n")).catch(() => {});
        }
      });
    }
    hijo.on("error", reject);
    hijo.on("close", codigo => {
      if (codigo === 0) resolve(texto.trim());
      else reject(Error("Falló docker compose " + args[0] + "\n" + texto.slice(-850)));
    });
  });
}

// Los cinco servicios usan imágenes ya preparadas y una red independiente.
async function iniciar() {
  console.log("Proyecto temporal " + proyecto);
  activo = true;
  await ejecutar(["up","-d","--no-build","--pull","never","--wait","--wait-timeout","100"], true);
  const estado = await ejecutar(["ps","--format","{{.Service}}  {{.Health}}"]);
  if ((estado.match(/\bhealthy\b/g) || []).length !== 5) throw Error(estado);
  return estado;
}

// Reinicia solo la base de la defensa y espera a que pueda aceptar conexiones.
async function reiniciar() {
  await ejecutar(["restart","db"], true);
  await ejecutar(["up","-d","--no-build","--pull","never","--wait","--wait-timeout","60","db"], true);
}

// Consulta con las credenciales internas del contenedor sin imprimir contraseñas.
function sql(consulta) {
  return ejecutar(["exec","-T","db","sh","-c",
    'exec psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 "$@"',
    "psql", ...consulta]);
}

// El volumen que se retira solo pertenece al nombre aleatorio creado en esta ejecución.
async function terminar() {
  if (!activo) return;
  activo = false;
  console.log("Retirando exclusivamente el ensayo " + proyecto);
  await ejecutar(["down","-v","--timeout","5"]);
}

module.exports = { ejecutar, iniciar, reiniciar, sql, terminar };
