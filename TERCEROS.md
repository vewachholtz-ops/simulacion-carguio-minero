# Código de terceros

## En la app web (interfaz/)

| Paquete | Licencia | Para qué |
|---|---|---|
| [React](https://react.dev/) | MIT | La interfaz |
| [Observable Plot](https://github.com/observablehq/plot) | ISC | Los gráficos |
| [three.js](https://threejs.org/) | MIT | El gemelo y la maqueta 3D |
| [Lucide](https://lucide.dev/) | ISC | Los íconos |
| [d3-dsv](https://github.com/d3/d3-dsv) | ISC | Leer el CSV del barrido |
| [fflate](https://github.com/101arrowz/fflate) | MIT | Armar los Excel que se descargan |
| [Inter](https://github.com/rsms/inter) | SIL Open Font License 1.1 | La tipografía |

El texto completo de cada licencia se publica junto a la app, en `licencias.txt`.

**Anatomy** ([wheresryan22/anatomy](https://github.com/wheresryan22/anatomy), licencia MIT, © 2026 Ryan): la maqueta toma su estilo y los valores de sus tonos claros y oscuros (`interfaz/src/maqueta/papel.ts`). No se copió código; la maqueta está hecha con three.js.

## Los datos del distrito en 3D

Los archivos de `interfaz/public/distrito/` salen de dos fuentes públicas, procesadas con `scripts/relieve.py` (la mina) y `scripts/relieve_puerto.py` (Puerto Coloso):

- **Las fotos:** satélite Sentinel-2 (producto L2A), escenas del 18 de diciembre de 2026 (la mina) y del 6 de diciembre de 2026 (el puerto), descargadas de [Microsoft Planetary Computer](https://planetarycomputer.microsoft.com/dataset/sentinel-2-l2a). Contiene datos modificados de Copernicus Sentinel 2026. ([Términos](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice))
- **El relieve:** cuadros S25W070 y S25W069 (la mina) y S24W071 (el puerto) del modelo de elevación [Copernicus GLO-30](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM). Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

Ni la Unión Europea ni la ESA respaldan este proyecto. Tolva tampoco tiene relación con BHP ni con Minera Escondida.

## En el modelo de Python

[SimPy](https://gitlab.com/team-simpy/simpy) (MIT), NumPy, SciPy, pandas y Matplotlib (BSD).
