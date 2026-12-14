// Recorre las pantallas reales del estudio y comprueba cada respuesta de la API.
const assert = require("node:assert/strict");
const { ficha, mostrar } = require("./pantalla.cjs");
const docker = require("./docker.cjs");
const api = "http://127.0.0.1:18000";
const web = "http://127.0.0.1:13000";
const etapa = "3.3   /   DEMOSTRACIÓN FUNCIONAL";

// Usamos el estado HTTP real. El token queda en memoria y nunca se proyecta.
async function pedir(ruta, esperado, token, metodo = "GET") {
  const headers = token ? {Authorization:"Bearer "+token} : {};
  const r = await fetch(api+ruta,{method:metodo,headers,signal:AbortSignal.timeout(12000)});
  assert.equal(r.status, esperado, metodo+" "+ruta+" devolvió "+r.status);
  const datos = await r.json();
  const linea = metodo+" "+ruta+"   →   "+r.status+"   "+(datos.mensaje || "Acceso autorizado");
  console.log(linea);
  return {datos,linea};
}

// Acepta el diálogo y espera la respuesta exacta en vez de suponer que la interfaz ya terminó.
async function enviar(pagina, metodo, ruta, estado) {
  const espera = pagina.waitForResponse(r => r.request().method() === metodo &&
    new URL(r.url()).pathname === "/api/"+ruta);
  await pagina.click("#aceptar");
  const r = await espera;
  assert.equal(r.status(),estado,metodo+" "+ruta);
  await pagina.locator("#ventana").waitFor({state:"hidden"});
  return {datos:await r.json(), traza:r.headers()["x-trace-id"]};
}

// Una cuenta nueva para el cliente y la cuenta de administración de la base temporal.
async function ingresar(pagina, registro) {
  await pagina.goto(web);
  await pagina.waitForSelector(".turno");
  if (registro) await mostrar(pagina,"Agenda pública · horarios del estudio",12);
  await pagina.click("#sesion");
  if (registro) {
    await pagina.click("#alternar");
    await pagina.fill("[name=nombre]","Eva");
  }
  await pagina.fill("[name=correo]",registro ? "eva@luz35.test" : "admin@luz35.test");
  await pagina.fill("[name=clave]","DemoLuz35!");
  await mostrar(pagina, registro ? "Registro de Eva · cuenta de cliente" : "Ingreso como administrador",9);
  const alta = registro && pagina.waitForResponse(r=>r.url().endsWith("/api/registro"));
  const login = await enviar(pagina,"POST","login",200);
  if (alta) assert.equal((await alta).status(),201);
  assert.equal(login.datos.rol, registro ? "cliente" : "admin");
  await pagina.waitForSelector(registro ? "#mias" : "#crear");
  return login.datos.token;
}

// El horario creado queda fuera de los tres intervalos iniciales de ese día.
async function gestionar(admin, fecha) {
  await ingresar(admin,false);
  await admin.click("#crear");
  await admin.fill("[name=inicio]",fecha+"T17:00");
  await admin.fill("[name=fin]",fecha+"T18:00");
  await mostrar(admin,"Creación de un horario libre",8);
  const {datos:t} = await enviar(admin,"POST","horarios",201);
  const fila = admin.locator(".turno").filter({hasText:"17:00"});
  await fila.getByText("Editar").click();
  await admin.fill("[name=fin]",fecha+"T18:30");
  await mostrar(admin,"Edición del horario · ampliamos la sesión",8);
  const {datos:editado} = await enviar(admin,"PUT","horarios/"+t.id,200);
  assert.ok(editado.fin.includes("18:30"));
  await fila.filter({hasText:"18:30"}).waitFor();
  await mostrar(admin,"Horario guardado · 17:00 a 18:30",6);
}

// Reservar desde el navegador permite vincular el clic con el trace_id de la respuesta.
async function reservar(cliente, id) {
  await cliente.locator(".turno .accion").first().click();
  await mostrar(cliente,"Confirmación de la reserva",7);
  const r = await enviar(cliente,"POST","reservas/"+id,201);
  assert.match(r.traza,/^[a-f0-9]{32}$/);
  await cliente.click("#mias");
  await cliente.waitForSelector(".turno");
  await mostrar(cliente,"Mis reservas · sesión confirmada",10);
  return r;
}

// La respuesta debe acreditar las tres lecturas y la ausencia del registro temporal.
async function atomicidad(admin) {
  await admin.click("#demo");
  await admin.getByRole("button",{name:"Simular fallo"}).first().click();
  await mostrar(admin,"Atomicidad · se interrumpirá la transacción antes del commit",8);
  const espera = admin.waitForResponse(r=>r.url().includes("/api/demostracion/"));
  await admin.click("#aceptar");
  const r = await espera;
  assert.equal(r.status(),200);
  assert.deepEqual(await r.json(),{antes:true,durante:false,despues:true,revertida:true});
  await admin.locator("output").filter({hasText:"Rollback comprobado"}).waitFor();
  await admin.locator("output").evaluate(e=>e.scrollIntoView({block:"center"}));
  await mostrar(admin,"Rollback comprobado · el turno vuelve a estar libre",14);
}

