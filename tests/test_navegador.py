"""La app web en un navegador de verdad. El gemelo: carga su relieve, se toca un equipo y se ve de cerca con
sus partes, se viaja al puerto y se vuelve, se hace el recorrido, y el proceso, el calendario, las personas y
los costos muestran los mismos equipos y llevan de uno a otro. El simulador, en su propio espacio: el turno
corre en 3D dentro del rajo (o en un mapa plano, si no hay WebGL), los controles cambian la flota, el barrido
corre en el navegador, los datos mal escritos se avisan sin romper nada, y «Tu mina» arma una mina desde cero,
la guarda, la descarga (el mismo JSON que lee Python), la compara y la abre desde un enlace.

Necesita la app construida y Chromium para Playwright:

    cd interfaz && npm ci && npm run build && cd ..
    uv run playwright install chromium
    uv run pytest tests/test_navegador.py

Con otro Chromium ya instalado: CHROMIUM=/ruta/al/chrome uv run pytest tests/test_navegador.py
"""

import base64
import functools
import http.server
import json
import os
import re
import threading
import zipfile
from pathlib import Path

import pytest

DIST = Path(__file__).resolve().parents[1] / "interfaz" / "dist"
playwright = pytest.importorskip("playwright.sync_api")
if not (DIST / "index.html").exists():
    pytest.skip("falta construir la app (cd interfaz && npm run build)", allow_module_level=True)


