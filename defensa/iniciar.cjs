// Orquesta el examen en el orden de la sección 3 y detiene el recorrido ante un fallo.
const path = require("node:path");
const fs = require("node:fs");
const { abrir, ficha, cerrar } = require("./pantalla.cjs");
const docker = require("./docker.cjs");
const { explicar, fragmento } = require("./codigo.cjs");
const { recorrido, pedir } = require("./recorrido.cjs");
const { observar } = require("./observacion.cjs");
process.chdir(path.join(__dirname,".."));

// La primera parte presenta la necesidad y muestra la configuración real antes del arranque.
async function exponer() {
  const inicio = Date.now();
  const contexto = await abrir();
  const requisitos = fs.readFileSync("README.md","utf8").split("## Requisitos funcionales")[1].split("Los intervalos")[0].trim();
  await ficha("3.1   /   PRESENTACIÓN","Una sala, una reserva por horario",
    "Luz 35 permite organizar las sesiones de un estudio fotográfico. Cuando dos clientes eligen la misma hora, solo uno puede confirmarla.",
    requisitos,35);
  await ficha("3.2   /   DOCKER COMPOSE","Cinco servicios en una red privada",
    "Usamos las imágenes locales del proyecto. El ensayo tiene su propio volumen y sus propios puertos para conservar intacta la agenda habitual.",
    [fragmento("docker-compose.yml",2,["services:",1],["  db:",2],["  backend:",5],
      ["  frontend:",1],["  prometheus:",1],["  jaeger:",1])],18);
  await ficha("3.2   /   DOCKER COMPOSE","Levantamiento en vivo",
    "Compose espera a que los cinco servicios respondan a sus comprobaciones de salud.",
    "docker compose up -d --no-build --pull never --wait",4);
  const estado = await docker.iniciar();
  const salud = (await pedir("/salud",200)).datos;
  if (salud.estado !== "ok") throw Error("La API no pudo verificar PostgreSQL.");
  await ficha("3.2   /   DOCKER COMPOSE","Servicios disponibles",
    "El endpoint de salud consulta la vista de horarios en PostgreSQL.",estado+"\n\nGET /salud   "+JSON.stringify(salud),12);
  const id = await recorrido(contexto);
  await observar(contexto,id);
  await explicar(docker);
  const pruebas = await docker.ejecutar(["exec","-T","backend","python","-m","pytest","-q","-p","no:cacheprovider"]);
  console.log(pruebas);
  await ficha("LUZ 35   /   CIERRE","Pruebas de la aplicación",
    "La reserva fue exclusiva, sobrevivió al reinicio y pudo cancelarse. El mismo identificador permitió seguir la nueva reserva en Docker y Jaeger.",
    pruebas+"\n\nFin del recorrido. Se retirarán únicamente los contenedores y datos del ensayo.",22);
  console.log("Recorrido verificado en "+Math.round((Date.now()-inicio)/1000)+" segundos.");
}

// Tanto el final normal como Ctrl+C retiran solo la instancia temporal.
async function limpiar() {
  try { await cerrar(); } finally { await docker.terminar(); }
}

process.once("SIGINT",async ()=>{
  try { await limpiar(); } finally { process.exit(130); }
});
exponer().finally(limpiar).catch(error=>{
  console.error("Se detuvo la demostración. "+error.stack);
  process.exitCode = 1;
});
