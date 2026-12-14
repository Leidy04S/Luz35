# Ejecuta la defensa desde cualquier directorio sin reconstruir ni descargar imagenes.
param([switch]$Rapido, [switch]$Oculto)
$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
    if (!(Test-Path -LiteralPath 'defensa/node_modules/playwright-core/package.json')) {
        throw 'Antes de presentar, ejecuta npm.cmd ci --prefix defensa --ignore-scripts'
    }
    docker info --format '{{.ServerVersion}}'
    if ($LASTEXITCODE -ne 0) { throw 'Abre Docker Desktop y espera a que el motor este listo.' }
    foreach ($imagen in (docker compose config --images)) {
        docker image inspect $imagen --format '{{.Id}}' | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'Faltan imagenes. Consulta la preparacion en el README.' }
    }
    # El ensayo rapido conserva las comprobaciones y reduce las pausas para explicar.
    $opciones = @()
    if ($Rapido) { $opciones += '--rapido' }
    if ($Oculto) { $opciones += '--oculto' }
    node defensa/iniciar.cjs @opciones
    if ($LASTEXITCODE -ne 0) { throw 'La defensa no termino. Revisa el ultimo paso mostrado.' }
} finally {
    Pop-Location
}
