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
- **Lo que se mira manda:** la cámara sube si una pared tapa el equipo, el sol se pone del lado que no hace sombra y los pilares del edificio que estorban se esconden. Si el computador no da para animar, los equipos se quedan quietos y la página sigue respondiendo.

## El simulador de carguío

La otra mitad del proyecto, y la más antigua: una simulación de eventos discretos que dimensiona la flota de camiones de una mina a rajo abierto. [**Abrir el simulador**](https://vewachholtz-ops.github.io/simulacion-carguio-minero/#turno) | [**Simular tu mina**](https://vewachholtz-ops.github.io/simulacion-carguio-minero/#mina)

**Dimensiona la flota.** Prueba de 4 a 24 camiones: con 12 el costo por tonelada es mínimo (1,14 USD/t) y con 14 se llega al 95 % de la producción máxima.

**Con la variabilidad de una operación real.** Tiempos de carga y de viaje aleatorios, fallas de las palas, 30 turnos por flota e intervalos de confianza de 95 %.

**Compara flotas turno a turno.** Las dos flotas usan los mismos números aleatorios, así la diferencia es precisa: pasar de 12 a 14 camiones suma 577 ± 36 t/h.

**Con los números de tu mina.** Escribes tu operación (camiones, palas, capacidad, tiempos de carga, distancia y velocidades al chancador, fallas, turno, costos y una meta de toneladas), o partes de una mina en blanco. El simulador y el barrido se recalculan con ella. Nada de lo que escribes sale de tu navegador: la guardas ahí, la compartes con un enlace y descargas todo en Excel. El mismo archivo del escenario corre en Python: `uv run carguio --escenario mi-mina.json`.

Sus cuatro pestañas:

- **Un turno:** una maqueta 3D del turno en movimiento, con la bitácora de las palas y el chancador, y los controles (camiones, palas, fallas, velocidad, otro turno).
- **Tu mina:** los números de una operación propia, agrupados como se piensan en terreno; la ruta se puede dar como distancia y velocidades. Al lado, las cuentas que salen directo de esos números (ciclo, lo que mueve un camión, lo máximo que cargan las palas y recibe el chancador, los camiones para el equilibrio) y si la meta es alcanzable. Se guarda en el navegador, se comparte con un enlace (la mina va dentro de la dirección), se descarga como JSON y se abre de vuelta. Debajo, **comparar dos escenarios**: los dos corren los mismos turnos de azar y la tabla muestra la diferencia con su intervalo de 95 %.
- **Flota:** con la mina de ejemplo, la producción y el costo por tonelada de 4 a 24 camiones publicados por la versión Python y un botón que corre los mismos 630 turnos en tu navegador; con tu mina, el barrido alrededor de su equilibrio, la flota de menor costo, la que llega al 95 % del máximo y la que cumple la meta.
- **Cómo funciona:** el ciclo del camión, las decisiones de modelamiento y los parámetros de la mina en pantalla.

El modelo de la app es el de [`src/carguio/modelo.py`](src/carguio/modelo.py), escrito otra vez en TypeScript ([`interfaz/src/modelo/`](interfaz/src/modelo/)) para que corra rápido en el navegador y se pueda animar. Las dos versiones usan generadores de azar distintos, así que no dan los mismos turnos: dan los mismos promedios y la misma variación, y las pruebas lo comprueban (ver [Cómo se verifica](#cómo-se-verifica)). La maqueta del turno sigue el acabado de las figuras de [Anatomy](https://github.com/wheresryan22/anatomy) (MIT).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/rajo-oscuro.webp">
  <img alt="Un turno en el rajo: la maqueta 3D con los camiones en la rampa, las palas en el fondo, el chancador y el acopio; a la derecha, la hora del turno, las toneladas, las colas y los controles de la flota" src="docs/rajo-claro.webp" width="100%">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/mina-oscuro.webp">
  <img alt="Tu mina: el formulario con la flota, el carguío, la ruta al chancador, la descarga y las fallas de la mina de ejemplo, y al lado las cuentas que salen de esos números: ciclo de 26,1 min, 505 t/h por camión, hasta 6.242 t/h en las palas y 13,5 camiones para el equilibrio" src="docs/mina-claro.webp" width="100%">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/flota-oscuro.webp">
  <img alt="Dimensionar la flota en la app: la producción y el costo por tonelada según el número de camiones, con la curva de la versión Python y los puntos que calculó el navegador" src="docs/flota-claro.webp" width="100%">
</picture>

### Resultados

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="resultados/produccion-oscuro.png">
  <img alt="Producción por hora según tamaño de flota: crece casi en línea recta hasta unos 15 camiones y se estabiliza en unas 6.080 t/h cuando las palas se saturan" src="resultados/produccion-claro.png">
</picture>

Con 2 palas, camiones de 220 t y un chancador (parámetros ilustrativos, ver más abajo):

| Camiones | Factor de acoplamiento | Producción (t/h) | IC 95 % | % del máximo | Palas cargando (% del turno) | Espera en pala (min) | Costo (USD/t) |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 8 | 0,59 | 3.763 | ± 76 | 61,9 % | 56 % | 1,7 | 1,22 |
| 10 | 0,74 | 4.551 | ± 108 | 74,8 % | 67 % | 2,7 | 1,16 |
| **12** | **0,89** | **5.242** | **± 139** | **86,2 %** | **77 %** | **3,9** | **1,14** |
| 13 | 0,96 | 5.543 | ± 153 | 91,2 % | 81 % | 4,6 | 1,15 |
| **14** | **1,04** | **5.819** | **± 170** | **95,7 %** | **85 %** | **5,4** | **1,15** |
| 15 | 1,11 | 5.991 | ± 183 | 98,5 % | 88 % | 6,7 | 1,18 |
| 16 | 1,18 | 6.061 | ± 187 | 99,7 % | 89 % | 8,5 | 1,22 |
| 18 | 1,33 | 6.077 | ± 186 | 99,9 % | 89 % | 12,8 | 1,33 |
| 20 | 1,48 | 6.081 | ± 186 | 100,0 % | 89 % | 17,1 | 1,45 |

Tabla completa (4 a 24 camiones): [`resultados/barrido-flota.csv`](resultados/barrido-flota.csv). El intervalo de confianza es amplio (± 3 %) porque las fallas de pala hacen que un turno sea muy distinto de otro.

**Lo que muestra la simulación:**

1. **La producción crece casi en línea recta hasta unos 15 camiones y después se estanca en unas 6.080 t/h.** Desde ahí el cuello de botella son las palas: cargan el 89 % del turno, que es todo el tiempo que no están en reparación (las fallas las detienen un 11 % del turno en promedio).
2. **La fórmula del factor de acoplamiento se queda corta.** El cálculo determinista dice que la flota está equilibrada con 13,5 camiones. Con la variabilidad de los tiempos y las fallas, 14 camiones logran el 95,7 % de la producción máxima y hacen falta 16 para pasar el 99 %.
3. **La flota más barata no es la que más conviene.** El menor costo por tonelada está en 12 camiones (1,14 USD/t). Pero, comparando turno a turno con los mismos números aleatorios, **14 camiones producen 577 t/h más (+11 %, IC 95 %: ± 36) y cuestan solo 0,8 centavos más por tonelada (+0,7 %, IC 95 %: ± 0,5 centavos)**. Si el plan minero necesita esas toneladas, 14 es la mejor opción; si sobra capacidad aguas abajo, 12.
4. **Desde unos 17 camiones, cada camión extra casi solo agrega cola.** Entre 17 y 24 camiones la producción sube menos de 0,2 %, mientras la espera en pala pasa de 11 a 26 minutos por ciclo.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="resultados/costo-oscuro.png">
  <img alt="Costo por tonelada según tamaño de flota: baja hasta un mínimo de 1,14 USD/t con 12 camiones, es casi plano hasta 14 y sube después" src="resultados/costo-claro.png">
</picture>

### El modelo

```mermaid
flowchart LR
    A[Camión vacío] -->|elige la pala con menos cola| B[Cola en pala]
    B --> C[Posicionamiento y carga]
    C --> D[Acarreo cargado]
    D --> E[Cola en chancador]
    E --> F[Descarga]
    F --> G[Retorno vacío]
    G --> A
    H[Falla de pala] -.->|detiene la pala mientras se repara| C
```

| Parámetro | Valor por defecto | Distribución |
|---|---|---|
| Palas / chancadores | 2 / 1 | — |
| Capacidad del camión | 220 t | — |
| Posicionamiento en pala | 0,7 min | fijo |
| Carga | 2,5 – 3,0 – 4,0 min | triangular (mín, moda, máx) |
| Acarreo cargado | media 12 min, desviación 1,5 | normal, acotada a no menos del 10 % de la media |
| Descarga en chancador | 1,0 – 1,2 – 1,6 min | triangular |
| Retorno vacío | media 9 min, desviación 1 | normal, acotada a no menos del 10 % de la media |
| Fallas de pala | cada 480 min en promedio, 45 min de reparación | exponenciales |
| Turno / calentamiento | 720 min / 60 min | — |
| Costos horarios | camión 350 USD/h, pala 900 USD/h | — |

**Los valores son ilustrativos**, elegidos para que el modelo tenga una escala razonable; no vienen de una faena real. Para usarlo en una operación se reemplazan por tiempos medidos (por ejemplo, del sistema de despacho).

Decisiones de modelamiento:

- **Despacho:** cada camión va a la pala con menos camiones esperando o cargando, sin contar las palas en reparación.
- **Fallas:** una reparación espera que termine la carga en curso y después detiene la pala. Las reparaciones y cargas que siguen en curso al cerrar el turno se cuentan hasta ese momento.
- **Indicadores:** "palas cargando" es la fracción del turno (sin la hora de calentamiento) en que las palas están cargando camiones, medida sobre tiempo calendario y no sobre tiempo disponible.
- **Calentamiento:** la primera hora no se cuenta, para no medir el arranque del turno con la flota recién saliendo.
- **Réplicas:** 30 turnos independientes por escenario; los intervalos de confianza usan la t de Student.
- **Números aleatorios comunes:** cada pala, cada camión, el chancador y las fallas tienen su propio generador de números aleatorios. Así, la carga número k de una pala o el viaje número k de un camión duran lo mismo en cualquier tamaño de flota, y la producción de un turno con 13 y con 14 camiones tiene una correlación de 0,99. Por eso las flotas se comparan con la diferencia turno a turno (`comparar_flotas`), que es mucho más precisa que comparar los intervalos de cada una.

**Limitaciones:** un solo destino (chancador), rutas de largo fijo, sin cambios de turno ni colaciones, y fallas que ocurren en tiempo calendario y no por horas de operación. Como se descarta la primera hora, la producción y el costo por tonelada son los de régimen y no incluyen las pérdidas del arranque del turno.

## Correrlo en tu computador

Requiere [uv](https://docs.astral.sh/uv/) y, para la app, [Node.js](https://nodejs.org/) 22.

```bash
uv sync
uv run carguio            # 30 réplicas por flota, unos 10 segundos; guarda tabla, recomendación y gráficos en resultados/
uv run carguio --rapido   # 5 réplicas, para probar
uv run carguio --escenario mi-mina.json   # una mina descargada de la app; deja todo en mi-mina-resultados/
uv run pytest             # las pruebas del modelo de Python

cd interfaz
npm ci
npm test                  # el modelo de la app contra el de Python
npm run dev               # la app en http://localhost:5173
```

Para simular otra operación desde Python:

```python
from carguio import Parametros, comparar_flotas, intervalo, replicar

p = Parametros(n_camiones=10, n_palas=1, capacidad_t=180, acarreo_min=(15.0, 2.0))
df = replicar(p, n=30)
media, semiancho = intervalo(df["produccion_t_h"])
print(f"{media:.0f} ± {semiancho:.0f} t/h")

print(comparar_flotas(p, 10, 11))  # diferencia pareada de producción y costo entre 10 y 11 camiones
```

## Cómo se verifica

Las pruebas del modelo de Python ([`tests/test_modelo.py`](tests/test_modelo.py)) comprueban, entre otras cosas:

- un caso sin azar con un camión, cuyo resultado se calcula a mano, con y sin hora de calentamiento;
- que con las palas saturadas la producción sea su capacidad teórica (±2 %);
- que una reparación que sigue en curso al cerrar el turno se cuente;
- que la misma semilla en flotas parecidas dé turnos muy correlacionados (números aleatorios comunes);
- el intervalo de confianza contra el valor de la t de Student;
- que más camiones no bajen la producción media;
- que un chancador lento pase a ser el cuello de botella;
- que la misma semilla dé exactamente el mismo resultado.

El modelo de la app ([`interfaz/src/modelo/modelo.test.ts`](interfaz/src/modelo/modelo.test.ts)) pasa los mismos casos calculados a mano y, además, se compara con Python en 5 flotas: con 300 turnos cada una, los promedios de producción, utilización de palas y chancador, disponibilidad, esperas y ciclo tienen que caer a menos de 4 errores estándar de los de Python, y su variación de un turno a otro, dentro de ±25 %. Los promedios de Python están en [`referencia-python.json`](interfaz/src/modelo/referencia-python.json) ([`scripts/referencia_web.py`](scripts/referencia_web.py)), y una prueba de Python revisa que sigan al día con el modelo.

Un escenario de prueba, [`tests/datos/mina-norte.json`](tests/datos/mina-norte.json), lo leen las dos versiones: [`tests/test_escenario.py`](tests/test_escenario.py) y [`interfaz/src/mina/mina.test.ts`](interfaz/src/mina/mina.test.ts) comprueban que se lee igual, que las dos barren las mismas flotas y que la línea de comandos lo corre.

Las pruebas del gemelo ([`distrito.test.ts`](interfaz/src/distrito/distrito.test.ts), [`proceso.test.ts`](interfaz/src/proceso/proceso.test.ts) y [`mantencion.test.ts`](interfaz/src/mantencion/mantencion.test.ts)) comprueban, entre otras cosas:

- que cada equipo tenga su lugar en el 3D, que los del proceso salgan en un solo plano y que todos se puedan armar, con sus partes nombradas;
- que al cortar los bancos de los rajos no quede ningún hueco;
- que los camiones no pasen por dentro de un edificio ni por debajo de una correa, y que dos nunca ocupen el mismo lugar;
- que cada variable fuera de rango tenga una causa y se desvíe recién cuando ella empieza;
- que los costos por mes y por sector sumen lo mismo.

[`tests/test_navegador.py`](tests/test_navegador.py) abre la app en Chromium y la recorre como una persona: toca un equipo y ve sus partes, viaja al puerto y vuelve, hace el recorrido, abre un plano, retrocede en el tiempo, va de una orden a la persona que la hace; y en el simulador, corre el turno y el barrido, y arma una mina desde cero, la guarda, la descarga (el JSON es el mismo que lee Python), la compara y la abre desde un enlace.

GitHub Actions corre todo en cada cambio y publica la app en GitHub Pages.

## Estructura

```
src/carguio/
  modelo.py          # el modelo SimPy: palas, camiones, chancador y fallas
  experimento.py     # réplicas, intervalos de confianza, barrido de flota, costos y comparación pareada
  escenario.py       # leer un escenario guardado desde la app (rajo-escenario/1)
  __main__.py        # comando `carguio`: corre el barrido y genera los gráficos
interfaz/            # la app web (React + TypeScript), publicada con GitHub Pages
  src/distrito/      # el gemelo 3D: el terreno, los rajos, las plantas, el puerto, las fichas y el recorrido
    equipos/         # los equipos vistos de cerca, uno por uno
  src/proceso/       # el diagrama, los planos de área, la línea de tiempo y las causas
  src/mantencion/    # el calendario, las personas y los costos
  src/modelo/        # el modelo de la simulación en TypeScript, con sus pruebas
  src/simulador/     # el turno: la bitácora, los controles y el mapa plano (si no hay WebGL)
  src/maqueta/       # la maqueta 3D: terreno, rampa, equipos, planta y las rutas que siguen los camiones
  src/mina/          # «Tu mina»: el formulario, guardar y compartir, y comparar dos escenarios
scripts/             # el relieve y las fotos del 3D, y la referencia de Python para probar el modelo de la app
tests/               # pruebas del modelo de Python y de la app en el navegador
resultados/          # tabla, recomendación y gráficos generados
```

## Créditos

La app usa React, three.js, Observable Plot y la tipografía Inter; la simulación, [SimPy](https://gitlab.com/team-simpy/simpy). Las fotos y el relieve son de Copernicus, y la maqueta del turno toma el estilo de Anatomy ([TERCEROS.md](TERCEROS.md)). El factor de acoplamiento (*match factor*) es el indicador clásico de dimensionamiento de flotas palas–camiones.

Licencia MIT.

