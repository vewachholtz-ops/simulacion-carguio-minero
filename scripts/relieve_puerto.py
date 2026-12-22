"""El relieve de Puerto Coloso para la vista 3D (interfaz/public/distrito/puerto/).

Usa el mismo método que scripts/relieve.py, con las mismas dos fuentes públicas: el modelo de elevación
Copernicus GLO-30 y una foto de Sentinel-2, recortadas al encuadre que fija interfaz/src/distrito/puerto.json.
Aquí no hay rajos: hay mar, que se deja plano a la cota cero para que la escena le ponga las olas, y las
explanadas donde van los edificios, a la cota de su terraza.

Uso, con el .tif del grado de la costa (S24 W071) y la foto (la de Coloso es del 6 de diciembre de 2026:
bandas B04, B03 y B02 de Sentinel-2 L2A, con la reflectancia de 0 a 0,6 llevada a 0-255):

    uv run --with rasterio python scripts/relieve_puerto.py W071.tif --foto coloso.png

Relieve: produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH
2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
Foto: contains modified Copernicus Sentinel data 2026.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import relieve as base
from PIL import Image
from scipy import ndimage

LUGARES = base.LUGARES.with_name("puerto.json")
SALIDA = base.SALIDA / "puerto"

# Hasta dónde llega el entorno, en metros desde el centro.
ENTORNO = {"oeste": 30_000.0, "este": 30_000.0, "norte": 30_000.0, "sur": 26_000.0}
# Por debajo de esta cota, junto al mar, el modelo de elevación solo ve olas.
COTA_MAR = 1.0
# La tierra firme parte de aquí: así la orilla queda marcada.
COTA_ORILLA = 1.6


def con_mar(h: np.ndarray) -> np.ndarray:
    """El mar, plano y a la cota cero; la tierra, siempre un poco más arriba."""
    bajo = ndimage.binary_opening(h < COTA_MAR, iterations=2) | (h < 0.2)
    grupos, _ = ndimage.label(bajo)
    borde = np.concatenate([grupos[0], grupos[-1], grupos[:, 0], grupos[:, -1]])
    mar = np.isin(grupos, np.unique(borde[borde > 0]))
    return np.where(mar, 0, np.maximum(h, COTA_ORILLA)).astype(np.float32)


def color_costa(
    foto: np.ndarray, h_foto: np.ndarray, paso_foto: float, h: np.ndarray, paso: float, caja: tuple
):
    """El color de los cerros sale de la foto, como en la mina; el del mar, del agua lejos de la orilla."""
    tierra = h_foto > 0
    solo_tierra = np.where(tierra[..., None], foto, 1.0)
    color = base.color_entorno(solo_tierra, h_foto, paso_foto, h, paso, caja)
    lejos = ndimage.distance_transform_edt(~tierra) * paso_foto > 900
    agua = np.median(foto[lejos], axis=0)
    return np.where((h > 0)[..., None], color, agua), agua


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("dem", type=Path, nargs="+", help="los GeoTIFF de Copernicus GLO-30 que cubren la zona")
    p.add_argument("--foto", type=Path, nargs="+", required=True, help="la foto, en franjas de norte a sur")
    p.add_argument("--malla", type=int, default=401, help="puntos del lado largo de la malla 3D")
    p.add_argument("--textura", type=int, default=2544, help="píxeles del lado largo de la foto")
    p.add_argument("--normales", type=int, default=1536, help="píxeles del lado largo de las normales")
    args = p.parse_args()

    base.ENTORNO = ENTORNO
    lugares = json.loads(LUGARES.read_text(encoding="utf-8"))
    enc = lugares["encuadre"]
    e = base.Encuadre(enc["lat"], enc["lon"], enc["mitadKmX"] * 1000, enc["mitadKmZ"] * 1000)
    exageracion = enc["exageracion"]
    dem, transformada = base.leer_dem(args.dem, e)
    SALIDA.mkdir(parents=True, exist_ok=True)

    foto = base.leer_foto(args.foto)
    fz, fx = foto.shape[:2]
    h_foto = con_mar(base.muestrear(dem, transformada, e, fx, fz, 1))
    # las explanadas mandan solo en tierra: el muelle no levanta el fondo
    al_dia = np.where(h_foto > 0, np.maximum(base.nivelar(h_foto, e, lugares), COTA_ORILLA), 0)

    def alturas(xs: np.ndarray, zs: np.ndarray) -> np.ndarray:
        paso = e.paso(fx)
        i, j = np.meshgrid((xs + e.mitad_x) / paso, (zs + e.mitad_z) / paso)
        return ndimage.map_coordinates(al_dia, [j, i], order=1, mode="nearest").astype(np.float32)

    mx, mz = e.pixeles(args.malla)
    eje_x, eje_z = np.linspace(-e.mitad_x, e.mitad_x, mx), np.linspace(-e.mitad_z, e.mitad_z, mz)
    malla = alturas(eje_x, eje_z)
    zonas, finas = [], []
    esquina = np.array([e.mitad_x, e.mitad_z])
    for f in lugares["finas"]:
        borde = base.a_metros(f["esquinas"], e)
        pasos = [eje_x[1] - eje_x[0], eje_z[1] - eje_z[0]]
        i0, j0 = np.floor((borde.min(0) + esquina) / pasos).astype(int).clip(0)
        i1, j1 = np.ceil((borde.max(0) + esquina) / pasos).astype(int)
        fina = alturas(
            np.linspace(eje_x[i0], eje_x[i1], (i1 - i0) * 3 + 1),
            np.linspace(eje_z[j0], eje_z[j1], (j1 - j0) * 3 + 1),
        )
        zonas.append({"nombre": f["nombre"], "columnas": [int(i0), int(i1)], "filas": [int(j0), int(j1)]})
        finas.append(fina.ravel())

    xs, zs, columnas, filas = base.ejes_entorno(e, 250.0)
    h_ent = con_mar(base.en_puntos(ndimage.gaussian_filter(dem, 2), transformada, e, xs, zs, 1))
    for nombre, h in (("alturas.bin", malla), ("rajos.bin", np.concatenate(finas)), ("entorno.bin", h_ent)):
        (SALIDA / nombre).write_bytes(np.round(h * 10).astype("<u2").tobytes())

    # la costa sale más oscura que el desierto de altura: se sube la exposición
    foto = base.revelar(np.clip(foto * 1.5, 0, 1))
    ancho, largo = xs[-1] - xs[0], zs[-1] - zs[0]
    ex, ez = round(ancho / 40), round(largo / 40)
    px, pz = np.linspace(xs[0], xs[-1], ex), np.linspace(zs[0], zs[-1], ez)
    paso_tex = ancho / (ex - 1)
    h_tex = con_mar(base.en_puntos(ndimage.gaussian_filter(dem, 0.4), transformada, e, px, pz, 1))
    bordes = ((px, -e.mitad_x), (px, e.mitad_x), (pz, -e.mitad_z), (pz, e.mitad_z))
    caja = tuple(int(np.searchsorted(eje, v)) for eje, v in bordes)
    c_ent, _ = color_costa(foto, h_foto, e.paso(fx), h_tex, paso_tex, caja)
    col, fil = np.meshgrid(
        (np.linspace(-e.mitad_x, e.mitad_x, fx) - px[0]) / (px[1] - px[0]),
        (np.linspace(-e.mitad_z, e.mitad_z, fz) - pz[0]) / (pz[1] - pz[0]),
    )
    afuera = base.color_en(c_ent, fil, col)
    foto = base.fundir_borde(foto, afuera, e.paso(fx))
    color = base.ampliar(foto, *e.pixeles(args.textura))
    Image.fromarray(color).save(SALIDA / "color.webp", quality=84, method=6)
    c_ent = np.clip(c_ent * 255 + 0.5, 0, 255).astype(np.uint8)
    Image.fromarray(c_ent).save(SALIDA / "entorno.webp", quality=80, method=6)
    Image.fromarray(base.codificar(base.normales(h_tex, paso_tex, exageracion))).save(
        SALIDA / "entorno-normales.webp", quality=80, method=6
    )

    nnx, nnz = e.pixeles(args.normales)
    h_nor = alturas(np.linspace(-e.mitad_x, e.mitad_x, nnx), np.linspace(-e.mitad_z, e.mitad_z, nnz))
    h_nor = h_nor + base.textura_fina(foto, nnx, nnz) * (h_nor > COTA_ORILLA + 25)
    Image.fromarray(base.codificar(base.normales(h_nor, e.paso(nnx), exageracion))).save(
        SALIDA / "normales.webp", quality=86, method=6
    )
    for s in lugares["sectores"]:
        base.miniatura(color, e, s["lon"], s["lat"], s["radioM"]).save(
            base.SALIDA / "miniaturas" / f"{s['id']}.webp", quality=82, method=6
        )

    meta = {
        "fuentes": ["Copernicus GLO-30 (DSM, 30 m)", "Sentinel-2 L2A, 6 dic 2026 (10 m)"],
        "centro": {"lat": e.lat0, "lon": e.lon0},
        "ladoXM": 2 * e.mitad_x,
        "ladoZM": 2 * e.mitad_z,
        "malla": [mx, mz],
        "cotaMin": 0.0,
        "cotaMax": float(np.ceil(malla.max())),
        "escalaAltura": 0.1,
        "exageracion": exageracion,
        "rajos": zonas,
        "caminos": [],
        "entorno": {
            "cotaMin": 0.0,
            "xs": [round(float(v), 1) for v in xs],
            "zs": [round(float(v), 1) for v in zs],
            "hueco": {"columnas": columnas, "filas": filas},
        },
    }
    (SALIDA / "relieve.json").write_text(json.dumps(meta, ensure_ascii=False) + "\n", encoding="utf-8")
    tam = {f.name: f.stat().st_size for f in SALIDA.iterdir() if f.is_file()}
    print(json.dumps({"cotaMax": meta["cotaMax"], "zonas": zonas, "bytes": tam}, indent=2))


if __name__ == "__main__":
    main()
