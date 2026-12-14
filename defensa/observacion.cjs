// Verifica en los servicios reales las evidencias que se proyectan en clase.
const assert = require("node:assert/strict");
const { setTimeout: dormir } = require("node:timers/promises");
const { ficha, mostrar } = require("./pantalla.cjs");
const docker = require("./docker.cjs");
const prom = "http://127.0.0.1:19090";
const jaeger = "http://127.0.0.1:26686";
const etapa = "3.3   /   OBSERVABILIDAD";

// El recolector consulta cada diez segundos y el exportador envía lotes.
async function consultar(url, listo) {
  for (let intento=0; intento<30; intento++) {
    const r = await fetch(url,{signal:AbortSignal.timeout(5000)});
    if (r.ok) {
      const datos = await r.json();
      if (listo(datos)) return datos.data;
    }
    await dormir(1000);
  }
  throw Error("No se recibió evidencia suficiente en "+url);
}

// Lee el log JSON exacto y comprueba la misma traza en Jaeger.
async function observar(contexto, id) {
  const registros = await docker.ejecutar(["logs","--no-log-prefix","backend"]);
  const linea = registros.split("\n").find(l=>l.startsWith("{") && l.includes(id));
  assert.ok(linea,"No se encontró la reserva en los registros de Docker.");
  const log = JSON.parse(linea);
  assert.equal(log.estado,201);
  await ficha(etapa,"Logs · la reserva confirmada",
    "El registro recoge la operación, su resultado y la duración. El trace_id identifica una solicitud concreta.",
    JSON.stringify(log,null,2),15);

  const herramienta = await contexto.newPage();
  await herramienta.goto("http://127.0.0.1:18000/metrics");
  await herramienta.evaluate(()=>window.find("luz_solicitudes_total"));
  await mostrar(herramienta,"/metrics · origen de los datos de Prometheus",7);
  const consultas = [
    ["Solicitudes por estado","sum by (estado) (luz_solicitudes_total)"],
    ["Errores","sum(luz_errores_total)"],
    ["Duración media en ms","1000 * sum(luz_duracion_segundos_sum) / sum(luz_duracion_segundos_count)"]
  ];
  const valores = [];
  for (const [nombre,consulta] of consultas) {
    const datos = await consultar(prom+"/api/v1/query?query="+encodeURIComponent(consulta),
      r=>r.data?.result?.length && (nombre!=="Solicitudes por estado" ||
        ["201","401","403","409"].every(e=>r.data.result.some(x=>x.metric.estado===e))));
    const serie = datos.result.map(x=>{
      const valor = Number(x.value[1]);
      assert.ok(Number.isFinite(valor) && valor>0);
      return (x.metric.estado ? "HTTP "+x.metric.estado+" = " : "")+Number(valor.toFixed(2));
    });
    valores.push(nombre+"\n"+serie.join("    ·    "));
  }
  const parametros = new URLSearchParams({"g0.expr":consultas[0][1],"g0.tab":"1"});
  await herramienta.goto(prom+"/query?"+parametros);
  await herramienta.getByText('{estado="201"}',{exact:false}).first().waitFor();
  await mostrar(herramienta,"Prometheus · consulta de códigos HTTP",10);
  await ficha(etapa,"Prometheus · resultados de las consultas",
    "Los contadores incluyen los rechazos provocados. La duración media se calcula dividiendo el tiempo acumulado entre las solicitudes medidas.",
    valores.join("\n\n"),15);

  const [traza] = await consultar(jaeger+"/api/traces/"+id,r=>r.data?.[0]?.spans?.some(s=>s.operationName==="INSERT"));
  const nombres = traza.spans.sort((a,b)=>a.startTime-b.startTime).map(s=>s.operationName);
  for (const paso of ["controlador.reservar","servicio.reservar","repositorio.insertar","INSERT"]) {
    assert.ok(nombres.includes(paso),"Falta el tramo "+paso);
  }
  await herramienta.goto(jaeger+"/trace/"+id);
  await herramienta.getByText("servicio.reservar",{exact:false}).first().waitFor();
  await mostrar(herramienta,"Jaeger · traza de la misma reserva",18);
  await ficha(etapa,"Del controlador a PostgreSQL",
    "Cada tramo mide una operación. La traza enlaza el clic del navegador con la escritura en PostgreSQL.",
    "trace_id   "+id+"\n\n"+nombres.join("  →  "),12);
}

module.exports = { observar };
