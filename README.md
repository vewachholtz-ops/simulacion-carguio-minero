<div align="center">

# Tolva: el gemelo 3D de una mina de cobre

**Escondida en 3D, del rajo al barco: 85 equipos para ver de cerca, con su proceso, su mantención y sus costos.**<br>
El terreno sale de fotos satelitales y relieve públicos; las cifras son de demostración. Aparte, un simulador calcula cuántos camiones convienen.

[**Abrir el 3D**](https://vewachholtz-ops.github.io/simulacion-carguio-minero/) | [**Hacer el recorrido**](https://vewachholtz-ops.github.io/simulacion-carguio-minero/#recorrido) | [Simulador de carguío](#el-simulador-de-carguío) | [Cómo está hecho](#cómo-está-hecho-el-3d) | [Cómo se verifica](#cómo-se-verifica) | [Correrlo en tu computador](#correrlo-en-tu-computador)

[![Pruebas](https://github.com/vewachholtz-ops/simulacion-carguio-minero/actions/workflows/ci.yml/badge.svg)](https://github.com/vewachholtz-ops/simulacion-carguio-minero/actions/workflows/ci.yml)
![three.js](https://img.shields.io/badge/3D-three.js-0a6f78)
![TypeScript](https://img.shields.io/badge/app-TypeScript%20%2B%20React-0a6f78)
![Python 3.12+](https://img.shields.io/badge/simulación-Python%20%2B%20SimPy-474e55)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-474e55)](LICENSE)

<sub><i>A browser-based 3D digital twin of the Escondida copper district (real terrain, demo data), from the pit to the ship: 85 clickable machines, process diagrams with a 7-day timeline, maintenance calendar and costs. It also includes a discrete-event simulation of the shovel–truck system (SimPy and TypeScript) to size the fleet.</i></sub>

<a href="https://vewachholtz-ops.github.io/simulacion-carguio-minero/">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/distrito-claro.webp">
    <source type="image/avif" srcset="docs/recorrido.avif">
    <img alt="Recorrido por el gemelo 3D: la cámara baja desde el satélite hasta una pala en el fondo del rajo, sigue a un camión cargado por la rampa, pasa por el chancador, el molino y la flotación, y termina en Puerto Coloso, junto al barco que se carga" src="docs/distrito-claro.webp" width="100%">
  </picture>
</a>

<sub>Grabado dentro de la app. <b><a href="https://vewachholtz-ops.github.io/simulacion-carguio-minero/">Ábrela y muévete tú</a></b>: cada equipo se puede tocar.</sub>

</div>

> **Las cifras son DEMO:** la producción, los equipos, las órdenes, las personas y los costos del gemelo son inventados y siempre iguales. No son de BHP ni de Minera Escondida, y este proyecto no tiene relación con ellos.

## Qué hace

**Muestra la mina como es.** El terreno es el de verdad: fotos del satélite Sentinel-2 de diciembre de 2026 sobre el relieve Copernicus. Los rajos siguen los bancos que se ven en la foto; las plantas, los campamentos y los embalses están levantados sobre su huella, y los camiones andan por los caminos que existen.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/distrito-oscuro.webp">
  <img alt="El distrito en 3D: la foto satelital de Escondida sobre su relieve, con los rajos, los botaderos, las pilas de lixiviación y el tranque de relaves; una etiqueta por sector con su avance contra el plan, la lista de sectores a la izquierda y el cobre fino por mes abajo" src="docs/distrito-claro.webp" width="100%">
</picture>

**Cada equipo se abre de cerca.** Aprietas el chancador y la cámara baja hasta él: se ve cortado, con el cono moviéndose, y cada parte dice qué hace. Son 31 tipos de equipo: palas, perforadoras, camiones, molinos, ciclones, celdas de flotación, espesadores, filtros, el cargador de barcos y más. Los edificios se abren solos por el lado en que se miran.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/equipo-oscuro.webp">
  <img alt="El chancador primario visto de cerca y cortado: la tolva donde vacían los camiones, el cono, los cóncavos, el alimentador y la correa que sale, con el nombre de cada parte; a la derecha, su ficha con el estado, las variables de su etapa y sus órdenes de trabajo" src="docs/equipo-claro.webp" width="100%">
</picture>

**Llega hasta el mar.** El concentrado baja 170 km por un ducto hasta Puerto Coloso, que tiene su propio terreno: los filtros, la bodega, el muelle con un barco cargando y la planta que desala el agua que sube a la mina.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/puerto-oscuro.webp">
  <img alt="Puerto Coloso en 3D: el muelle con un barco cargando, la bodega de concentrado, la planta desaladora y los cerros de la costa" src="docs/puerto-claro.webp" width="100%">
</picture>

**Explica por qué.** El proceso tiene un plano por área y una línea de tiempo de 7 días. Si la recuperación de cobre baja, dice qué equipo la mueve y desde qué hora, y se puede retroceder para ver cómo empezó.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/proceso-oscuro.webp">
  <img alt="El plano de molienda: tres líneas con su molino SAG, el harnero, los ciclones y los molinos de bolas; arriba, la línea de tiempo de la semana con las novedades marcadas, y a la derecha la ficha de los Ciclones 3, con la presión fuera de rango y lo que provoca" src="docs/proceso-claro.webp" width="100%">
</picture>

**Une todo.** La Pala 3 del rajo es la misma del plano, del calendario y de los costos: de una vista se salta a la otra.

## La app

[Tolva](https://vewachholtz-ops.github.io/simulacion-carguio-minero/) es una página estática, sin servidor. Se abre en el gemelo, que tiene cinco pestañas:

- **Distrito 3D:** once sectores con su indicador contra el plan. Se vuela a cada uno y a cada equipo; se puede mirar la producción o la mantención, de día, de tarde o de noche, en 3D o en planta. El **recorrido** sigue el mineral en 17 paradas, desde el rajo hasta el barco.
- **Proceso:** el diagrama completo, del rajo al puerto, y seis planos de área con cada equipo. La línea de tiempo muestra cualquier hora de los últimos 7 días, y un panel junta las variables fuera de rango con su causa.
- **Calendario:** las órdenes de trabajo del año, día por día, y por qué un día está en rojo. Cada orden se abre: qué es, quién la hace, cuánto cuesta y en qué equipo.
- **Personas:** quién hace cada trabajo, cuánta carga tiene y qué competencias se le vencen.
- **Costos:** lo gastado contra el presupuesto, por mes, por sector y por equipo.

El [simulador de carguío](#el-simulador-de-carguío) va aparte, con su propio menú.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/calendario-oscuro.webp">
  <img alt="El calendario de mantención de diciembre: cada día con sus órdenes y sus horas, en rojo los días con problemas; a la derecha, por qué el día 20 se ve así y la lista de sus órdenes" src="docs/calendario-claro.webp" width="100%">
</picture>

## Cómo está hecho el 3D

- **El terreno** se arma con [`scripts/relieve.py`](scripts/relieve.py) y [`scripts/relieve_puerto.py`](scripts/relieve_puerto.py), que juntan el relieve y la foto (las fuentes están en [TERCEROS.md](TERCEROS.md)). La app baja unos 5 MB de relieve y fotos, y no pide nada a otros servidores.
- **Los rajos** se rehacen desde la foto: el relieve es de 2011 a 2015 y la mina cambió. Las paredes siguen los bancos que se ven y el camino de los camiones, que baja parejo, da la profundidad (estimada). Al acercarse, cada banco se corta como un escalón de verdad, con su pared de roca y su piso.
- **Los equipos** están modelados en código, en metros, sin archivos 3D externos: cada uno se arma recién cuando la cámara se acerca. Lo que hay dentro de cada edificio y las alturas son ilustrativos.
- **Los camiones** hacen la maniobra de una faena: llegan de frente, se dan vuelta, retroceden hasta la pala o la bahía y salen por otro lado, sin cruzarse con el que viene.
- **Lo que se mira manda:** la cámara sube si una pared tapa el equipo, el sol se pone del lado que no hace sombra y los pilares del edificio que estorban se esconden. Si el computador no da para animar, los equipos se quedan quietos y la página sigue respondiendo.

## El simulador de carguío

**¿Cuántos camiones conviene tener?** El simulador corre turnos completos de 12 horas, con colas, fallas y tiempos que varían, y responde con números. El turno se ve dentro del rajo Escondida Norte, con las mismas palas, camiones y chancador del gemelo, cada uno donde lo pone la simulación en ese minuto.

[**Ver un turno**](https://vewachholtz-ops.github.io/simulacion-carguio-minero/#turno) | [**Simular tu mina**](https://vewachholtz-ops.github.io/simulacion-carguio-minero/#mina) | [Cómo funciona por dentro](docs/simulador.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/turno-oscuro.webp">
  <img alt="Un turno a las 11:30: un camión vacía en el chancador y otros dos esperan su turno, cargados; a la derecha, el panel dice lo mismo (2 en cola en el chancador), con las toneladas, la producción y los controles de la flota, y abajo la bitácora de las palas y el chancador" src="docs/turno-claro.webp" width="100%">
</picture>

Con la mina de ejemplo (2 palas, camiones de 220 t y un chancador; valores ilustrativos):

- **13 camiones dan el menor costo por tonelada:** 1,12 USD/t. Con 12 cuesta casi lo mismo, pero se mueven 319 t/h menos.
- **Con 14 se llega al 95 % de la producción máxima:** son 273 ± 6 t/h más que con 13, por 0,8 centavos más por tonelada.
- **Desde 17, otro camión solo agrega cola:** las palas ya cargan el 91 % del turno, y el resto están en reparación.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/flota-oscuro.webp">
  <img alt="Dimensionar la flota en la app: la producción y el costo por tonelada según el número de camiones, con la curva de la versión Python y los puntos que calculó el navegador; las dos dan 13 camiones como la flota más barata" src="docs/flota-claro.webp" width="100%">
</picture>

Cada flota se prueba en 300 turnos, y las flotas se comparan con los mismos números aleatorios, para que la diferencia no sea suerte. También sirve **con los números de tu mina**: la escribes en la app, la comparas con otra, la compartes con un enlace o la bajas en Excel. El modelo está hecho dos veces, en Python (SimPy) y en TypeScript, y las pruebas revisan que den lo mismo.

## Correrlo en tu computador

Requiere [uv](https://docs.astral.sh/uv/) y, para la app, [Node.js](https://nodejs.org/) 22.

```bash
uv sync
uv run carguio            # 300 turnos por flota, cerca de un minuto; guarda tabla, recomendación y gráficos en resultados/
uv run carguio --rapido   # 5 turnos por flota, para probar
uv run carguio --escenario mi-mina.json   # una mina descargada de la app; deja todo en mi-mina-resultados/
uv run pytest             # las pruebas del modelo de Python

cd interfaz
npm ci
npm test                  # el modelo de la app contra el de Python
npm run dev               # la app en http://localhost:5173
```

Para usar el modelo desde Python con otros parámetros, hay un ejemplo en [docs/simulador.md](docs/simulador.md#usarlo-desde-python).

## Cómo se verifica

**El simulador** se prueba con casos calculados a mano y con las palas saturadas contra su capacidad teórica. La versión de la app se compara con la de Python en 5 flotas, 300 turnos cada una: los promedios tienen que calzar dentro del error estadístico, y las dos tienen que recomendar la misma flota. El detalle está en [docs/simulador.md](docs/simulador.md#cómo-se-verifica).

**El 3D** ([`distrito.test.ts`](interfaz/src/distrito/distrito.test.ts) y [`turno3d.test.ts`](interfaz/src/turno3d/turno3d.test.ts)) comprueba, entre otras cosas:

- que cada equipo tenga su lugar y se pueda armar, con sus partes nombradas;
- que al cortar los bancos de los rajos no quede ningún hueco;
- que los camiones no pasen por encima de una pala ni de su frente, ni por dentro de un edificio, ni giren en el lugar;
- que dos camiones nunca ocupen el mismo lugar;
- que en el turno cada camión esté al lado de su pala cuando termina de cargar, y en la bahía cuando termina de vaciar.

**El proceso y la mantención** ([`proceso.test.ts`](interfaz/src/proceso/proceso.test.ts) y [`mantencion.test.ts`](interfaz/src/mantencion/mantencion.test.ts)): que cada variable fuera de rango tenga una causa y se desvíe recién cuando ella empieza, y que los costos por mes y por sector sumen lo mismo.

**La app completa** ([`tests/test_navegador.py`](tests/test_navegador.py)) se abre en Chromium y se recorre como una persona: toca un equipo y ve sus partes, viaja al puerto y vuelve, hace el recorrido, abre un plano, retrocede en el tiempo, va de una orden a la persona que la hace; y en el simulador, corre el turno y el barrido, y arma una mina desde cero, la guarda, la descarga (el JSON es el mismo que lee Python), la compara y la abre desde un enlace.

GitHub Actions corre todo en cada cambio y publica la app en GitHub Pages.

## Estructura

```
src/carguio/
  modelo.py          # el modelo SimPy: palas, camiones, chancador y fallas
  experimento.py     # turnos repetidos, intervalos de confianza, barrido de flota, costos y comparación pareada
  escenario.py       # leer un escenario guardado desde la app (rajo-escenario/1)
  __main__.py        # comando `carguio`: corre el barrido y genera los gráficos
interfaz/            # la app web (React + TypeScript), publicada con GitHub Pages
  src/distrito/      # el gemelo 3D: el terreno, los rajos, las plantas, los camiones, el puerto, las fichas y el recorrido
    equipos/         # los equipos vistos de cerca, uno por uno
  src/proceso/       # el diagrama, los planos de área, la línea de tiempo y las causas
  src/mantencion/    # el calendario, las personas y los costos
  src/modelo/        # el modelo de la simulación en TypeScript, con sus pruebas
  src/simulador/     # el turno: la bitácora, los controles y el mapa plano (si no hay WebGL)
  src/turno3d/       # el turno en 3D: dónde va cada camión, quién cede el paso y qué hace cada pala
  src/mina/          # «Tu mina»: el formulario, guardar y compartir, y comparar dos escenarios
scripts/             # el relieve y las fotos del 3D, y la referencia de Python para probar el modelo de la app
docs/                # las imágenes de este README y el detalle del simulador
tests/               # pruebas del modelo de Python y de la app en el navegador
resultados/          # tabla, recomendación y gráficos generados
```

## Créditos

La app usa React, three.js, Observable Plot y la tipografía Inter; la simulación, [SimPy](https://gitlab.com/team-simpy/simpy). Las fotos y el relieve son de Copernicus ([TERCEROS.md](TERCEROS.md)).

Licencia MIT.

