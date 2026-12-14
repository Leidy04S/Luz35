// Estado de esta pestaña. El servidor siempre vuelve a comprobar los permisos.
const $ = id => document.getElementById(id);
let cuenta = JSON.parse(sessionStorage.getItem("cuenta"));
let vista = "agenda", turnos = [], fechas = [], dia = "", pagina = 0;
let temporizador, solicitud = 0;

// Muestra una confirmación temporal sin cambiar el foco del teclado.
function avisar(texto) {
  clearTimeout(temporizador);
  $("aviso").textContent = texto;
  temporizador = setTimeout(() => $("aviso").textContent = "", 4500);
}

// Comparte el envío del JWT y traduce errores de conexión a lenguaje sencillo.
async function api(ruta, metodo = "GET", datos) {
  const headers = {"Content-Type": "application/json"};
  if (cuenta) headers.Authorization = "Bearer " + cuenta.token;
  let respuesta;
  try {
    respuesta = await fetch("/api/" + ruta, {method: metodo, headers, body: JSON.stringify(datos)});
  } catch {
    throw Error("No hay conexión. Vuelve a intentarlo.");
  }
  const resultado = await respuesta.json().catch(() => ({}));
  if (respuesta.status === 401 && cuenta) {
    guardarSesion(null);
    cargar("agenda");
  }
  if (!respuesta.ok) throw Error(resultado.mensaje || "No pudimos conectar con el estudio.");
  return resultado;
}

// El nombre se inserta como texto para que nunca se interprete como HTML.
function guardarSesion(valor) {
  cuenta = valor;
  sessionStorage.setItem("cuenta", JSON.stringify(valor));
  $("sesion").textContent = cuenta ? cuenta.nombre.slice(0, 14) + " · Salir" : "Iniciar sesión ↗";
  $("mias").hidden = !cuenta;
  $("demo").hidden = cuenta?.rol !== "admin";
}

// Los horarios llegan con la zona horaria del estudio, incluso si el cliente viaja.
function fechaLarga(fecha, opciones = {weekday:"long", day:"numeric", month:"long", year:"numeric"}) {
  return new Date(fecha + "T12:00:00Z").toLocaleDateString("es-EC", {...opciones, timeZone:"UTC"});
}

// Incluye la segunda fecha si el intervalo termina al día siguiente.
function horas(t) {
  const fin = t.fin.slice(0,10) === t.inicio.slice(0,10) ? "" : fechaLarga(t.fin.slice(0,10)) + " ";
  return t.inicio.slice(11,16) + " – " + fin + t.fin.slice(11,16);
}

// Crea botones con texto seguro y acciones pequeñas.
function boton(texto, accion, clase = "") {
  const b = document.createElement("button");
  b.textContent = texto;
  b.onclick = accion;
  b.className = clase;
  return b;
}

// Actualiza la sección y descarta respuestas que lleguen después de cambiar de pestaña.
async function cargar(seccion = vista) {
  const numero = ++solicitud;
  vista = seccion;
  for (const id of ["agenda","mias","demo"]) $(id).setAttribute("aria-pressed", id === vista);
  $("portada").hidden = vista !== "agenda";
  $("crear").hidden = vista !== "agenda" || cuenta?.rol !== "admin";
  $("titulo").textContent = {agenda:"Horarios disponibles", mias:"Mis reservas", demo:"Demostración"}[vista];
  $("ayuda").textContent = vista === "demo" ?
    "Elige un horario libre. Provocaremos un fallo antes de confirmar la reserva para comprobar el rollback." :
    "Hora de Ecuador continental (UTC−5)";
  $("resultado").textContent = "";
  $("calendario").hidden = true;
  $("lista").textContent = "Consultando horarios…";
  try {
    const respuesta = await api(vista === "mias" ? "reservas" : "horarios");
    if (solicitud !== numero) return;
    turnos = respuesta;
    fechas = [...new Set(turnos.map(t => t.inicio.slice(0,10)))];
    if (!fechas.includes(dia)) dia = fechas[0];
    pagina = Math.max(0, Math.floor(fechas.indexOf(dia)/7));
    dibujar();
  } catch (error) {
    if (numero === solicitud) $("lista").replaceChildren(error.message, boton("Reintentar", () => cargar()));
  }
}

