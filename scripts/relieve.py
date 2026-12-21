"""El relieve real de un distrito minero para la vista 3D de la app (interfaz/public/distrito/).

Junta dos fuentes públicas y gratuitas, en una grilla en metros alrededor del centro del encuadre que fija
interfaz/src/distrito/lugares.json:

- el modelo de elevación Copernicus GLO-30 (un GeoTIFF por grado, tomado entre 2011 y 2015);
- una foto del satélite Sentinel-2 (10 m por píxel), recortada justo al encuadre.

Y escribe:

- alturas.bin: la grilla de alturas de la malla 3D (uint16, décimas de metro sobre la cota mínima);
- color.webp: la foto, con la exposición ajustada para la escena;
- normales.webp: la normal del terreno en cada punto (espacio del objeto), para iluminarlo con cualquier sol;
- entorno.bin, entorno.webp y entorno-normales.webp: el desierto alrededor del encuadre, más grueso. Su
  forma es la real; su color se estima desde la foto, porque la foto no llega hasta allá;
- miniaturas/<sector>.webp: el recorte de cada sector para su tarjeta;
- relieve.json: el encuadre, la escala de las alturas y la exageración vertical.

Los rajos y el tranque crecieron desde que se tomó el relieve. Donde lugares.json trae el borde viejo de un
rajo (poligonoDem) y el de la foto (poligono), su forma se estira del uno al otro: el borde es el de la foto;
las paredes, aproximadas. El tranque sube hasta su orilla de hoy.

Uso, con el .tif del grado que cubre el distrito (S25 W070 para Escondida), bajado de
https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_S25_00_W070_00_DEM/ , y la foto en una
o más franjas de norte a sur (la de Escondida es del 18 de diciembre de 2026: bandas B04, B03 y B02 de
Sentinel-2 L2A, con la reflectancia de 0 a 0,6 llevada a 0-255, desde planetarycomputer.microsoft.com):

    uv run --with rasterio python scripts/relieve.py DEM.tif --foto norte.png sur.png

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
from PIL import Image, ImageDraw, ImageFilter
from rasterio.windows import from_bounds
from scipy import ndimage
from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator

RAIZ = Path(__file__).resolve().parents[1]
LUGARES = RAIZ / "interfaz" / "src" / "distrito" / "lugares.json"
SALIDA = RAIZ / "interfaz" / "public" / "distrito"

M_POR_GRADO_LAT = 110_574.0
M_POR_GRADO_LON_ECUADOR = 111_320.0

# El sol cuando se tomó la foto (18 de diciembre de 2026, 14:37 UTC): hacia el este, arriba y hacia el sur.
SOL_FOTO = np.array([0.4436, 0.8957, 0.031])
# Hasta dónde llega el entorno, en metros desde el centro. Al este se corta con el encuadre: ahí termina el
# archivo del relieve (69° O).
ENTORNO = {"oeste": 45_000.0, "norte": 34_000.0, "sur": 45_000.0}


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


def leer_dem(ruta: Path, e: Encuadre):
    """El relieve en grados: el encuadre y su entorno, hasta donde llegue el archivo."""
    with rasterio.open(ruta) as f:
        oeste = max(f.bounds.left, e.lon0 - (ENTORNO["oeste"] + 500) / e.m_lon)
        este = min(f.bounds.right, e.limites()[2])
        sur = max(f.bounds.bottom, e.lat0 - (ENTORNO["sur"] + 500) / M_POR_GRADO_LAT)
        norte = min(f.bounds.top, e.lat0 + (ENTORNO["norte"] + 500) / M_POR_GRADO_LAT)
        ventana = from_bounds(oeste, sur, este, norte, f.transform).round_offsets().round_lengths()
        dem = f.read(1, window=ventana).astype(np.float32)
        transformada = f.window_transform(ventana)
        nodata = f.nodata
    if nodata is not None:
        dem[dem == nodata] = np.nan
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


def radios(poligono: list, e: Encuadre, centro: tuple[float, float], n: int = 720) -> np.ndarray:
    """A qué distancia del centro está el borde del polígono en cada una de n direcciones."""
    pts = np.array([e.xz(lon, lat) for lon, lat in poligono]) - np.array(centro)
    a, b = pts, np.roll(pts, -1, axis=0)
    sal = np.zeros(n)
    for k in range(n):
        ang = 2 * math.pi * k / n
        d = np.array([math.cos(ang), math.sin(ang)])
        lado = b - a
        det = lado[:, 0] * d[1] - lado[:, 1] * d[0]
        det = np.where(np.abs(det) < 1e-9, 1e-9, det)
        rho = (lado[:, 0] * a[:, 1] - lado[:, 1] * a[:, 0]) / det
        t = (d[0] * a[:, 1] - d[1] * a[:, 0]) / det
        sal[k] = rho[(t >= 0) & (t <= 1) & (rho > 0)].max()
    return ndimage.gaussian_filter1d(sal, 4, mode="wrap")


def ampliar_rajos(h: np.ndarray, e: Encuadre, areas: list[dict]) -> np.ndarray:
    """Lleva cada rajo de su borde en el relieve (2011-2015) a su borde en la foto.

    En torno al fondo, cada dirección se estira: a la misma fracción del radio, la misma altura. Cerca del
    borde nuevo se suma lo que falte para calzar con el terreno de afuera.
    """
    nz, nx = h.shape
    paso = e.paso(nx)
    sal = h.copy()

    def en(x: np.ndarray, z: np.ndarray) -> np.ndarray:
        return ndimage.map_coordinates(
            h, [(z + e.mitad_z) / paso, (x + e.mitad_x) / paso], order=1, mode="nearest"
        )

    for a in areas:
        if "poligonoDem" not in a:
            continue
        centro = e.xz(*a["centro"])
        nuevo, viejo = radios(a["poligono"], e, centro), radios(a["poligonoDem"], e, centro)
        ang = np.linspace(0, 2 * math.pi, len(nuevo), endpoint=False)
        borde = {
            "nuevo": en(centro[0] + np.cos(ang) * nuevo, centro[1] + np.sin(ang) * nuevo),
            "viejo": en(centro[0] + np.cos(ang) * viejo, centro[1] + np.sin(ang) * viejo),
        }
        falta = ndimage.gaussian_filter1d(borde["nuevo"] - borde["viejo"], 5, mode="wrap")

        x, z = np.meshgrid(np.arange(nx) * paso - e.mitad_x, np.arange(nz) * paso - e.mitad_z)
        dx, dz = x - centro[0], z - centro[1]
        rho = np.hypot(dx, dz)
        cerca = rho < nuevo.max()
        grados = (np.arctan2(dz, dx)[cerca] % (2 * math.pi)) / (2 * math.pi) * len(nuevo)
        por_angulo = {
            nombre: ndimage.map_coordinates(v, [grados], order=1, mode="grid-wrap")
            for nombre, v in (("nuevo", nuevo), ("viejo", viejo), ("falta", falta))
        }
        t = rho[cerca] / por_angulo["nuevo"]
        factor = por_angulo["viejo"] / por_angulo["nuevo"]
        estirada = en(centro[0] + dx[cerca] * factor, centro[1] + dz[cerca] * factor)
        estirada = estirada + por_angulo["falta"] * suave(0.5, 1.0, t)
        # la unión con el terreno de afuera, sin escalón
        w = 1 - suave(0.97, 1.02, t)
        sal[cerca] = h[cerca] * (1 - w) + estirada * w
    return sal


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


def poner_al_dia(h: np.ndarray, e: Encuadre, lugares: dict) -> np.ndarray:
    """El relieve de 2011-2015 con lo que la foto muestra que cambió, y el suelo de las plantas parejo."""
    areas = lugares["areas"]
    return rellenar_tranque(ampliar_rajos(alisar(h, e, lugares["explanadas"]), e, areas), e, areas)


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


def limpiar_rajos(foto: np.ndarray, h_viejo: np.ndarray, e: Encuadre, areas: list[dict]) -> np.ndarray:
    """Quita de los rajos las manchas que deja la corrección topográfica del producto L2A.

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
    m = np.zeros_like(h_viejo)
    for a in areas:
        if a["tipo"] == "rajo":
            m = np.maximum(m, mascara(a["poligono"], e, nx, nz, 60))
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


