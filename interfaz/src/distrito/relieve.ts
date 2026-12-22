// El relieve del distrito: la grilla de alturas que arma scripts/relieve.py desde el modelo Copernicus GLO-30, y cómo
// pasar de latitud y longitud a la escena. En la escena, x va hacia el este, z hacia el sur e y hacia arriba, en
// metros desde el centro del encuadre; las alturas van exageradas (relieve.json dice cuánto).
import * as THREE from 'three'

export interface Relieve {
  centro: { lat: number; lon: number }
  /** Ancho (este-oeste) y largo (norte-sur) del encuadre, en metros. */
  ladoX: number
  ladoZ: number
  /** Puntos de la grilla: columnas (este-oeste) y filas (norte-sur). */
  nx: number
  nz: number
  cotaMin: number
  cotaMax: number
  exageracion: number
  /** Altura de cada punto en metros sobre el nivel del mar (fila 0 = norte). */
  alturas: Float32Array
  /** Trozos con más detalle (los rajos tallados): donde hay una, la cota sale de ella. */
  tallas?: Talla[]
  /** El desierto de alrededor, más grueso. */
  entorno?: Entorno
  /** Cada rajo en una grilla tres veces más fina, para tallarle los bancos. */
  rajos?: GrillaRajo[]
  /** Los caminos de los camiones, tallados en el terreno. */
  caminos?: Camino[]
}

/** El detalle de un rajo: las columnas y filas de la grilla gruesa que ocupa, y sus cotas con tres puntos por celda. */
export interface GrillaRajo {
  nombre: string
  columnas: [number, number]
  filas: [number, number]
  alturas: Float32Array
}

export const FINURA_GRILLA = 3

export interface Camino {
  sector: string
  camiones: number
  /** Los equipos de sus dos puntas: donde vacían (el primer punto) y donde cargan (el último). */
  descarga: string
  carga: string
  /** El eje: x y z de la escena, y la cota en metros sobre el mar, cada unos 12 m. */
  puntos: [x: number, z: number, cota: number][]
}

/** La malla de alrededor: columnas y filas a distancias propias, con un hueco donde va el encuadre. */
export interface Entorno {
  xs: number[]
  zs: number[]
  /** Las columnas y las filas donde empieza y termina el hueco. */
  columnas: [number, number]
  filas: [number, number]
  alturas: Float32Array
}

/** Un trozo de la grilla con una malla más fina encima. En sus bordes calza con la grilla gruesa. */
export interface Talla {
  /** Las celdas de la grilla gruesa que reemplaza: columnas [i0, i1) y filas [j0, j1). */
  i0: number
  i1: number
  j0: number
  j1: number
  /** Puntos de la malla fina (columnas y filas), su esquina noroeste y su paso, en metros de la escena. */
  nx: number
  nz: number
  x0: number
  z0: number
  dx: number
  dz: number
  /** Cota de cada punto en metros sobre el mar (fila 0 = norte). */
  alturas: Float32Array
}

const M_POR_GRADO_LAT = 110_574
const M_POR_GRADO_LON_ECUADOR = 111_320

export function aEscena(r: Pick<Relieve, 'centro'>, lon: number, lat: number): { x: number; z: number } {
  const mLon = M_POR_GRADO_LON_ECUADOR * Math.cos((r.centro.lat * Math.PI) / 180)
  return { x: (lon - r.centro.lon) * mLon, z: (r.centro.lat - lat) * M_POR_GRADO_LAT }
}

/** Interpolación bilineal en una grilla, con la columna y la fila fraccionarias (ya dentro de la grilla). */
export function bilineal(alturas: Float32Array, nx: number, nz: number, fx: number, fz: number) {
  const i = Math.min(nx - 2, Math.floor(fx))
  const j = Math.min(nz - 2, Math.floor(fz))
  const u = fx - i
  const v = fz - j
  const a = alturas[j * nx + i]
  const b = alturas[j * nx + i + 1]
  const c = alturas[(j + 1) * nx + i]
  const d = alturas[(j + 1) * nx + i + 1]
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v
}

