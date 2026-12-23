"""El relieve real de un distrito minero para la vista 3D de la app (interfaz/public/distrito/).

Junta dos fuentes públicas y gratuitas, en una grilla en metros alrededor del centro del encuadre que fija
interfaz/src/distrito/lugares.json:

- el modelo de elevación Copernicus GLO-30 (un GeoTIFF por grado, tomado entre 2011 y 2015);
- una foto del satélite Sentinel-2 (10 m por píxel), recortada justo al encuadre.

Y escribe:

- alturas.bin: la grilla de alturas de la malla 3D (uint16, décimas de metro sobre la cota mínima);
- rajos.bin: cada rajo en una grilla tres veces más fina;
- color.webp: la foto, con la exposición ajustada para la escena;
- normales.webp: la normal del terreno en cada punto (espacio del objeto), para iluminarlo con cualquier sol;
- entorno.bin, entorno.webp y entorno-normales.webp: el desierto alrededor del encuadre, más grueso. Su
  forma es la real; su color se estima desde la foto, porque la foto no llega hasta allá;
- miniaturas/<sector>.webp: el recorte de cada sector para su tarjeta;
- relieve.json: el encuadre, la escala de las alturas y la exageración vertical.

La mina cambió desde que se tomó el relieve. Los rajos se rehacen desde la foto: su borde, el camino por donde
bajan los camiones y la dirección de sus bancos dicen la forma; la profundidad sale de suponer que el camino
baja parejo. El tranque sube hasta su orilla de hoy.

Uso, con los .tif de los grados que cubren el distrito y sus alrededores (S25 W070 y S25 W069 para
Escondida), bajados de
https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_S25_00_W070_00_DEM/ , y la foto en una
o más franjas de norte a sur (la de Escondida es del 18 de diciembre de 2026: bandas B04, B03 y B02 de
Sentinel-2 L2A, con la reflectancia de 0 a 0,6 llevada a 0-255, desde planetarycomputer.microsoft.com):

    uv run --with rasterio python scripts/relieve.py W070.tif W069.tif --foto norte.png sur.png

Relieve: produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH
2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
Foto: contains modified Copernicus Sentinel data 2026.
"""

from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

import numpy as np
import rasterio
from matplotlib.path import Path as Contorno
from PIL import Image, ImageDraw, ImageFilter
from rasterio.merge import merge
from scipy import ndimage, sparse
from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree

RAIZ = Path(__file__).resolve().parents[1]
LUGARES = RAIZ / "interfaz" / "src" / "distrito" / "lugares.json"
SALIDA = RAIZ / "interfaz" / "public" / "distrito"

M_POR_GRADO_LAT = 110_574.0
M_POR_GRADO_LON_ECUADOR = 111_320.0

# El sol cuando se tomó la foto (18 de diciembre de 2026, 14:37 UTC): hacia el este, arriba y hacia el sur.
SOL_FOTO = np.array([0.4436, 0.8957, 0.031])
# Hasta dónde llega el entorno, en metros desde el centro. Más allá, la bruma de la escena ya lo tapa todo.
ENTORNO = {"oeste": 45_000.0, "este": 45_000.0, "norte": 34_000.0, "sur": 45_000.0}


