"""Dos clientes compiten por el mismo turno de una plaza en la API real."""
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
import httpx

URL = "http://127.0.0.1:8000"


def cliente(nombre):
    """Deja la autenticación fuera de la carrera para sincronizar las peticiones."""
    api = httpx.Client(base_url=URL, timeout=15)
    respuesta = httpx.post(URL + "/login", json={"correo": nombre+"@luz35.test", "clave": "DemoLuz35!"})
    api.headers["Authorization"] = "Bearer " + respuesta.raise_for_status().json()["token"]
    return api


# EXPO-12 3.3 · Concurrencia
# La barrera sincroniza a los dos clientes antes del envío. Puede ganar cualquiera.
# La prueba exige un 201 y un 409. Luego deja libre el turno al cancelar la reserva ganadora.
def competir():
    """Espera a ambos clientes, valida los estados y libera el turno al terminar."""
    salida = Barrier(2, timeout=10)
    with cliente("ana") as ana, cliente("luis") as luis:
        libres = ana.get("/horarios").raise_for_status().json()
        if not libres:
            raise SystemExit("Crea un horario libre antes de probar.")
        turno = libres[0]["id"]

        def intentar(api):
            """La barrera libera los dos hilos al mismo tiempo."""
            salida.wait()
            return api.post(f"/reservas/{turno}")

        with ThreadPoolExecutor(max_workers=2) as grupo:
            respuestas = list(grupo.map(intentar, [ana, luis]))
        estados = [r.status_code for r in respuestas]
        print(f"Horario {turno}. Ana {estados[0]}, Luis {estados[1]}")
        for api, respuesta in zip([ana, luis], respuestas):
            if respuesta.status_code == 201:
                api.delete("/reservas/" + str(respuesta.json()["id"])).raise_for_status()
        assert sorted(estados) == [201, 409], "Se esperaba una sola reserva aceptada."
        print("Una reserva aceptada y otra rechazada. El horario vuelve a estar libre.")


if __name__ == "__main__":
    competir()
