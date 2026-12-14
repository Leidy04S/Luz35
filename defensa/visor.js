// Resalta palabras y cadenas del código local sin ejecutar su contenido.
function escribirCodigo(destino, texto) {
  const patron = /("""[^"]*"""|"[^"]*"|'[^']*')|(#.*)|\b(class|def|with|as|return|try|except|import|async|if|for|in|not|and|raise|assert|CREATE|UNIQUE|INDEX|ON|WHERE|IS|NULL)\b|(\b\w+(?=\())/g;
  let posicion = 0;
  for (const parte of texto.matchAll(patron)) {
    destino.append(texto.slice(posicion,parte.index));
    const tramo = document.createElement("span");
    tramo.className = parte[1] ? "cadena" : parte[2] ? "nota" : parte[3] ? "clave" : "llamada";
    tramo.textContent = parte[0];
    destino.append(tramo);
    posicion = parte.index + parte[0].length;
  }
  destino.append(texto.slice(posicion));
}

// Cada ruta encabeza su propio bloque. Las líneas discontinuas separan cortes no consecutivos.
function dibujarCodigo(archivos) {
  const zona = document.querySelector("#archivos");
  for (const {archivo,etiqueta,filas} of archivos) {
    const tarjeta = document.createElement("article");
    const barra = document.createElement("div");
    barra.className = "ruta";
    const marca = document.createElement("b");
    marca.textContent = etiqueta;
    const ir = document.createElement("small");
    ir.textContent = "Ctrl + P   ·   línea " + filas[0].numero;
    barra.append(marca, archivo, ir);
    tarjeta.append(barra);
    let anterior;
    for (const {numero,texto} of filas) {
      if (anterior && numero !== anterior+1) {
        const salto = document.createElement("div");
        salto.className = "salto";
        tarjeta.append(salto);
      }
      const fila = document.createElement("div");
      fila.className = "fila";
      const linea = document.createElement("i");
      linea.textContent = numero;
      const codigo = document.createElement("code");
      escribirCodigo(codigo,texto);
      fila.append(linea,codigo);
      tarjeta.append(fila);
      anterior = numero;
    }
    zona.append(tarjeta);
  }
  // Ajuste para proyectores pequeños y fragmentos de dos archivos.
  zona.style.fontSize = "";
  for (let px = parseInt(getComputedStyle(zona).fontSize);
       px>13 && zona.getBoundingClientRect().bottom>innerHeight-43; px--) {
    zona.style.fontSize = (px-1)+"px";
  }
}