class Encuadre:
    """La grilla local: x hacia el este, z hacia el sur, en metros desde el centro."""

    def __init__(self, lat: float, lon: float, mitad_x: float, mitad_z: float):
        self.lat0 = lat
        self.lon0 = lon
        self.mitad_x = mitad_x
        self.mitad_z = mitad_z
        self.m_lon = M_POR_GRADO_LON_ECUADOR * math.cos(math.radians(lat))

    def latlon(self, x: np.ndarray, z: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        return self.lat0 - z / M_POR_GRADO_LAT, self.lon0 + x / self.m_lon

    def xz(self, lon: float, lat: float) -> tuple[float, float]:
        return (lon - self.lon0) * self.m_lon, (self.lat0 - lat) * M_POR_GRADO_LAT

    def limites(self, margen_m: float = 300) -> tuple[float, float, float, float]:
        """Oeste, sur, este y norte en grados, con un margen para interpolar en los bordes."""
        mx = self.mitad_x + margen_m
        mz = self.mitad_z + margen_m
        return (
            self.lon0 - mx / self.m_lon,
            self.lat0 - mz / M_POR_GRADO_LAT,
            self.lon0 + mx / self.m_lon,
            self.lat0 + mz / M_POR_GRADO_LAT,
        )

    def pixeles(self, lado_largo: int) -> tuple[int, int]:
        """Columnas y filas de una grilla de paso parejo cuyo lado largo tiene `lado_largo` puntos."""
        if self.mitad_x >= self.mitad_z:
            return lado_largo, round((lado_largo - 1) * self.mitad_z / self.mitad_x) + 1
        return round((lado_largo - 1) * self.mitad_x / self.mitad_z) + 1, lado_largo

    def paso(self, nx: int) -> float:
        return 2 * self.mitad_x / (nx - 1)


def leer_dem(rutas: list[Path], e: Encuadre):
    """El relieve en grados: el encuadre y su entorno, hasta donde lleguen los archivos, pegados en uno."""
    archivos = [rasterio.open(r) for r in rutas]
    t = archivos[0].transform

    def en_la_grilla(valor: float, origen: float, paso: float) -> float:
        # los bordes caen entre dos píxeles: así las alturas se copian tal cual, sin correrse
        return origen + round((valor - origen) / paso) * paso

    limites = (
        max(min(f.bounds.left for f in archivos), e.lon0 - (ENTORNO["oeste"] + 500) / e.m_lon),
        max(min(f.bounds.bottom for f in archivos), e.lat0 - (ENTORNO["sur"] + 500) / M_POR_GRADO_LAT),
        min(max(f.bounds.right for f in archivos), e.lon0 + (ENTORNO["este"] + 500) / e.m_lon),
        min(max(f.bounds.top for f in archivos), e.lat0 + (ENTORNO["norte"] + 500) / M_POR_GRADO_LAT),
    )
    limites = [en_la_grilla(v, (t.c, t.f)[k % 2], (t.a, t.e)[k % 2]) for k, v in enumerate(limites)]
    pegado, transformada = merge(archivos, bounds=limites, nodata=np.nan, dtype="float32")
    for f in archivos:
        f.close()
    dem = pegado[0]
    if np.isnan(dem).any():
        dem = np.where(np.isnan(dem), np.nanmedian(dem), dem)
    return dem, transformada


def muestrear(dem: np.ndarray, transformada, e: Encuadre, nx: int, nz: int, orden: int = 3) -> np.ndarray:
    """Alturas en una grilla de nz filas por nx columnas que cubre el encuadre (fila 0 = norte)."""
    return en_puntos(
        dem,
        transformada,
        e,
        np.linspace(-e.mitad_x, e.mitad_x, nx),
        np.linspace(-e.mitad_z, e.mitad_z, nz),
        orden,
    )


def en_puntos(dem, transformada, e: Encuadre, xs: np.ndarray, zs: np.ndarray, orden: int = 3) -> np.ndarray:
    """Alturas en el cruce de cada x con cada z (en metros desde el centro)."""
    x, z = np.meshgrid(xs, zs)
    lat, lon = e.latlon(x, z)
    col = (lon - transformada.c) / transformada.a - 0.5
    fila = (lat - transformada.f) / transformada.e - 0.5
    return ndimage.map_coordinates(dem, [fila, col], order=orden, mode="nearest").astype(np.float32)


def suave(a: float, b: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mascara(poligono: list, e: Encuadre, nx: int, nz: int, desenfoque_m: float) -> np.ndarray:
    """Un polígono de lugares.json como máscara suave, de 0 a 1."""
    escala = 1 / e.paso(nx)
    img = Image.new("L", (nx, nz), 0)
    puntos = [
        ((x + e.mitad_x) * escala, (z + e.mitad_z) * escala)
        for x, z in (e.xz(lon, lat) for lon, lat in poligono)
    ]
    ImageDraw.Draw(img).polygon(puntos, fill=255)
    if desenfoque_m > 0:
        img = img.filter(ImageFilter.GaussianBlur(desenfoque_m * escala))
    return np.asarray(img, dtype=np.float32) / 255


def a_metros(puntos: list, e: Encuadre) -> np.ndarray:
    return np.array([e.xz(lon, lat) for lon, lat in puntos], dtype=float)


def recorrer(eje: np.ndarray, paso: float) -> tuple[np.ndarray, np.ndarray]:
    """Una línea quebrada, en metros, con un punto cada `paso`; y cuánto se lleva andado en cada uno."""
    tramos = np.hypot(*np.diff(eje, axis=0).T)
    andado = np.concatenate([[0], np.cumsum(tramos)])
    s = np.linspace(0, andado[-1], max(2, round(andado[-1] / paso) + 1))
    return np.stack([np.interp(s, andado, eje[:, 0]), np.interp(s, andado, eje[:, 1])], axis=1), s


def lineas(lum: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Hacia dónde corren las líneas de la foto (los bancos, los bordes de botaderos) y qué tan claras son."""
    f = np.log(np.maximum(lum, 0.03))
    f -= ndimage.gaussian_filter(f, 7)
    gz, gx = ndimage.gaussian_filter(f, 1, order=(1, 0)), ndimage.gaussian_filter(f, 1, order=(0, 1))
    xx, xz, zz = (ndimage.gaussian_filter(v, 4) for v in (gx * gx, gx * gz, gz * gz))
    traza = xx + zz
    claridad = np.sqrt((xx - zz) ** 2 + 4 * xz**2) / (traza + 1e-9)
    claridad *= np.clip(traza / np.percentile(traza, 60), 0, 1)
    # el gradiente cruza las líneas: ellas corren a 90 grados
    return 0.5 * np.arctan2(2 * xz, xx - zz) + math.pi / 2, np.clip(claridad, 0, 1)


def seguir_la_foto(h: np.ndarray, lum: np.ndarray, e: Encuadre, lugares: dict) -> np.ndarray:
    """El relieve de la mina, puesto de acuerdo con la foto.

    Un banco es una línea de altura pareja, y la foto muestra los bancos. Se busca la superficie que cambia lo
    menos posible a lo largo de esas líneas y que pasa por lo que se sabe: el terreno de afuera, el camino de
    cada rajo (que baja parejo desde el borde) y el fondo. En los rajos la forma vieja no cuenta; en los
    botaderos pesa, y las líneas solo la corrigen.
    """
    nz, nx = h.shape
    paso = e.paso(nx)
    esquina = np.array([e.mitad_x, e.mitad_z])
    sal = h.copy()

    def a_px(puntos: list) -> np.ndarray:
        return (a_metros(puntos, e) + esquina) / paso

    for zona in lugares["zonasDeMina"]:
        esquinas = np.clip(np.round(a_px(zona["esquinas"])).astype(int), 0, [nx, nz])
        (x0, z0), (x1, z1) = esquinas.min(0), esquinas.max(0)
        ancho, alto = x1 - x0, z1 - z0
        antes = sal[z0:z1, x0:x1].astype(np.float64)
        malla_z, malla_x = np.mgrid[z0:z1, x0:x1] + 0.5
        adentro = np.stack([malla_x.ravel(), malla_z.ravel()], axis=1)

        def en(poligono: list, adentro=adentro, forma=(alto, ancho)) -> np.ndarray:
            return Contorno(a_px(poligono)).contains_points(adentro).reshape(forma)

        # cuánto pesa el relieve viejo, qué puntos están fijos y a qué cota
        viejo = np.full((alto, ancho), 0.3)
        for v in zona["cambiaron"]:
            viejo[en(v["poligono"])] = v["peso"]
        fijo = np.zeros((alto, ancho), dtype=bool)
        fijo[[0, -1]] = fijo[:, [0, -1]] = True
        cotas = antes.copy()
        fuerza = np.ones((alto, ancho))
        for rajo in (a for a in lugares["areas"] if a["tipo"] == "rajo" and a["nombre"] in zona["rajos"]):
            m = en(rajo["poligono"])
            viejo[m] = 0
            centro = a_px([rajo["centro"]])[0]
            # con más fuerza hacia el fondo, las paredes quedan de pendiente pareja
            fuerza[m] = 60 / np.maximum(np.hypot(malla_x - centro[0], malla_z - centro[1])[m], 12)
            eje, andado = recorrer(a_metros(rajo["camino"], e), paso / 2)
            i, j = ((eje + esquina) / paso).round().astype(int).T
            baja = h[j[0], i[0]] - rajo["pendiente"] * andado
            cotas[j - z0, i - x0] = baja
            fijo[j - z0, i - x0] = True
            for piso in rajo["pisos"]:
                m = en(piso["poligono"])
                cotas[m] = baja[-1] - piso["baja"]
                fijo[m] = True

        # mínimos cuadrados: en cada celda, el cambio a lo largo de la línea y, con menos peso, en general
        angulo, claridad = lineas(lum[z0:z1, x0:x1])
        n = np.arange(alto * ancho).reshape(alto, ancho)
        celdas = [n[:-1, :-1].ravel(), n[:-1, 1:].ravel(), n[1:, :-1].ravel(), n[1:, 1:].ravel()]
        fila, col = np.tile(np.arange(len(celdas[0])), 4), np.concatenate(celdas)

        def matriz(*pesos, fila=fila, col=col, total=n.size) -> sparse.csr_matrix:
            return sparse.csr_matrix((np.concatenate(pesos), (fila, col)), shape=(len(pesos[0]), total))

        def media(v: np.ndarray) -> np.ndarray:
            return (v[:-1, :-1] + v[1:, 1:] + v[1:, :-1] + v[:-1, 1:]).ravel() / 4

        giro = 0.5 * np.arctan2(media(np.sin(2 * angulo)), media(np.cos(2 * angulo)))
        tx, tz = np.cos(giro), np.sin(giro)
        k = np.sqrt(media(fuerza))
        a_lo_largo = k * math.sqrt(60) * media(claridad) / 2
        partes = [
            matriz(
                a_lo_largo * (-tx - tz),
                a_lo_largo * (tx - tz),
                a_lo_largo * (-tx + tz),
                a_lo_largo * (tx + tz),
            )
        ]
        q, o = k * math.sqrt(0.5), k * 0
        partes += [matriz(-q, q, o, o), matriz(o, o, -q, q), matriz(-q, o, q, o), matriz(o, -q, o, q)]
        a = (sum(p.T @ p for p in partes) + sparse.diags(viejo.ravel())).tocsr()
        libres, fijos = np.flatnonzero(~fijo.ravel()), np.flatnonzero(fijo.ravel())
        a = a[libres]
        lado_derecho = (viejo * antes).ravel()[libres] - a[:, fijos] @ cotas.ravel()[fijos]
        nuevo = cotas.ravel()
        nuevo[libres] = spsolve(a[:, libres].tocsc(), lado_derecho, permc_spec="MMD_AT_PLUS_A")
        sal[z0:z1, x0:x1] = nuevo.reshape(alto, ancho)
    return sal


def levantar(h: np.ndarray, e: Encuadre, plataformas: list[dict]) -> np.ndarray:
    """Las pilas y los acopios planos que se armaron después de tomado el relieve."""
    nz, nx = h.shape
    for p in plataformas:
        h = h + p["alto"] * mascara(p["poligono"], e, nx, nz, 8)
    return h


def muros(h: np.ndarray, e: Encuadre, lugares: dict) -> np.ndarray:
    """El muro del tranque: la cresta, un poco sobre los relaves, y su talud hacia afuera."""
    nz, nx = h.shape
    paso = e.paso(nx)
    por_tipo = {a["tipo"]: a for a in lugares["areas"]}
    relaves = mascara(por_tipo["relave"]["poligono"], e, nx, nz, 0) > 0.5
    x, z = np.meshgrid(np.arange(nx) * paso - e.mitad_x, np.arange(nz) * paso - e.mitad_z)
    for m in lugares["muros"]:
        eje, _ = recorrer(a_metros(m["cresta"], e), paso)
        cerca = (np.abs(x - eje[:, 0].mean()) < 2500) & (np.abs(z - eje[:, 1].mean()) < 2500)
        dist = np.full(h.shape, np.inf)
        dist[cerca] = cKDTree(eje).query(np.stack([x[cerca], z[cerca]], axis=1))[0]
        i, j = ((eje + np.array([e.mitad_x, e.mitad_z])) / paso).round().astype(int).T
        cresta = float(np.percentile(h[j.clip(0, nz - 1), i.clip(0, nx - 1)], 80)) + m["alto"]
        afuera = ~relaves & (dist < m["ancho"])
        h = np.where(afuera, np.maximum(h, cresta - np.maximum(dist - 14, 0) * m["talud"]), h)
        h = np.where(relaves & (dist < 14), cresta, h)
    return h


def tallar_caminos(h: np.ndarray, e: Encuadre, lugares: dict) -> tuple[np.ndarray, list[dict]]:
    """Cada camino, como una calzada en el terreno: pareja, de 34 m de ancho y hasta 10 % de pendiente."""
    nz, nx = h.shape
    paso = e.paso(nx)
    sal = h.copy()
    perfiles = []
    tallados: list[np.ndarray] = []
    pisos = {d["nombre"]: e.xz(d["lon"], d["lat"]) for d in lugares["nivelar"]}
    for d in (i for i in lugares["instalaciones"] if i["tipo"] == "camino"):
        eje, andado = recorrer(a_metros(d["puntos"], e), 6)
        # las esquinas del trazado, redondeadas
        eje = np.stack([ndimage.gaussian_filter1d(eje[:, k], 2.2, mode="nearest") for k in (0, 1)], axis=1)
        en_px = (eje + np.array([e.mitad_x, e.mitad_z])) / paso
        z = ndimage.map_coordinates(sal, [en_px[:, 1], en_px[:, 0]], order=1, mode="nearest")
        z = ndimage.gaussian_filter1d(z, 6, mode="nearest")
        # donde se junta con otro ya tallado, va a la misma cota: los dos empalman sin escalón
        junto = np.zeros(len(z), dtype=bool)
        if tallados:
            previo = np.concatenate(tallados)
            dist, cual = cKDTree(previo[:, :2]).query(eje)
            junto = dist < 17
            z[junto] = previo[cual[junto], 2]
        # las puntas llegan al piso de su equipo: así no queda un cerro de tierra entre el camino y la losa
        quietos = junto.copy()
        for i, codigo in ((0, d["descarga"]), (-1, d["carga"])):
            if codigo in pisos and not junto[i]:
                x, y = pisos[codigo]
                fila, columna = (y + e.mitad_z) / paso, (x + e.mitad_x) / paso
                z[i] = ndimage.map_coordinates(h, [[fila], [columna]], order=1, mode="nearest")[0]
                quietos[i] = True
        fija = z[quietos]
        tope = 0.10 * (andado[1] - andado[0])
        for _ in range(4000):
            salto = np.diff(z)
            exceso = salto - np.clip(salto, -tope, tope)
            if np.abs(exceso).max() < 0.01:
                break
            z[:-1] += exceso / 2
            z[1:] -= exceso / 2
            z[quietos] = fija
        tallados.append(np.column_stack([eje, z]))
        # el terreno a menos de 17 m del eje toma su cota; hasta los 40 m, un talud
        (x0, z0), (x1, z1) = np.floor(en_px.min(0) - 6).astype(int), np.ceil(en_px.max(0) + 6).astype(int)
        gz, gx = np.mgrid[max(z0, 0) : min(z1, nz), max(x0, 0) : min(x1, nx)]
        dist, cual = cKDTree(en_px).query(np.stack([gx.ravel(), gz.ravel()], axis=1), distance_upper_bound=6)
        cerca = np.isfinite(dist)
        fi, co = gz.ravel()[cerca], gx.ravel()[cerca]
        w = 1 - suave(17, 40, dist[cerca] * paso)
        sal[fi, co] = sal[fi, co] * (1 - w) + z[cual[cerca]] * w
        perfiles.append(
            {
                "sector": d["sector"],
                "camiones": d["camiones"],
                "descarga": d["descarga"],
                "carga": d["carga"],
                "puntos": [[round(float(v), 1) for v in p] for p in np.column_stack([eje, z])[::2]],
            }
        )
    return sal, perfiles


def rellenar_tranque(h: np.ndarray, e: Encuadre, areas: list[dict]) -> np.ndarray:
    """Sube el tranque de relaves a su nivel en la foto: lo dice la orilla de hoy sobre el terreno de antes.

    Entre la orilla y la laguna de aguas claras (lo más bajo) la superficie se interpola pareja.
    """
    por_tipo = {a["tipo"]: a for a in areas}
    if "relave" not in por_tipo or "agua" not in por_tipo:
        return h
    nz, nx = h.shape
    paso = e.paso(nx)

    def orilla(poligono: list) -> np.ndarray:
        pts = np.array([e.xz(lon, lat) for lon, lat in poligono])
        tramos = []
        for p, q in zip(pts, np.roll(pts, -1, axis=0), strict=True):
            t = np.linspace(0, 1, max(2, int(np.hypot(*(q - p)) / 60)), endpoint=False)[:, None]
            tramos.append(p + (q - p) * t)
        return np.concatenate(tramos)

    def cota(pts: np.ndarray) -> np.ndarray:
        filas, columnas = (pts[:, 1] + e.mitad_z) / paso, (pts[:, 0] + e.mitad_x) / paso
        return ndimage.map_coordinates(h, [filas, columnas], order=1, mode="nearest")

    borde, agua = orilla(por_tipo["relave"]["poligono"]), orilla(por_tipo["agua"]["poligono"])
    # donde el encuadre corta el tranque no hay orilla
    borde = borde[borde[:, 1] < e.mitad_z - 120]
    nivel = float(np.percentile(cota(agua[agua[:, 1] < np.median(agua[:, 1])]), 50))
    alto = np.maximum(ndimage.uniform_filter1d(cota(borde), 9, mode="nearest"), nivel + 1)

    m = mascara(por_tipo["relave"]["poligono"], e, nx, nz, 0) > 0.5
    fi, co = np.nonzero(m)
    donde = np.stack([co * paso - e.mitad_x, fi * paso - e.mitad_z], axis=1)
    puntos = np.concatenate([borde, agua])
    cotas = np.concatenate([alto, np.full(len(agua), nivel)])
    valores = LinearNDInterpolator(puntos, cotas)(donde)
    cercano = NearestNDInterpolator(puntos, cotas)(donde)
    lleno = h.copy()
    lleno[fi, co] = np.where(np.isnan(valores), cercano, valores)
    laguna = mascara(por_tipo["agua"]["poligono"], e, nx, nz, 0) > 0.5
    lleno[laguna] = nivel
    liso = ndimage.gaussian_filter(lleno, 60 / paso)
    dentro = ndimage.binary_erosion(m, iterations=max(1, round(120 / paso))) & ~laguna
    lleno[dentro] = liso[dentro]
    return lleno


def alisar(h: np.ndarray, e: Encuadre, explanadas: list[dict]) -> np.ndarray:
    """El suelo de las plantas sin los bultos de los edificios, que el relieve satelital ve como cerritos."""
    nz, nx = h.shape
    paso = e.paso(nx)
    x, z = np.meshgrid(np.arange(nx) * paso - e.mitad_x, np.arange(nz) * paso - e.mitad_z)
    liso = ndimage.gaussian_filter(h, 95 / paso)
    sal = h.copy()
    for d in explanadas:
        cx, cz = e.xz(d["lon"], d["lat"])
        w = 1 - suave(d["radioM"] * 0.6, d["radioM"], np.hypot(x - cx, z - cz))
        sal = sal * (1 - w) + liso * w
    return sal


def nivelar(h: np.ndarray, e: Encuadre, lugares: dict) -> np.ndarray:
    """El suelo de cada equipo, plano: un rectángulo a una sola cota que se funde con el terreno de alrededor.

    Donde dos se tocan, cada uno manda en lo suyo y entre medio queda un talud.
    """
    nz, nx = h.shape
    paso = e.paso(nx)
    suma = np.zeros_like(h, dtype=np.float64)
    pesos = np.zeros_like(suma)
    resto = np.ones_like(suma)
    for d in lugares["nivelar"]:
        cx, cz = e.xz(d["lon"], d["lat"])
        alcance = math.hypot(d["largo"], d["ancho"]) / 2 + d["borde"]
        i0, i1 = (int(np.clip((cx + s * alcance + e.mitad_x) / paso, 0, nx - 1)) for s in (-1, 1))
        j0, j1 = (int(np.clip((cz + s * alcance + e.mitad_z) / paso, 0, nz - 1)) for s in (-1, 1))
        z, x = np.mgrid[j0 : j1 + 1, i0 : i1 + 1] * paso
        x, z = x - e.mitad_x - cx, z - e.mitad_z - cz
        giro = math.radians(d["giro"])
        u = np.abs(x * math.cos(giro) - z * math.sin(giro)) - d["largo"] / 2
        v = np.abs(x * math.sin(giro) + z * math.cos(giro)) - d["ancho"] / 2
        dist = np.hypot(np.maximum(u, 0), np.maximum(v, 0))
        zona = np.s_[j0 : j1 + 1, i0 : i1 + 1]
        cota = d.get("cota", float(np.median(h[zona][dist == 0])))
        w = 1 - suave(0, d["borde"], dist)
        k = w / (dist + 0.5) ** 2
        suma[zona] += cota * k
        pesos[zona] += k
        resto[zona] *= 1 - w
    return np.where(pesos > 0, h * resto + suma / np.maximum(pesos, 1e-12) * (1 - resto), h).astype(h.dtype)


def poner_al_dia(h: np.ndarray, lum: np.ndarray, e: Encuadre, lugares: dict) -> tuple[np.ndarray, list[dict]]:
    """El relieve de 2011-2015 con lo que la foto muestra que cambió, y los caminos tallados."""
    h = alisar(h, e, lugares["explanadas"])
    h = seguir_la_foto(h, lum, e, lugares)
    h = muros(rellenar_tranque(h, e, lugares["areas"]), e, lugares)
    h = levantar(h, e, lugares["plataformas"])
    h = nivelar(h, e, lugares)
    return tallar_caminos(h, e, lugares)


def normales(h: np.ndarray, paso_m: float, exageracion: float = 1.0) -> np.ndarray:
    """La normal unitaria del terreno: x hacia el este, y hacia arriba, z hacia el sur."""
    gz, gx = np.gradient(h * exageracion, paso_m)
    n = np.stack([-gx, np.ones_like(h), -gz], axis=-1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def codificar(n: np.ndarray) -> np.ndarray:
    return np.clip((n * 0.5 + 0.5) * 255 + 0.5, 0, 255).astype(np.uint8)


def leer_foto(rutas: list[Path]) -> np.ndarray:
    franjas = [np.asarray(Image.open(r).convert("RGB"), dtype=np.float32) for r in rutas]
    return np.concatenate(franjas, axis=0) / 255


def limpiar_mina(foto: np.ndarray, h_viejo: np.ndarray, e: Encuadre, zonas: list[dict]) -> np.ndarray:
    """Quita de la mina las manchas que deja la corrección topográfica del producto L2A.

    Ese producto aclara las laderas que el sol da de costado, según un relieve de hace más de diez años. En
    los cerros funciona; en un rajo que cambió de forma deja manchas blancas donde estaban las paredes viejas.
    Se deshace con la misma fórmula: directa por el coseno del ángulo del sol, más una parte difusa.
    """
    nz, nx = h_viejo.shape
    paso = e.paso(nx)
    liso = ndimage.gaussian_filter(h_viejo, 30 / paso)
    n = normales(liso, paso)
    coseno = n @ SOL_FOTO
    difusa = 0.3 * SOL_FOTO[1]
    factor = np.clip((coseno + difusa) / (SOL_FOTO[1] + difusa), 0.35, 1.15)
    m = np.maximum.reduce([mascara(z["poligono"], e, nx, nz, 150) for z in zonas])
    return foto * (1 + (factor - 1) * m)[..., None]


def revelar(foto: np.ndarray) -> np.ndarray:
    """La exposición de la foto para la escena: algo más clara, con luces contenidas y color natural."""
    pesos = np.array([0.3, 0.55, 0.15], dtype=np.float32)
    lum = foto @ pesos
    # una curva que aclara los tonos medios y dobla antes del blanco
    clara = 1.32 * lum / (1 + 0.55 * np.maximum(lum - 0.35, 0) ** 1.2)
    clara = np.clip(clara + 0.12 * (clara - 0.5), 0.02, 0.96)
    color = foto * (clara / np.maximum(lum, 1e-3))[..., None]
    gris = color @ pesos
    return np.clip(gris[..., None] + (color - gris[..., None]) * 0.86, 0, 1)


def luz_del_cielo(h: np.ndarray, paso: float) -> np.ndarray:
    """Cuánto cielo ve cada punto, a tres escalas: el fondo de un rajo o de una quebrada recibe menos luz."""
    hundido = sum(
        fuerza * np.clip((ndimage.gaussian_filter(h, radio / paso) - h) / escala, -0.35, 1)
        for radio, escala, fuerza in ((60, 25, 0.10), (220, 80, 0.16), (800, 260, 0.26))
    )
    return np.clip(1 - hundido, 0.5, 1.1)


def dar_hondura(foto: np.ndarray, h: np.ndarray, e: Encuadre, areas: list[dict]) -> np.ndarray:
    """La luz del cielo sobre la foto y, en los rajos, más contraste entre un banco y el siguiente."""
    nz, nx = h.shape
    paso = e.paso(nx)
    m = np.maximum.reduce([mascara(a["poligono"], e, nx, nz, 90) for a in areas if a["tipo"] == "rajo"])
    lum = foto @ np.array([0.3, 0.55, 0.15], dtype=np.float32)
    detalle = lum - ndimage.gaussian_filter(lum, 5)
    contraste = np.clip(1 + m * detalle * 1.5 / np.maximum(lum, 0.1), 0.45, 1.6)
    return np.clip(foto * (luz_del_cielo(h, paso) * contraste)[..., None], 0, 1)


def ampliar(foto: np.ndarray, nx: int, nz: int) -> np.ndarray:
    """La foto al tamaño de la textura, con un enfoque suave."""
    img = Image.fromarray((foto * 255 + 0.5).astype(np.uint8)).resize((nx, nz), Image.Resampling.LANCZOS)
    return np.asarray(img.filter(ImageFilter.UnsharpMask(radius=1.6, percent=70, threshold=2)))


def textura_fina(foto: np.ndarray, nx: int, nz: int) -> np.ndarray:
    """Un relieve de pocos metros sacado de los claros y oscuros de la foto: quebradas y huellas que la grilla
    de 30 m no alcanza a tener. No es una medida: solo le da grano a la luz."""
    lum = np.log(np.maximum(foto @ np.array([0.3, 0.55, 0.15], dtype=np.float32), 0.02))
    banda = ndimage.gaussian_filter(lum, 0.8) - ndimage.gaussian_filter(lum, 5)
    banda = np.clip(banda, -0.25, 0.25) * 16
    return np.asarray(Image.fromarray(banda.astype(np.float32)).resize((nx, nz), Image.Resampling.BICUBIC))


def rasgos(h: np.ndarray, paso_m: float) -> np.ndarray:
    """Lo que explica el color del suelo lejos de la mina: la altura, la pendiente y si es loma o quebrada."""
    liso = ndimage.gaussian_filter(h, 90 / paso_m)
    pend = np.hypot(*np.gradient(liso, paso_m))
    lomo = (liso - ndimage.gaussian_filter(h, 450 / paso_m)) / 60
    # más abajo o más arriba de lo que la foto muestra, el color del borde
    alto = np.clip((liso - 3000) / 400, -0.25, 1.9)
    unos = np.ones_like(h)
    return np.stack([unos, alto, alto**2, pend, pend**2, lomo, alto * pend], axis=-1)


def ejes_entorno(e: Encuadre, paso_m: float) -> tuple[np.ndarray, np.ndarray, tuple, tuple]:
    """Las columnas y filas de la malla del entorno, y en cuáles empieza y termina el encuadre: sus líneas
    caen justo en la grilla."""

    def eje(antes: float, mitad: float, despues: float) -> tuple[np.ndarray, tuple[int, int]]:
        tramos = [
            np.linspace(a, b, round((b - a) / paso_m) + 1)
            for a, b in ((-antes, -mitad), (-mitad, mitad), (mitad, despues))
        ]
        desde = len(tramos[0]) - 1
        hasta = desde + len(tramos[1]) - 1
        return np.concatenate([tramos[0][:-1], tramos[1][:-1], tramos[2]]), (desde, hasta)

    xs, columnas = eje(ENTORNO["oeste"], e.mitad_x, ENTORNO["este"])
    zs, filas = eje(ENTORNO["norte"], e.mitad_z, ENTORNO["sur"])
    return xs, zs, columnas, filas


def color_entorno(
    foto: np.ndarray, h_foto: np.ndarray, paso_foto: float, h: np.ndarray, paso: float, caja: tuple
) -> np.ndarray:
    """El color del desierto más allá de la foto: se ajusta con los cerros que la foto sí muestra y, junto al
    borde, sigue el tono que la foto trae ahí."""
    k = 8
    chica = ndimage.uniform_filter(foto, (k, k, 1))[::k, ::k]
    f_foto = rasgos(ndimage.zoom(h_foto, 1 / k, order=1)[: chica.shape[0], : chica.shape[1]], paso_foto * k)
    chica = chica[: f_foto.shape[0], : f_foto.shape[1]]
    # solo suelo natural: ni la mina ni el tranque (muy claros o poco rojizos)
    natural = (chica[..., 0] / np.maximum(chica[..., 2], 1e-3) > 1.35) & (chica.mean(-1) < 0.62)
    coef, *_ = np.linalg.lstsq(f_foto[natural], chica[natural], rcond=None)
    estimado = rasgos(h, paso) @ coef
    lo, hi = np.percentile(chica[natural], [2, 98], axis=0)
    estimado = np.clip(estimado, lo, hi)

    # lo que la foto se aparta del ajuste en el borde se arrastra hacia afuera, cada vez menos
    c0, c1, f0, f1 = caja
    dentro = np.zeros(h.shape, dtype=bool)
    dentro[f0:f1, c0:c1] = True
    reducida = np.asarray(
        Image.fromarray((foto * 255).astype(np.uint8)).resize((c1 - c0, f1 - f0), Image.Resampling.BOX),
        dtype=np.float32,
    )
    resto = np.zeros((*h.shape, 3), dtype=np.float32)
    resto[f0:f1, c0:c1] = np.clip(reducida / 255 - estimado[f0:f1, c0:c1], -0.09, 0.09)
    dist, (fi, co) = ndimage.distance_transform_edt(~dentro, return_indices=True)
    arrastre = resto[fi, co]
    for c in range(3):
        arrastre[..., c] = ndimage.gaussian_filter(arrastre[..., c], 700 / paso)
    peso = np.exp(-dist * paso / 7000)[..., None]
    color = estimado + arrastre * peso
    # las quebradas más oscuras y las lomas más claras, como en la foto
    fino = (h - ndimage.gaussian_filter(h, 130 / paso)) / 18
    color = color * (luz_del_cielo(h, paso) * (1 + 0.16 * np.tanh(fino)))[..., None]
    # manchas de varios tamaños, para que las pampas no queden lisas
    azar = np.random.default_rng(7)
    for escala, fuerza in ((45, 0.03), (140, 0.03), (500, 0.035)):
        ruido = ndimage.gaussian_filter(azar.standard_normal(h.shape), escala / paso)
        color = color * (1 + fuerza * (ruido / ruido.std())[..., None])
    return np.clip(color, 0, 1)


def tranque_al_sur(color: np.ndarray, h: np.ndarray, paso: float, caja: tuple, nivel: float) -> np.ndarray:
    """El tranque sigue unos kilómetros más allá del encuadre: lo que queda bajo su nivel, junto al corte."""
    c0, _, _, f1 = caja
    franja = np.zeros(h.shape, dtype=bool)
    franja[f1 : f1 + round(3500 / paso), c0 : c0 + round(8800 / paso)] = True
    grupos, _ = ndimage.label(franja & (h < nivel))
    del_corte = np.bincount(grupos[f1, :][grupos[f1, :] > 0]).argmax() if grupos[f1].any() else -1
    m = ndimage.gaussian_filter((grupos == del_corte).astype(np.float32), 1.5)[..., None]
    grises = np.array([0.6, 0.585, 0.55]) * (color.mean(-1, keepdims=True) / color.mean())
    return color * (1 - m) + grises * m


def color_en(color: np.ndarray, fil: np.ndarray, col: np.ndarray) -> np.ndarray:
    """Los tres canales de una imagen en esas filas y columnas, que pueden ir con decimales."""
    return np.stack([ndimage.map_coordinates(color[..., c], [fil, col], order=1) for c in range(3)], axis=-1)


def fundir_borde(foto: np.ndarray, afuera: np.ndarray, paso: float, ancho_m: float = 1100) -> np.ndarray:
    """La foto termina en una línea recta. Cerca del borde toma de a poco el tono de afuera, y su detalle se
    va apagando, por un límite irregular: así no se nota dónde se acaba."""
    fz, fx = foto.shape[:2]
    i, j = np.meshgrid(np.arange(fx), np.arange(fz))
    borde = np.minimum.reduce([i, fx - 1 - i, j, fz - 1 - j]) * paso
    ruido = ndimage.gaussian_filter(np.random.default_rng(11).standard_normal((fz, fx)), 260 / paso)
    peso = 1 - suave(0.12, 1, borde / ancho_m + 0.22 * ruido / ruido.std())
    peso = np.maximum(peso, 1 - suave(0, 0.3, borde / ancho_m))[..., None]
    base = ndimage.gaussian_filter(foto, (400 / paso, 400 / paso, 0))
    detalle = np.clip(foto / np.maximum(base, 0.02), 0.4, 2.2) ** (1 - 0.75 * peso)
    return np.clip(foto * (1 - peso) + afuera * detalle * peso, 0, 1)


def miniatura(color: np.ndarray, e: Encuadre, lon: float, lat: float, radio_m: float) -> Image.Image:
    nz, nx = color.shape[:2]
    escala = 1 / e.paso(nx)
    x, z = e.xz(lon, lat)
    cx, cz = (x + e.mitad_x) * escala, (z + e.mitad_z) * escala
    r = radio_m * escala
    # la caja se corre hacia adentro si el sector queda cerca del borde del encuadre
    cx = min(max(cx, r * 1.5), nx - r * 1.5)
    cz = min(max(cz, r), nz - r)
    caja = (int(cx - r * 1.5), int(cz - r), int(cx + r * 1.5), int(cz + r))
    return Image.fromarray(color).crop(caja).resize((240, 160), Image.Resampling.LANCZOS)


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("dem", type=Path, nargs="+", help="los GeoTIFF de Copernicus GLO-30 que cubren la zona")
    p.add_argument("--foto", type=Path, nargs="+", required=True, help="la foto, en franjas de norte a sur")
    p.add_argument("--malla", type=int, default=801, help="puntos del lado largo de la malla 3D")
    p.add_argument("--textura", type=int, default=4096, help="píxeles del lado largo de la foto")
    p.add_argument("--normales", type=int, default=3072, help="píxeles del lado largo de las normales")
    args = p.parse_args()

    lugares = json.loads(LUGARES.read_text(encoding="utf-8"))
    enc, areas = lugares["encuadre"], lugares["areas"]
    e = Encuadre(enc["lat"], enc["lon"], enc["mitadKmX"] * 1000, enc["mitadKmZ"] * 1000)
    exageracion = enc["exageracion"]
    dem, transformada = leer_dem(args.dem, e)
    SALIDA.mkdir(parents=True, exist_ok=True)

    # la foto, y el relieve al día en su misma grilla (10 m); lo que cambió se suma después a las demás
    foto = leer_foto(args.foto)
    fz, fx = foto.shape[:2]
    h_foto = muestrear(dem, transformada, e, fx, fz)
    foto = limpiar_mina(foto, h_foto, e, lugares["zonasDeMina"])
    al_dia, caminos = poner_al_dia(h_foto, foto @ np.array([0.3, 0.55, 0.15]), e, lugares)
    cambio = al_dia - h_foto

    def con_cambios(xs: np.ndarray, zs: np.ndarray) -> np.ndarray:
        paso = e.paso(fx)
        i, j = np.meshgrid((xs + e.mitad_x) / paso, (zs + e.mitad_z) / paso)
        base = en_puntos(dem, transformada, e, xs, zs)
        return base + ndimage.map_coordinates(cambio, [j, i], order=1, mode="nearest").astype(np.float32)

    mx, mz = e.pixeles(args.malla)
    eje_x, eje_z = np.linspace(-e.mitad_x, e.mitad_x, mx), np.linspace(-e.mitad_z, e.mitad_z, mz)
    malla = con_cambios(eje_x, eje_z)

    # los rajos y las plantas, además, en una grilla tres veces más fina: qué columnas y filas de la malla
    # ocupan
    rajos, finas = [], []
    esquina = np.array([e.mitad_x, e.mitad_z])
    zonas = [(a["nombre"], a["poligono"], 220) for a in areas if a["tipo"] == "rajo"]
    zonas += [(f["nombre"], f["esquinas"], 0) for f in lugares["finas"]]
    for nombre, puntos, margen in zonas:
        borde = a_metros(puntos, e)
        dx, dz = eje_x[1] - eje_x[0], eje_z[1] - eje_z[0]
        i0, j0 = np.floor((borde.min(0) - margen + esquina) / [dx, dz]).astype(int).clip(0)
        i1, j1 = np.ceil((borde.max(0) + margen + esquina) / [dx, dz]).astype(int)
        i1, j1 = min(i1, mx - 1), min(j1, mz - 1)
        fina = con_cambios(
            np.linspace(eje_x[i0], eje_x[i1], (i1 - i0) * 3 + 1),
            np.linspace(eje_z[j0], eje_z[j1], (j1 - j0) * 3 + 1),
        )
        rajos.append({"nombre": nombre, "columnas": [int(i0), int(i1)], "filas": [int(j0), int(j1)]})
        finas.append(fina.ravel())
    finas = np.concatenate(finas)

    # el entorno: la misma escala de alturas que el encuadre
    paso_ent = 250.0
    xs, zs, columnas, filas = ejes_entorno(e, paso_ent)
    h_ent = en_puntos(ndimage.gaussian_filter(dem, 2), transformada, e, xs, zs, 1)

    cota_min = float(np.floor(min(malla.min(), finas.min())))
    cota_max = float(np.ceil(malla.max()))
    min_ent = float(np.floor(h_ent.min()))
    for nombre, h, base in (
        ("alturas.bin", malla, cota_min),
        ("rajos.bin", finas, cota_min),
        ("entorno.bin", h_ent, min_ent),
    ):
        (SALIDA / nombre).write_bytes(np.round((h - base) * 10).astype("<u2").tobytes())

    foto = revelar(foto)
    pareja = foto
    foto = dar_hondura(foto, al_dia, e, areas)

    # las normales, con el grano de la foto en los cerros (en la mina, el color ya trae el detalle)
    nnx, nnz = e.pixeles(args.normales)
    h_nor = con_cambios(np.linspace(-e.mitad_x, e.mitad_x, nnx), np.linspace(-e.mitad_z, e.mitad_z, nnz))
    natural = 1 - np.maximum.reduce(
        [mascara(a["poligono"], e, nnx, nnz, 80) for a in [*areas, *lugares["zonasDeMina"]]]
    )
    h_nor = h_nor + textura_fina(foto, nnx, nnz) * natural
    Image.fromarray(codificar(normales(h_nor, e.paso(nnx), exageracion))).save(
        SALIDA / "normales.webp", quality=86, method=6
    )

    # el color y las normales del entorno, en una grilla pareja de unos 40 m
    ancho = xs[-1] - xs[0]
    largo = zs[-1] - zs[0]
    paso_tex = 40.0
    ex, ez = round(ancho / paso_tex), round(largo / paso_tex)
    px = np.linspace(xs[0], xs[-1], ex)
    pz = np.linspace(zs[0], zs[-1], ez)
    h_tex = en_puntos(ndimage.gaussian_filter(dem, 0.4), transformada, e, px, pz, 1)
    caja = (
        int(np.searchsorted(px, -e.mitad_x)),
        int(np.searchsorted(px, e.mitad_x)),
        int(np.searchsorted(pz, -e.mitad_z)),
        int(np.searchsorted(pz, e.mitad_z)),
    )
    c_ent = color_entorno(pareja, h_foto, e.paso(fx), h_tex, ancho / (ex - 1), caja)
    c_ent = tranque_al_sur(c_ent, h_tex, ancho / (ex - 1), caja, enc["nivelTranque"])
    # la foto se funde con ese color en sus cuatro bordes
    paso_px, paso_pz = px[1] - px[0], pz[1] - pz[0]
    col, fil = np.meshgrid(
        (np.linspace(-e.mitad_x, e.mitad_x, fx) - px[0]) / paso_px,
        (np.linspace(-e.mitad_z, e.mitad_z, fz) - pz[0]) / paso_pz,
    )
    afuera = color_en(c_ent, fil, col)
    foto = fundir_borde(foto, afuera, e.paso(fx))
    tx, tz = e.pixeles(args.textura)
    color = ampliar(foto, tx, tz)
    Image.fromarray(color).save(SALIDA / "color.webp", quality=80, method=6)
    c_ent = np.clip(c_ent * 255 + 0.5, 0, 255).astype(np.uint8)
    Image.fromarray(c_ent).save(SALIDA / "entorno.webp", quality=82, method=6)
    Image.fromarray(codificar(normales(h_tex, ancho / (ex - 1), exageracion))).save(
        SALIDA / "entorno-normales.webp", quality=80, method=6
    )

    carpeta = SALIDA / "miniaturas"
    carpeta.mkdir(exist_ok=True)
    for s in lugares["sectores"]:
        miniatura(color, e, s["lon"], s["lat"], s.get("radioM", 900)).save(
            carpeta / f"{s['id']}.webp", quality=82, method=6
        )

    meta = {
        "fuentes": ["Copernicus GLO-30 (DSM, 30 m)", "Sentinel-2 L2A, 18 dic 2026 (10 m)"],
        "centro": {"lat": e.lat0, "lon": e.lon0},
        "ladoXM": 2 * e.mitad_x,
        "ladoZM": 2 * e.mitad_z,
        "malla": [mx, mz],
        "cotaMin": cota_min,
        "cotaMax": cota_max,
        "escalaAltura": 0.1,
        "exageracion": exageracion,
        "rajos": rajos,
        # el eje de cada camino: este, sur y cota, cada 12 m
        "caminos": caminos,
        # las columnas y filas del entorno, y en cuáles empieza y termina el encuadre (queda como un hueco)
        "entorno": {
            "cotaMin": min_ent,
            "xs": [round(float(v), 1) for v in xs],
            "zs": [round(float(v), 1) for v in zs],
            "hueco": {"columnas": columnas, "filas": filas},
        },
    }
    (SALIDA / "relieve.json").write_text(json.dumps(meta, ensure_ascii=False) + "\n", encoding="utf-8")
    tam = {f.name: f.stat().st_size for f in SALIDA.iterdir() if f.is_file()}
    print(json.dumps({"cotas": [cota_min, cota_max], "entorno": [len(xs), len(zs)], "bytes": tam}, indent=2))


if __name__ == "__main__":
    main()