def ejes_entorno(e: Encuadre, paso_m: float) -> tuple[np.ndarray, np.ndarray, int, int, int]:
    """Las columnas y filas de la malla del entorno. Las líneas del encuadre caen justo en la grilla."""

    def tramo(a: float, b: float) -> np.ndarray:
        return np.linspace(a, b, round((b - a) / paso_m) + 1)

    oeste, dentro_x = tramo(-ENTORNO["oeste"], -e.mitad_x), tramo(-e.mitad_x, e.mitad_x)
    norte, dentro_z = tramo(-ENTORNO["norte"], -e.mitad_z), tramo(-e.mitad_z, e.mitad_z)
    sur = tramo(e.mitad_z, ENTORNO["sur"])
    xs = np.concatenate([oeste[:-1], dentro_x])
    zs = np.concatenate([norte[:-1], dentro_z[:-1], sur])
    return xs, zs, len(oeste) - 1, len(norte) - 1, len(norte) + len(dentro_z) - 2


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
    p.add_argument("dem", type=Path, help="GeoTIFF de Copernicus GLO-30 que cubre el encuadre")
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

    mx, mz = e.pixeles(args.malla)
    malla = poner_al_dia(muestrear(dem, transformada, e, mx, mz), e, lugares)

    # el entorno: la misma escala de alturas que el encuadre
    paso_ent = 250.0
    xs, zs, c0, f0, f1 = ejes_entorno(e, paso_ent)
    h_ent = en_puntos(ndimage.gaussian_filter(dem, 2), transformada, e, xs, zs, 1)

    cota_min, cota_max = float(np.floor(malla.min())), float(np.ceil(malla.max()))
    min_ent = float(np.floor(h_ent.min()))
    for nombre, h, base in (("alturas.bin", malla, cota_min), ("entorno.bin", h_ent, min_ent)):
        (SALIDA / nombre).write_bytes(np.round((h - base) * 10).astype("<u2").tobytes())

    # la foto
    foto = leer_foto(args.foto)
    fz, fx = foto.shape[:2]
    h_foto = muestrear(dem, transformada, e, fx, fz)
    foto = revelar(limpiar_rajos(foto, h_foto, e, areas))
    pareja = foto
    foto = dar_hondura(foto, poner_al_dia(h_foto, e, lugares), e, areas)
    tx, tz = e.pixeles(args.textura)
    color = ampliar(foto, tx, tz)
    Image.fromarray(color).save(SALIDA / "color.webp", quality=80, method=6)

    # las normales, con el grano de la foto en los cerros (en la mina, el color ya trae el detalle)
    nnx, nnz = e.pixeles(args.normales)
    h_nor = poner_al_dia(muestrear(dem, transformada, e, nnx, nnz), e, lugares)
    natural = 1 - np.maximum.reduce([mascara(a["poligono"], e, nnx, nnz, 80) for a in areas])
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
        ex,
        int(np.searchsorted(pz, -e.mitad_z)),
        int(np.searchsorted(pz, e.mitad_z)),
    )
    c_ent = color_entorno(pareja, h_foto, e.paso(fx), h_tex, ancho / (ex - 1), caja)
    c_ent = tranque_al_sur(c_ent, h_tex, ancho / (ex - 1), caja, enc["nivelTranque"])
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
        # las columnas y filas del entorno, y en cuáles empieza y termina el encuadre (queda como un hueco)
        "entorno": {
            "cotaMin": min_ent,
            "xs": [round(float(v), 1) for v in xs],
            "zs": [round(float(v), 1) for v in zs],
            "hueco": {"columna": c0, "filas": [f0, f1]},
        },
    }
    (SALIDA / "relieve.json").write_text(json.dumps(meta, ensure_ascii=False) + "\n", encoding="utf-8")
    tam = {f.name: f.stat().st_size for f in SALIDA.iterdir() if f.is_file()}
    print(json.dumps({"cotas": [cota_min, cota_max], "entorno": [len(xs), len(zs)], "bytes": tam}, indent=2))


if __name__ == "__main__":
    main()