// Una página muestra hasta siete fechas con disponibilidad.
function dibujar() {
  $("calendario").hidden = vista === "mias" || !turnos.length;
  $("dias").replaceChildren();
  $("lista").textContent = turnos.length ? "" :
    vista === "mias" ? "Aún no tienes reservas activas." : "Por ahora no hay horarios disponibles.";
  if (!turnos.length) return;
  $("mes").textContent = fechaLarga(dia, {month:"long",year:"numeric"});
  $("anterior").disabled = pagina === 0;
  $("siguiente").disabled = (pagina+1)*7 >= fechas.length;
  for (const fecha of fechas.slice(pagina*7, pagina*7+7)) {
    const b = boton(fechaLarga(fecha,{weekday:"short"}), () => { dia = fecha; dibujar(); },
                    fecha === dia ? "elegido" : "");
    const numero = document.createElement("b");
    numero.textContent = fecha.slice(8,10);
    b.append(numero, fechaLarga(fecha,{month:"short"}));
    b.setAttribute("aria-label", fechaLarga(fecha));
    b.setAttribute("aria-pressed", fecha === dia);
    $("dias").append(b);
  }
  for (const t of turnos) {
    if (vista !== "mias" && !t.inicio.startsWith(dia)) continue;
    const fila = document.createElement("div");
    fila.className = "turno";
    const texto = document.createElement("strong");
    texto.textContent = (vista === "mias" ? fechaLarga(t.inicio.slice(0,10)) + " · " : "") + horas(t);
    const acciones = document.createElement("div");
    acciones.className = "acciones";
    if (vista === "agenda" && cuenta?.rol === "admin") acciones.append(boton("Editar", () => editar(t)));
    const etiqueta = {agenda:"Reservar",mias:"Cancelar",demo:"Simular fallo"}[vista];
    acciones.append(boton(etiqueta, () => confirmar(t), "accion"));
    fila.append(texto, acciones);
    $("lista").append(fila);
  }
}

// Solo recibe definiciones locales. Los valores variables se asignan con propiedades del DOM.
function dialogo(titulo, detalle, accion, campos, ejecutar) {
  $("pregunta").textContent = titulo;
  $("detalle").textContent = detalle;
  $("aceptar").textContent = accion;
  $("error").textContent = "";
  $("alternar").hidden = true;
  $("campos").replaceChildren();
  for (const [nombre, texto, tipo, valor] of campos) {
    const label = document.createElement("label");
    label.textContent = texto;
    const input = document.createElement("input");
    Object.assign(input, {name:nombre, type:tipo, required:true, value:valor || ""});
    if (tipo === "password") { input.minLength = 8; input.maxLength = 128; }
    if (nombre === "nombre") { input.maxLength = 60; input.pattern = ".*\\S.*"; }
    label.append(input);
    $("campos").append(label);
  }
  // Impide enviar el formulario dos veces mientras llega la respuesta.
  $("formulario").onsubmit = async evento => {
    evento.preventDefault();
    $("aceptar").disabled = $("cerrar").disabled = $("alternar").disabled = true;
    $("aceptar").textContent = "Procesando…";
    try {
      await ejecutar(Object.fromEntries(new FormData($("formulario"))));
    } catch (error) {
      $("error").textContent = error.message;
    } finally {
      $("aceptar").disabled = $("cerrar").disabled = $("alternar").disabled = false;
      $("aceptar").textContent = accion;
    }
  };
  if (!$("ventana").open) $("ventana").showModal();
  ($("campos").querySelector("input") || $("aceptar")).focus();
}