class _Servidor(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@pytest.fixture(scope="module")
def url():
    manejador = functools.partial(_Servidor, directory=str(DIST))
    servidor = http.server.ThreadingHTTPServer(("127.0.0.1", 0), manejador)
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{servidor.server_address[1]}/"
    servidor.shutdown()


@pytest.fixture(scope="module")
def navegador():
    with playwright.sync_playwright() as p:
        try:
            # WebGL por software, para que el 3D también se pruebe sin tarjeta gráfica
            b = p.chromium.launch(
                executable_path=os.environ.get("CHROMIUM") or None,
                args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
            )
        except Exception as e:  # sin Chromium instalado
            pytest.skip(f"no hay Chromium para Playwright: {e}")
        yield b
        b.close()


# dibujar el relieve sin tarjeta gráfica puede tomar más de un minuto en un servidor ocupado (milisegundos)
PACIENCIA = 150_000


def _abrir(navegador, paciencia: int = 30_000, **opciones):
    pg = navegador.new_page(viewport={"width": 1280, "height": 900}, **opciones)
    pg.set_default_timeout(paciencia)
    errores: list[str] = []
    pg.on("pageerror", lambda e: errores.append(str(e)))
    yield pg
    pg.close()
    assert not errores


@pytest.fixture
def pagina(navegador):
    yield from _abrir(navegador)


@pytest.fixture
def gemelo(navegador):
    # sin tarjeta gráfica cada cuadro cuesta: con menos movimiento la cámara salta en vez de volar, y a media
    # resolución hay cuatro veces menos puntos que pintar
    yield from _abrir(navegador, paciencia=PACIENCIA, reduced_motion="reduce", device_scale_factor=0.5)


@pytest.fixture
def turno(navegador):
    # con movimiento: el reloj del turno tiene que avanzar solo
    yield from _abrir(navegador, paciencia=PACIENCIA, device_scale_factor=0.5)


def _reloj(pagina):
    return pagina.locator("aside[aria-label=Despacho] p.ancha")


def _escena(pagina, lugar: str = "distrito"):
    """Espera a que el relieve esté dibujado."""
    pagina.locator(f"#{lugar} canvas").wait_for(timeout=PACIENCIA)
    playwright.expect(
        pagina.get_by_role("status").filter(has_text=re.compile("Cargando|Bajando"))
    ).to_have_count(0, timeout=PACIENCIA)


def _ficha(pagina, nombre: str):
    # la ficha está dos veces, al costado y abajo: se ve la que corresponde al ancho
    return pagina.get_by_role("complementary", name=f"Ficha de {nombre}").first


# al tocar algo, la dirección o la pantalla cambian un instante después: nada se lee de inmediato, se espera
def _dice(lugar, texto: str):
    playwright.expect(lugar).to_contain_text(texto, use_inner_text=True, ignore_case=True, timeout=PACIENCIA)


def _en(pagina, direccion: str):
    playwright.expect(pagina).to_have_url(re.compile(re.escape(direccion) + "$"), timeout=PACIENCIA)


def _actual(enlace):
    playwright.expect(enlace).to_have_attribute("aria-current", "page", timeout=PACIENCIA)


def test_el_gemelo_abre_primero_y_se_toca_un_equipo(gemelo, url):
    gemelo.goto(url)
    _actual(gemelo.get_by_role("link", name="Distrito 3D", exact=True))
    _escena(gemelo)
    lista = gemelo.get_by_role("navigation", name="Sectores del distrito")
    _dice(lista, "del plan de cobre fino")
    lista.get_by_role("button", name=re.compile(r"^Rajo Escondida \d")).click()
    ficha = _ficha(gemelo, "Rajo Escondida")
    ficha.wait_for()
    # los equipos van por su nombre, y su código queda en segundo plano
    ficha.get_by_role("button", name=re.compile("^Pala 3")).first.click()
    pala = _ficha(gemelo, "Pala 3")
    pala.wait_for()
    _dice(pala, "Falla del sistema de levante")
    _en(gemelo, "#distrito/rajo-escondida/PA-03")
    # de cerca se nombran sus partes
    sala = gemelo.locator("[data-escenario] [data-parte]", has_text="Sala de máquinas")
    playwright.expect(sala).to_be_visible(timeout=PACIENCIA)
    migas = gemelo.get_by_role("navigation", name="Dónde estás")
    _dice(migas, "Pala 3")
    # la luz cambia sin romper nada, y la vista general deselecciona
    gemelo.get_by_role("radio", name="Noche").click()
    gemelo.get_by_role("button", name="Vista general").click()
    _en(gemelo, "#distrito")


def test_el_modo_mantencion_cambia_lo_que_dice_cada_sector(gemelo, url):
    gemelo.goto(url)
    _escena(gemelo)
    lista = gemelo.get_by_role("navigation", name="Sectores del distrito")
    gemelo.get_by_role("radio", name="Mantención").click()
    _dice(lista, "equipos fuera de servicio")
    _dice(lista.get_by_role("button", name=re.compile("^Rajo Escondida 1 falla")), "1 falla")


def test_la_camara_tambien_se_mueve_desde_una_etiqueta(gemelo, url):
    # una ventana chica: sin tarjeta gráfica se dibuja en la mitad del tiempo
    gemelo.set_viewport_size({"width": 1024, "height": 560})
    gemelo.goto(url)
    _escena(gemelo)
    a_la_vista = '[data-escenario] button[style*="visibility: visible"]'
    etiqueta = gemelo.locator(f"{a_la_vista} > span:last-child").first
    etiqueta.wait_for()
    caja = etiqueta.bounding_box()
    x, y = caja["x"] + caja["width"] / 2, caja["y"] + caja["height"] / 2
    # la rueda acerca: las etiquetas se separan
    lugares = f"[...document.querySelectorAll('{a_la_vista}')].map((b) => b.style.transform).join()"
    antes = gemelo.evaluate(lugares)
    gemelo.mouse.move(x, y)
    gemelo.mouse.wheel(0, -300)
    gemelo.wait_for_function(f"(antes) => {lugares} !== antes", arg=antes)
    # arrastrar gira: la brújula se mueve, y no cuenta como tocar la etiqueta
    brujula = gemelo.get_by_title("El norte").locator("> div")
    norte = brujula.get_attribute("style")
    gemelo.mouse.move(x, y)
    gemelo.mouse.down()
    gemelo.mouse.move(x + 60, y + 10, steps=2)
    gemelo.mouse.up()
    playwright.expect(brujula).not_to_have_attribute("style", norte, timeout=PACIENCIA)
    assert gemelo.evaluate("location.hash") in ("", "#distrito")
    # y tocarla elige su sector
    etiqueta.click()
    playwright.expect(gemelo).to_have_url(re.compile(r"#distrito/[a-z-]+$"), timeout=PACIENCIA)


def test_en_una_pantalla_mediana_la_ficha_no_tapa_el_3d(gemelo, url):
    gemelo.set_viewport_size({"width": 1100, "height": 760})
    gemelo.goto(f"{url}#distrito/chancado/CH-01")
    _ficha(gemelo, "Chancador 1").wait_for()
    # la ficha va al costado, en el lugar de la lista, y el 3D conserva todo el alto
    escena = gemelo.locator("[data-escenario]").bounding_box()
    ficha = _ficha(gemelo, "Chancador 1").bounding_box()
    assert escena["height"] > 600 and escena["width"] > 700
    assert ficha["x"] + ficha["width"] <= escena["x"]
    # el mapa va a pantalla llena: la página no se desplaza ni un píxel
    assert gemelo.evaluate("document.documentElement.scrollHeight - innerHeight") == 0
    # al cerrarla vuelve la lista
    gemelo.get_by_role("button", name="Cerrar la ficha").click()
    gemelo.get_by_role("navigation", name="Sectores del distrito").wait_for()


def test_se_viaja_al_puerto_y_se_vuelve(gemelo, url):
    gemelo.goto(f"{url}#distrito/puerto-coloso/CB-01")
    _escena(gemelo)
    cargador = _ficha(gemelo, "Cargador de barcos")
    cargador.wait_for()
    _dice(cargador, "bodegas del barco")
    gemelo.get_by_role("button", name="Vista general").click()
    _ficha(gemelo, "Puerto Coloso").wait_for()
    gemelo.get_by_role("button", name="Volver a la mina").click()
    _escena(gemelo)
    _en(gemelo, "#distrito")
    # de vuelta en la mina, las etiquetas de sus sectores están otra vez en el mapa
    playwright.expect(
        gemelo.locator("#distrito [data-escenario] button > span", has_text="Lixiviación").first
    ).to_be_visible(timeout=PACIENCIA)


def test_el_recorrido_avanza_parada_a_parada(gemelo, url):
    gemelo.goto(f"{url}#recorrido")
    _escena(gemelo)
    recorrido = gemelo.get_by_role("region", name="Recorrido guiado")
    # en pausa, para que no avance solo mientras se prueba
    recorrido.get_by_role("button", name="Pausar").click()
    _dice(recorrido, "Escondida, en medio del desierto")
    recorrido.get_by_role("button", name="Siguiente").click()
    _dice(recorrido, "El rajo")
    gemelo.keyboard.press("ArrowLeft")
    _dice(recorrido, "1 de ")
    recorrido.get_by_role("button", name="Salir del recorrido").click()
    _en(gemelo, "#distrito")


def test_el_proceso_explica_sus_causas_y_lleva_al_equipo_en_3d(gemelo, url):
    gemelo.goto(f"{url}#proceso")
    causas = gemelo.get_by_role("complementary", name="Qué mueve el proceso")
    _dice(causas, "Presión alta en los ciclones")
    # un área abre su plano, con cada equipo; tocar uno abre su ficha
    gemelo.get_by_role("tab", name="Molienda").click()
    plano = gemelo.get_by_role("group", name="Plano de molienda")
    plano.wait_for()
    plano.get_by_role("button", name=re.compile("^Ciclones 3")).click()
    ficha = gemelo.get_by_role("complementary", name="Ficha de Ciclones 3")
    _dice(ficha, "Recuperación de cobre")
    _en(gemelo, "#proceso/CI-03")
    # un día antes todavía no pasaba nada
    gemelo.get_by_label("Hora que se mira").fill("100")
    _dice(ficha, "A esta hora no tenía nada")
    ficha.get_by_role("link", name="Verlo de cerca en 3D").click()
    _ficha(gemelo, "Ciclones 3").wait_for()
    _en(gemelo, "#distrito/laguna-seca/CI-03")


def test_del_calendario_a_la_orden_a_la_persona_y_a_los_costos(gemelo, url):
    # la dirección antigua sigue sirviendo
    gemelo.goto(f"{url}#mantencion")
    seccion = gemelo.locator("#mantencion")
    _dice(seccion, "Preventivas hechas")
    _dice(seccion, "por qué se ve así")
    seccion.get_by_role("button", name=re.compile("^Reparación del sistema de levante")).click()
    orden = gemelo.get_by_role("region", name=re.compile("^Orden OT-DEMO-"))
    _dice(orden, "Pala 3 en 3D")
    orden.get_by_role("link", name=re.compile("Responsable")).click()
    persona = gemelo.get_by_role("complementary", name=re.compile(r"^Ficha de .* DEMO$"))
    persona.wait_for()
    _dice(persona, "Reparación del sistema de levante")
    # el año resume los meses y los equipos con más problemas
    gemelo.get_by_role("link", name="Calendario", exact=True).click()
    gemelo.get_by_role("radio", name="Año").click()
    seccion.get_by_role("heading", name="Los equipos que más atención piden").wait_for()
    # en costos, tocar un sector muestra los suyos
    gemelo.get_by_role("link", name="Costos", exact=True).click()
    seccion.get_by_role("link", name="Rajo Escondida", exact=True).click()
    _dice(seccion, "Costo de mantención por mes · Rajo Escondida")
    _dice(seccion, "Pala")


def test_el_simulador_tiene_su_propio_espacio(pagina, url):
    pagina.goto(f"{url}#proceso")
    # se arma recién al entrar: si no, su 3D dibujaría escondido mientras se mira el gemelo
    assert pagina.locator("#simular").count() == 0
    pagina.get_by_role("link", name=re.compile("^Simulador")).click()
    vistas = pagina.get_by_role("navigation", name="Vistas del simulador")
    assert vistas.first.inner_text().split("\n") == ["Un turno", "Tu mina", "Flota", "Cómo funciona"]
    pagina.get_by_role("link", name="Volver al 3D").click()
    _actual(pagina.get_by_role("link", name="Distrito 3D", exact=True))


def test_el_turno_avanza_y_los_controles_cambian_la_flota(turno, url):
    turno.goto(f"{url}#turno")
    _actual(turno.get_by_role("link", name="Un turno", exact=True))
    # el rajo, con sus palas y sus camiones
    _escena(turno, "simular")
    inicio = _reloj(turno).inner_text()
    playwright.expect(_reloj(turno)).not_to_have_text(inicio, timeout=PACIENCIA)
    turno.get_by_role("button", name="Pausar").click()
    turno.get_by_label("Minuto del turno").fill("300")
    playwright.expect(_reloj(turno)).to_have_text("13:00")
    despacho = turno.locator("aside[aria-label=Despacho]")
    _dice(despacho, "2 de 2")
    # la cámara va a una pala, y detrás de un camión
    mirar = turno.get_by_role("group", name="Qué mirar")
    mirar.get_by_role("button", name="Pala 2").click()
    playwright.expect(mirar.get_by_role("button", name="Pala 2")).to_have_attribute("aria-pressed", "true")
    mirar.get_by_role("button", name="Seguir un camión").click()
    cartel = turno.locator("#simular [data-escenario] button", has_text="va cargado")
    playwright.expect(cartel).to_have_css("opacity", "1", timeout=PACIENCIA)
    # otra flota: el mismo minuto, simulado de nuevo
    despacho.get_by_role("radio", name="3", exact=True).click()
    _dice(despacho, " de 3")
    mirar.get_by_role("button", name="Pala 3").wait_for()
    despacho.get_by_role("button", name="Un camión más").click()
    _dice(despacho.locator("span.ancha"), "13")
    despacho.get_by_role("radio", name="Sin fallas").click()
    playwright.expect(turno.locator("svg text", has_text="reparación")).to_have_count(0)
    playwright.expect(_reloj(turno)).to_have_text("13:00")
    # el formulario de «Tu mina» sigue a los controles del simulador
    assert turno.locator("#mina-camiones").input_value() == "13"
    assert turno.locator("#mina-palas").input_value() == "3"


def test_sin_webgl_el_turno_se_ve_en_un_mapa_plano(pagina, url):
    pagina.add_init_script(
        "const original = HTMLCanvasElement.prototype.getContext;"
        "HTMLCanvasElement.prototype.getContext = function (tipo, ...a) {"
        "  return /webgl/.test(tipo) ? null : original.call(this, tipo, ...a) }"
    )
    pagina.goto(f"{url}#turno")
    mapa = pagina.locator("#simular [data-escenario] svg[role=img]")
    mapa.wait_for()
    inicio = _reloj(pagina).inner_text()
    playwright.expect(_reloj(pagina)).not_to_have_text(inicio)
    assert pagina.locator("#simular canvas").count() == 0


def test_el_barrido_corre_en_el_navegador(pagina, url):
    pagina.goto(f"{url}#flota")
    pagina.get_by_role("button", name="Correr el barrido en tu navegador").click()
    pagina.get_by_text("Lo que dio tu navegador").wait_for(timeout=120_000)
    texto = pagina.locator("#flota").inner_text().replace("\xa0", " ")
    assert "6.300 turnos de 12 horas" in texto
    # con otro azar que la versión Python, y la misma respuesta
    assert "las dos versiones dan 13" in texto


def test_un_dato_mal_escrito_se_avisa(pagina, url):
    pagina.goto(f"{url}#mina")
    pagina.locator("#mina-carga1").fill("9")
    assert "mínimo ≤ moda ≤ máximo" in pagina.locator("#mina").inner_text()
    pagina.locator("#mina-carga1").fill("3")
    pagina.locator("#mina-capacidadT").fill("180")
    assert "180 t" in pagina.locator("#simular").inner_text().replace("\xa0", " ")
    pagina.get_by_role("button", name="Volver a la mina de ejemplo").click()
    assert pagina.locator("#mina-capacidadT").input_value() == "220"


MINA_NORTE = Path(__file__).parent / "datos" / "mina-norte.json"


def test_tu_mina_en_blanco_guardar_descargar_y_comparar(pagina, url):
    pagina.goto(f"{url}#mina")
    pagina.get_by_role("button", name="Empezar una mina en blanco").click()
    mina = pagina.locator("#mina")
    assert "Completa estos" in mina.inner_text()
    pagina.get_by_label("Nombre de la mina o del escenario").fill("Mina Norte (inventada)")
    datos = {
        "camiones": "18",
        "palas": "3",
        "capacidadT": "240",
        "posicionamiento": "0,6",
        "carga0": "2",
        "carga1": "2,5",
        "carga2": "3,2",
        "distanciaKm": "4,2",
        "velocidadCargado": "28",
        "velocidadVacio": "40",
        "descarga0": "0,8",
        "descarga1": "1",
        "descarga2": "1,4",
        "mtbfH": "10",
        "mttr": "40",
        "camionUsdH": "380",
        "palaUsdH": "1100",
        "meta": "60.000",
    }
    for clave, valor in datos.items():
        pagina.locator(f"#mina-{clave}").fill(valor)
    assert "Con estos números" in mina.inner_text()
    # el simulador ya corre la mina nueva
    assert "Mina Norte (inventada)" in pagina.locator("#simular").inner_text()
    assert " de 3" in pagina.locator("aside[aria-label=Despacho]").inner_text()

    mina.get_by_role("button", name="Guardar", exact=True).click()
    assert "Guardada «Mina Norte (inventada)»" in mina.get_by_role("status").first.inner_text()
    guardadas = mina.locator("section[aria-label='Guardadas en este navegador']").inner_text()
    assert "Mina Norte (inventada)" in guardadas
    assert "18 camiones, 3 palas" in guardadas

    # lo descargado es el mismo escenario que lee Python
    with pagina.expect_download() as descarga:
        mina.get_by_role("button", name="Descargar", exact=True).click()
    bajado = json.loads(Path(descarga.value.path()).read_text(encoding="utf-8"))
    assert bajado == json.loads(MINA_NORTE.read_text(encoding="utf-8"))

    # comparar con la mina de ejemplo, con el mismo azar
    pagina.locator("#comparar-a").select_option("ejemplo")
    pagina.locator("#comparar-b").select_option("actual")
    pagina.get_by_role("button", name="Comparar", exact=True).click()
    comparacion = pagina.locator("section[aria-labelledby=comparar-titulo]")
    comparacion.locator("table").wait_for(timeout=120_000)
    assert "Mina Norte (inventada)» mueve" in comparacion.inner_text()
    with pagina.expect_download() as excel:
        pagina.locator("#mina").get_by_role("button", name="Descargar en Excel").click()
    with zipfile.ZipFile(excel.value.path()) as z:
        assert "Comparación" in z.read("xl/workbook.xml").decode()

    # el barrido de flota usa la mina nueva y responde la meta
    pagina.get_by_role("link", name="Flota", exact=True).click()
    flota = pagina.locator("#flota")
    assert "De 6 a 34 camiones, de 2 en 2" in pagina.locator("#flota-titulo + p").inner_text()
    flota.get_by_role("button", name="Correr el barrido en tu navegador").click()
    flota.get_by_text("Lo que dio tu navegador").wait_for(timeout=180_000)
    assert "Se llega con" in flota.inner_text()


def test_una_mina_compartida_en_un_enlace(pagina, url):
    datos = MINA_NORTE.read_text(encoding="utf-8")
    codigo = base64.urlsafe_b64encode(json.dumps(json.loads(datos)).encode()).decode().rstrip("=")
    pagina.goto(f"{url}#mina={codigo}")
    en_pantalla = pagina.locator("#simular").inner_text()
    assert "Mina Norte (inventada)" in en_pantalla
    assert "abierta desde un enlace" in en_pantalla
    assert pagina.locator("#mina-distanciaKm").input_value() == "4,2"