/** Altura del terreno (en metros sobre el mar) en un punto de la escena, interpolada; fuera del encuadre, la del borde. */
export function cota(r: Relieve, x: number, z: number): number {
  if (r.tallas)
    for (const t of r.tallas) {
      const fx = (x - t.x0) / t.dx
      const fz = (z - t.z0) / t.dz
      if (fx >= 0 && fz >= 0 && fx <= t.nx - 1 && fz <= t.nz - 1) return bilineal(t.alturas, t.nx, t.nz, fx, fz)
    }
  const fx = THREE.MathUtils.clamp(((x + r.ladoX / 2) / r.ladoX) * (r.nx - 1), 0, r.nx - 1)
  const fz = THREE.MathUtils.clamp(((z + r.ladoZ / 2) / r.ladoZ) * (r.nz - 1), 0, r.nz - 1)
  return bilineal(r.alturas, r.nx, r.nz, fx, fz)
}

/** La y de la escena para una cota: sobre la cota mínima, con la exageración vertical. */
export const yDe = (r: Relieve, cotaM: number) => (cotaM - r.cotaMin) * r.exageracion

export const yEn = (r: Relieve, x: number, z: number) => yDe(r, cota(r, x, z))

/** La y del borde de un sector: la cota que deja abajo al 80 % de su círculo. En un rajo es la del borde, no la del fondo. */
export function yBorde(r: Relieve, x: number, z: number, radio: number) {
  const cotas: number[] = [cota(r, x, z)]
  for (let k = 1; k <= 8; k++)
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2
      cotas.push(cota(r, x + Math.cos(ang) * radio * 0.11 * k, z + Math.sin(ang) * radio * 0.11 * k))
    }
  cotas.sort((p, q) => p - q)
  return yDe(r, cotas[Math.floor(cotas.length * 0.8)])
}

async function binario(url: string) {
  const x = await fetch(url)
  if (!x.ok) throw new Error(`No se pudo leer ${url} (${x.status})`)
  return new Uint16Array(await x.arrayBuffer())
}

function aCotas(crudo: Uint16Array, puntos: number, minimo: number, escala: number, nombre: string) {
  if (crudo.length !== puntos) throw new Error(`${nombre} trae ${crudo.length} puntos y se esperaban ${puntos}`)
  return Float32Array.from(crudo, (v) => minimo + v * escala)
}

export async function cargarRelieve(base: string): Promise<Relieve> {
  const [meta, crudo, crudoRajos, crudoEntorno] = await Promise.all([
    fetch(`${base}relieve.json`).then((x) => {
      if (!x.ok) throw new Error(`No se pudo leer relieve.json (${x.status})`)
      return x.json()
    }),
    binario(`${base}alturas.bin`),
    binario(`${base}rajos.bin`),
    binario(`${base}entorno.bin`),
  ])
  const [nx, nz] = meta.malla as [number, number]
  const { xs, zs, hueco, cotaMin } = meta.entorno
  let desde = 0
  const rajos = (meta.rajos as Omit<GrillaRajo, 'alturas'>[]).map((g): GrillaRajo => {
    const puntos = ((g.columnas[1] - g.columnas[0]) * FINURA_GRILLA + 1) * ((g.filas[1] - g.filas[0]) * FINURA_GRILLA + 1)
    const alturas = aCotas(crudoRajos.subarray(desde, desde + puntos), puntos, meta.cotaMin, meta.escalaAltura, 'rajos.bin')
    desde += puntos
    return { ...g, alturas }
  })
  return {
    centro: meta.centro,
    ladoX: meta.ladoXM,
    ladoZ: meta.ladoZM,
    nx,
    nz,
    cotaMin: meta.cotaMin,
    cotaMax: meta.cotaMax,
    exageracion: meta.exageracion,
    alturas: aCotas(crudo, nx * nz, meta.cotaMin, meta.escalaAltura, 'alturas.bin'),
    entorno: {
      xs,
      zs,
      columnas: hueco.columnas,
      filas: hueco.filas,
      alturas: aCotas(crudoEntorno, xs.length * zs.length, cotaMin, meta.escalaAltura, 'entorno.bin'),
    },
    rajos,
    caminos: meta.caminos,
  }
}
