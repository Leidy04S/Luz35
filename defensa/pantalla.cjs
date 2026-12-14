// Presenta resultados reales en Chrome y permite adaptar el ritmo durante la defensa.
const { chromium } = require("playwright-core");
const { pathToFileURL } = require("node:url");
const { setTimeout: dormir } = require("node:timers/promises");
const rapido = process.argv.includes("--rapido");
let navegador, contexto, panel, pausa = false, saltar = false;
let inicio, numero = 0, programado = 0;

// Una ventana independiente evita usar las cookies y las pestañas personales.
async function abrir() {
  navegador = await chromium.launch({
    channel: "chrome", headless: process.argv.includes("--oculto"),
    args: ["--start-maximized"]
  });
  contexto = await navegador.newContext({viewport:null});
  contexto.setDefaultTimeout(12000);
  await contexto.exposeFunction("controlLuz", tecla => {
    if (tecla === "p") pausa = !pausa;
    if (tecla === "ArrowRight") { saltar = true; pausa = false; }
  });
  // Las teclas funcionan en la página del estudio y en las herramientas de consulta.
  await contexto.addInitScript(() => {
    window.addEventListener("keydown", evento => {
      if (evento.repeat || !["p","ArrowRight"].includes(evento.key)) return;
      evento.preventDefault();
      evento.stopImmediatePropagation();
      window.controlLuz(evento.key);
    }, true);
  });
  panel = await contexto.newPage();
  await panel.goto(pathToFileURL(__dirname + "/pantalla.html").href);
  return contexto;
}

// La franja identifica la operación actual sin cambiar los archivos de la aplicación.
async function rotulo(pagina, texto) {
  await pagina.evaluate(mensaje => {
    let pie = document.getElementById("pie-defensa");
    if (!pie) {
      pie = document.createElement("div");
      pie.id = "pie-defensa";
      pie.style.cssText = "position:fixed;bottom:0;left:0;right:0;background:#142e27;color:white;z-index:2147483647;padding:7px 3%;font:15px Arial;pointer-events:none;text-align:center";
      document.body.append(pie);
    }
    pie.textContent = mensaje;
  }, texto);
}

// P pausa el contador. La flecha adelanta solo la espera, nunca omite comprobaciones.
async function mostrar(pagina, titulo, segundos) {
  inicio ??= Date.now();
  const paso = String(++numero).padStart(2,"0");
  programado += segundos;
  console.log([paso,Math.round((Date.now()-inicio)/1000),segundos,titulo].join(" | "));
  await pagina.bringToFront();
  let restante = rapido ? 0.12 : segundos;
  saltar = false;
  let anterior;
  while (restante > 0 && !saltar) {
    const desde = Date.now();
    const estado = pausa ? "En pausa" : Math.ceil(restante) + " s";
    if (anterior !== estado) {
      await rotulo(pagina, paso + "   ·   " + titulo + "     ·     " + estado + "     |     P  Pausa / continuar     |     →  Avanzar");
      anterior = estado;
    }
    await dormir(150);
    if (!pausa) restante -= (Date.now()-desde)/1000;
  }
}

// El panel recibe texto de los archivos, Docker o HTTP. No interpreta HTML de las respuestas.
async function ficha(seccion, titulo, explicacion, datos, segundos = 15) {
  await panel.evaluate(([s,t,e,d]) => {
    document.querySelector("#seccion").textContent = s;
    document.querySelector("h1").textContent = t;
    document.querySelector("p").textContent = e;
    const bloque = document.querySelector("#salida");
    const fuente = Array.isArray(d);
    document.body.classList.toggle("fuente", fuente);
    document.querySelector("#archivos").replaceChildren();
    bloque.textContent = fuente ? "" : d;
    if (fuente) window.dibujarCodigo(d);
    bloque.scrollTop = 0;
    // En proyectores pequeños reducimos el tamaño solo si se cortaría el código.
    bloque.style.fontSize = "";
    for (let px = parseInt(getComputedStyle(bloque).fontSize); px > 13 &&
         (bloque.scrollHeight > bloque.clientHeight || bloque.getBoundingClientRect().bottom > innerHeight-42); px--) {
      bloque.style.fontSize = (px-1)+"px";
    }
    window.scrollTo(0,0);
  }, [seccion,titulo,explicacion,datos]);
  await mostrar(panel,titulo,segundos);
}

// Refleja la salida de Compose mientras Docker crea los contenedores.
async function avance(texto) {
  await panel.locator("#salida").evaluate((pre, valor) => pre.textContent = valor, texto);
}

// Solo se cierra el Chrome temporal que abrió este proceso.
async function cerrar() {
  if (inicio) console.log("Pantallas "+numero+" · segundos programados "+programado+" · segundos transcurridos "+Math.round((Date.now()-inicio)/1000));
  await navegador?.close();
}

module.exports = { abrir, mostrar, ficha, avance, cerrar };
