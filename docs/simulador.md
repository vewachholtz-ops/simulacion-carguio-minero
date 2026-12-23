# El simulador de carguío por dentro

[Volver al README](../README.md#el-simulador-de-carguío) | [Ver un turno](https://vewachholtz-ops.github.io/simulacion-carguio-minero/#turno) | [Simular tu mina](https://vewachholtz-ops.github.io/simulacion-carguio-minero/#mina)

Una simulación de eventos discretos de las palas, los camiones y el chancador de una mina a rajo abierto. Dice cuánto produce y cuánto cuesta cada tamaño de flota cuando los tiempos varían, se hacen colas y las palas fallan.

- [En la app](#en-la-app)
- [Resultados](#resultados)
- [El modelo](#el-modelo)
- [Usarlo desde Python](#usarlo-desde-python)
- [Cómo se verifica](#cómo-se-verifica)

## En la app

- **Un turno:** el turno en movimiento dentro del rajo Escondida Norte, con la bitácora de las palas y el chancador, y los controles (camiones, palas, fallas, velocidad, otro turno). Cada camión está donde lo pone la simulación en ese minuto: en viaje, en la fila, cargando o vaciando. El camino es uno solo para cualquier mina: con otra distancia o velocidad cambia cuánto se demoran, no por dónde van.
- **Tu mina:** los números de una operación propia, agrupados como se piensan en terreno; la ruta se puede dar como distancia y velocidades. Al lado salen las cuentas directas (el ciclo, lo que mueve un camión, lo máximo que cargan las palas, los camiones para el equilibrio) y si la meta es alcanzable. Nada de lo que escribes sale de tu navegador: la mina se guarda ahí, se comparte con un enlace que la lleva dentro y se descarga como JSON o en Excel.
- **Comparar dos escenarios:** los dos corren los mismos turnos de azar, y la tabla muestra la diferencia con su intervalo de 95 %.
- **Flota:** la producción y el costo por tonelada de cada tamaño de flota. Con la mina de ejemplo muestra la curva de la versión Python y un botón que corre los mismos 6.300 turnos en tu navegador; con tu mina, el barrido alrededor de su equilibrio, la flota de menor costo, la que llega al 95 % del máximo y la que cumple la meta.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="rajo-oscuro.webp">
  <img alt="El turno visto desde arriba: el rajo Escondida Norte con sus bancos, las dos palas cargando en el fondo, los camiones por la rampa, cada uno con un punto de color según lo que hace, y el chancador en el borde" src="rajo-claro.webp" width="100%">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="mina-oscuro.webp">
  <img alt="Tu mina: el formulario con la flota, el carguío, la ruta al chancador, la descarga y las fallas de la mina de ejemplo, y al lado las cuentas que salen de esos números: ciclo de 26,1 min, 505 t/h por camión, hasta 6.242 t/h en las palas y 13,5 camiones para el equilibrio" src="mina-claro.webp" width="100%">
</picture>

## Resultados

Con la mina de ejemplo: 2 palas, camiones de 220 t y un chancador. Los parámetros son ilustrativos ([están más abajo](#el-modelo)).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../resultados/produccion-oscuro.png">
  <img alt="Producción por hora según tamaño de flota: crece casi en línea recta hasta unos 14 camiones y se estabiliza en unas 6.200 t/h cuando las palas se saturan" src="../resultados/produccion-claro.png">
</picture>

| Camiones | Factor de acoplamiento | Producción (t/h) | IC 95 % | % del máximo | Palas cargando (% del turno) | Espera en pala (min) | Costo (USD/t) |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 8 | 0,59 | 3.825 | ± 15 | 61,5 % | 56 % | 1,2 | 1,202 |
| 10 | 0,74 | 4.628 | ± 24 | 74,4 % | 68 % | 2,2 | 1,145 |
| 12 | 0,89 | 5.352 | ± 34 | 86,1 % | 78 % | 3,3 | 1,121 |
| **13** | **0,96** | **5.671** | **± 40** | **91,2 %** | **83 %** | **3,9** | **1,120** |
| **14** | **1,04** | **5.944** | **± 44** | **95,6 %** | **87 %** | **4,7** | **1,127** |
| 15 | 1,11 | 6.134 | ± 47 | 98,6 % | 90 % | 5,9 | 1,149 |
| 16 | 1,18 | 6.205 | ± 48 | 99,8 % | 91 % | 7,6 | 1,193 |
| 18 | 1,33 | 6.215 | ± 48 | 100,0 % | 91 % | 11,8 | 1,303 |
| 20 | 1,48 | 6.216 | ± 48 | 100,0 % | 91 % | 16,0 | 1,416 |

La tabla completa, de 4 a 24 camiones, está en [`resultados/barrido-flota.csv`](../resultados/barrido-flota.csv).

1. **La producción crece casi en línea recta hasta unos 14 camiones y después se estanca en unas 6.200 t/h.** Desde ahí mandan las palas: cargan el 91 % del turno, que es todo el tiempo que no están en reparación.
2. **La fórmula del factor de acoplamiento se queda corta.** El cálculo sin azar dice que la flota está equilibrada con 13,5 camiones. Con tiempos que varían y fallas, 14 camiones logran el 95,6 % del máximo y hacen falta 16 para pasar el 99 %.
3. **La flota más barata no es siempre la que más conviene.** El menor costo está en 13 camiones (1,12 USD/t). Con 14 se mueven **273 ± 6 t/h más (+4,8 %) por 0,8 ± 0,1 centavos más por tonelada (+0,7 %)**. Si el plan minero necesita esas toneladas, conviene 14; si no, 13. Con 12 el costo es casi igual que con 13, pero se mueven 319 t/h menos.
4. **Desde 17 camiones, cada camión extra solo agrega cola.** De 17 a 24 la producción casi no cambia (menos de 0,1 %) y la espera en pala pasa de 10 a 25 minutos por ciclo.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../resultados/costo-oscuro.png">
  <img alt="Costo por tonelada según tamaño de flota: baja hasta un mínimo de 1,12 USD/t con 13 camiones, es casi plano entre 12 y 14 y sube después" src="../resultados/costo-claro.png">
</picture>

**Por qué 300 turnos por flota.** Las fallas hacen que un turno sea muy distinto de otro. Con 30 turnos, el margen de cada flota es de ± 3 %, más que la diferencia de costo entre 12, 13 y 14 camiones, y la flota más barata cambiaba según los turnos que tocaran. Con 300, el margen baja de 1 % y la respuesta se repite.

## El modelo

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

| Parámetro | Valor de ejemplo | Distribución |
|---|---|---|
| Palas / chancadores | 2 / 1 | — |
| Capacidad del camión | 220 t | — |
| Posicionamiento en pala | 0,7 min | fijo |
| Carga | 2,5 – 3,0 – 4,0 min | triangular (mín, moda, máx) |
| Acarreo cargado | media 12 min, desviación 1,5 | normal, acotada a no menos del 10 % de la media |
| Descarga en chancador | 1,0 – 1,2 – 1,6 min | triangular |
| Retorno vacío | media 9 min, desviación 1 | normal, acotada a no menos del 10 % de la media |
| Fallas de pala | cada 480 min en promedio, 45 min de reparación | exponenciales |
| Turno / calentamiento | 720 min / 60 min | — |
| Costos horarios | camión 350 USD/h, pala 900 USD/h | — |

**Los valores son ilustrativos**, elegidos para que el modelo tenga una escala razonable; no vienen de una faena real. Para usarlo en una operación se reemplazan por tiempos medidos (por ejemplo, del sistema de despacho).

**Decisiones de modelamiento:**

- **Despacho:** cada camión va a la pala con menos camiones esperando o cargando, sin contar las palas en reparación.
- **Fallas:** una reparación espera que termine la carga en curso y después detiene la pala. Las reparaciones y cargas que siguen en curso al cerrar el turno se cuentan hasta ese momento.
- **Palas cargando:** es la fracción del turno (sin la hora de calentamiento) en que las palas están cargando camiones, medida sobre tiempo calendario y no sobre tiempo disponible.
- **Calentamiento:** la primera hora no se cuenta, para no medir el arranque del turno con la flota recién saliendo.
- **Turnos:** 300 independientes por flota; los intervalos de confianza usan la t de Student.
- **Números aleatorios comunes:** cada pala, cada camión, el chancador y las fallas tienen su propio generador de azar. Así, la carga número k de una pala o el viaje número k de un camión duran lo mismo en cualquier tamaño de flota, y la producción de un turno con 13 y con 14 camiones tiene una correlación de 0,99. Por eso las flotas se comparan con la diferencia turno a turno, que es mucho más precisa que comparar los intervalos de cada una.

**Limitaciones:** un solo destino (el chancador), rutas de largo fijo, sin cambios de turno ni colaciones, y fallas que ocurren en tiempo calendario y no por horas de operación. Como se descarta la primera hora, la producción y el costo son los de régimen y no incluyen las pérdidas del arranque.

## Usarlo desde Python

```python
from carguio import Parametros, comparar_flotas, intervalo, replicar

p = Parametros(n_camiones=10, n_palas=1, capacidad_t=180, acarreo_min=(15.0, 2.0))
df = replicar(p, n=300)
media, semiancho = intervalo(df["produccion_t_h"])
print(f"{media:.0f} ± {semiancho:.0f} t/h")

print(comparar_flotas(p, 10, 11))  # diferencia de producción y costo entre 10 y 11 camiones, turno a turno
```

Un escenario descargado de la app corre igual desde la terminal: `uv run carguio --escenario mi-mina.json`.

## Cómo se verifica

Las pruebas del modelo de Python ([`tests/test_modelo.py`](../tests/test_modelo.py)) comprueban, entre otras cosas:

- un caso sin azar con un camión, cuyo resultado se calcula a mano, con y sin hora de calentamiento;
- que con las palas saturadas la producción sea su capacidad teórica (± 2 %);
- que una reparación que sigue en curso al cerrar el turno se cuente;
- que la misma semilla en flotas parecidas dé turnos muy correlacionados;
- el intervalo de confianza contra el valor de la t de Student;
- que más camiones no bajen la producción media;
- que un chancador lento pase a ser el cuello de botella;
- que la misma semilla dé exactamente el mismo resultado.

El modelo de la app ([`interfaz/src/modelo/`](../interfaz/src/modelo/)) es el mismo, escrito otra vez en TypeScript. Las dos versiones usan generadores de azar distintos, así que no dan los mismos turnos: dan los mismos promedios y la misma variación. Sus pruebas ([`modelo.test.ts`](../interfaz/src/modelo/modelo.test.ts)) repiten los casos calculados a mano y lo comparan con Python en 5 flotas: con 300 turnos cada una, la producción, la utilización, la disponibilidad, las esperas y el ciclo tienen que caer a menos de 4 errores estándar de los de Python, y su variación de un turno a otro, dentro de ± 25 %. Los promedios de Python están en [`referencia-python.json`](../interfaz/src/modelo/referencia-python.json), y una prueba revisa que sigan al día con el modelo.

Un escenario de prueba, [`tests/datos/mina-norte.json`](../tests/datos/mina-norte.json), lo leen las dos versiones: [`tests/test_escenario.py`](../tests/test_escenario.py) y [`interfaz/src/mina/mina.test.ts`](../interfaz/src/mina/mina.test.ts) comprueban que se lee igual, que las dos barren las mismas flotas y que la línea de comandos lo corre.