// Si el cliente eligió un turno antes del login, recupera su selección.
function acceso(registro = false, turno = null) {
  const campos = [["correo","Correo electrónico","email"], ["clave","Contraseña (mínimo 8 caracteres)","password"]];
  if (registro) campos.unshift(["nombre","Nombre","text"]);
  dialogo(registro ? "Crear cuenta" : "Iniciar sesión", turno ? "Tu horario seguirá seleccionado." : "",
    registro ? "Registrarme" : "Entrar", campos, async datos => {
      if (registro) {
        await api("registro","POST",datos);
        delete datos.nombre;
      }
      guardarSesion(await api("login","POST",datos));
      $("ventana").close();
      await cargar("agenda");
      if (turno && turnos.some(t => t.id === turno.id)) confirmar(turno);
      else avisar(turno ? "El horario ya no está libre." : "Sesión iniciada.");
    });
  $("alternar").hidden = false;
  $("alternar").textContent = registro ? "Ya tengo cuenta" : "Crear cuenta";
  $("alternar").onclick = () => acceso(!registro, turno);
}

// Confirma con fecha y hora. El resultado del fallo proviene de dos lecturas reales.
// EXPO-04 3.3 · Interfaz
// El botón abre la confirmación. Solo al aceptar se llama a api() para enviar la solicitud.
// Para reservar enviamos el id del horario. Para cancelar usamos el id de la reserva.
function confirmar(t) {
  if (!cuenta) return acceso(false,t);
  const [titulo, accion, ruta, metodo] = {
    agenda:["¿Reservar el estudio?","Confirmar reserva","reservas","POST"],
    mias:["¿Cancelar la reserva?","Sí, cancelar","reservas","DELETE"],
    demo:["¿Provocar el fallo?","Simular fallo","demostracion","POST"]
  }[vista];
  dialogo(titulo, fechaLarga(t.inicio.slice(0,10)) + " · " + horas(t), accion, [], async () => {
    const r = await api(ruta + "/" + t.id, metodo);
    $("ventana").close();
    await cargar();
    if (ruta === "demostracion") {
      const estado = libre => libre ? "libre" : "ocupado";
      $("resultado").textContent = horas(t) + " · Antes " + estado(r.antes) + " → durante " +
        estado(r.durante) + " → después " + estado(r.despues) +
        (r.revertida ? ". Rollback comprobado. La reserva temporal desapareció." : ". No se pudo comprobar el rollback.");
    } else avisar(r.mensaje);
  });
}

// Ecuador continental mantiene UTC−5 todo el año.
function editar(t) {
  dialogo(t ? "Editar horario" : "Crear horario", "Hora de Ecuador continental",
    "Guardar horario", [["inicio","Inicio","datetime-local",t?.inicio.slice(0,16)],
                       ["fin","Fin","datetime-local",t?.fin.slice(0,16)]], async datos => {
      await api(t ? "horarios/"+t.id : "horarios", t ? "PUT" : "POST",
                {inicio:datos.inicio+"-05:00", fin:datos.fin+"-05:00"});
      dia = datos.inicio.slice(0,10);
      $("ventana").close();
      await cargar();
      avisar("Horario guardado.");
    });
}

// Enlaces de navegación y controles de sesión.
for (const id of ["agenda","mias","demo"]) $(id).onclick = () => cargar(id);
$("anterior").onclick = () => { dia = fechas[--pagina*7]; dibujar(); };
$("siguiente").onclick = () => { dia = fechas[++pagina*7]; dibujar(); };
$("crear").onclick = () => editar();
$("cerrar").onclick = () => $("ventana").close();
$("ventana").oncancel = evento => { if ($("aceptar").disabled) evento.preventDefault(); };
$("sesion").onclick = () => {
  if (!cuenta) return acceso();
  guardarSesion(null);
  cargar("agenda");
  avisar("Sesión cerrada.");
};
guardarSesion(cuenta);
cargar();