// Todos los datos de esta prueba pertenecen al volumen temporal del ensayo.
async function recorrido(contexto) {
  const cliente = await contexto.newPage();
  const lista = (await pedir("/horarios",200)).datos;
  const primero = lista[0];
  const token = await ingresar(cliente,true);
  const hash = await docker.sql(["-Atc","SELECT left(password_hash,10) FROM usuarios WHERE correo='eva@luz35.test'"]);
  assert.ok(hash.startsWith("$argon2id"));
  const swagger = await contexto.newPage();
  await swagger.goto(api+"/docs");
  await swagger.waitForSelector(".opblock");
  await mostrar(swagger,"Swagger UI · rutas públicas y protegidas",10);
  const acceso = [
    "POST /registro   →   201     Hash en PostgreSQL   "+hash+"…",
    "POST /login      →   200     JWT recibido y oculto",
    (await pedir("/reservas",200,token)).linea,
    "Sin token     · "+(await pedir("/reservas",401)).linea,
    "Token falso   · "+(await pedir("/reservas",401,"invalido")).linea,
    (await pedir("/demostracion/"+primero.id,403,token,"POST")).linea
  ];
  await ficha(etapa,"Autenticación y permisos",
    "El token identifica a Eva. Puede ver sus reservas, pero la demostración está reservada al administrador.",acceso.join("\n"),22);

  const reserva = await reservar(cliente,primero.id);
  const admin = await contexto.newPage();
  await gestionar(admin,primero.inicio.slice(0,10));
  await atomicidad(admin);
  const prueba = await docker.sql(["-v","ON_ERROR_STOP=1","-f","/pruebas/prueba_reservas.sql"]);
  assert.ok(prueba.includes("ROLLBACK"));
  await ficha(etapa,"Consistencia · regla de PostgreSQL",
    "El índice único parcial rechaza otra reserva activa. Cuando la anterior se cancela, el turno se puede reutilizar.",
    prueba.replaceAll(/psql:.*?NOTICE:\s*/g,""),17);
  const carrera = await docker.ejecutar(["exec","-T","backend","python","/pruebas/prueba_concurrencia.py"]);
  assert.ok(carrera.includes("201") && carrera.includes("409"));
  await ficha(etapa,"Aislamiento · dos personas y una plaza",
    "Dos hilos salen de una barrera e intentan reservar el mismo horario. El ganador puede cambiar. La prueba cancela su reserva.",carrera,17);

  const antes = (await pedir("/reservas",200,token)).datos;
  assert.equal(antes[0].id,reserva.datos.id);
  await ficha(etapa,"Durabilidad · reinicio de PostgreSQL",
    "Voy a reiniciar solo la base de esta demostración. Después consultaré la misma reserva desde la API.",
    "Antes del reinicio   →   Reserva "+antes[0].id+"   ·   "+antes[0].inicio,10);
  await docker.reiniciar();
  const despues = (await pedir("/reservas",200,token)).datos;
  assert.deepEqual(despues,antes);
  await ficha(etapa,"La reserva sobrevivió al reinicio",
    "El identificador, las fechas y el número de reservas coinciden en las dos consultas.",
    "Antes     "+JSON.stringify(antes[0])+"\nDespués   "+JSON.stringify(despues[0]),12);
  await cliente.bringToFront();
  await cliente.click("#mias");
  await cliente.locator(".turno .accion").first().click();
  await mostrar(cliente,"Cancelación de una reserva propia",8);
  const ruta = "reservas/"+reserva.datos.id;
  await enviar(cliente,"DELETE",ruta,200);
  await cliente.getByText("Aún no tienes reservas activas.").waitFor();
  await mostrar(cliente,"La reserva cancelada ya no está activa",6);
  const duplicado = await pedir("/"+ruta,409,token,"DELETE");
  assert.equal(typeof duplicado.datos.mensaje,"string");
  await ficha(etapa,"Excepción de negocio · segunda cancelación",
    "El UPDATE exige una reserva propia que siga activa. El manejador global devuelve una explicación segura.",duplicado.linea,13);
  await cliente.click("#agenda");
  await cliente.waitForSelector(".turno");
  const segunda = await reservar(cliente,primero.id);
  await ficha(etapa,"El mismo turno vuelve a reservarse",
    "Usaremos el identificador de seguimiento de esta última operación para consultar los logs y Jaeger.",
    "Horario "+primero.id+"   ·   Reserva anterior "+reserva.datos.id+"   ·   Nueva reserva "+segunda.datos.id+"\ntrace_id   "+segunda.traza,10);
  return segunda.traza;
}

module.exports = { recorrido, pedir };
