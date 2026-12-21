// Los bancos de los rajos. La foto ya los muestra desde lejos; de cerca no alcanza, y el relieve satelital (un punto cada
// 30 m) tampoco los tiene. Aquí cada rajo lleva una malla seis veces más fina que el resto del encuadre: se interpola el
// relieve con curvas suaves y se tallan los bancos en las paredes, cada 15 m de altura, con una cara empinada y una
// berma plana. Ilustran cómo se ve una pared por bancos; no son el diseño minero.
import * as THREE from 'three'
import { aEscena, bilineal, type Relieve, type Talla } from './relieve'

/** La altura de un banco, en metros. */
export const ALTO_BANCO = 15
/** Qué parte de cada banco (en altura) es la cara; el resto es la berma. */
export const CARA = 0.36
/** Cuántas veces más fina que la grilla del relieve es la malla de un rajo. */
const FINURA = 6
/** Cuánto terreno alrededor del rajo entra en la malla fina, en metros. */
const MARGEN = 220

type LonLat = [number, number]

export interface DefRajo {
  nombre: string
  poligono: LonLat[]
}

/** Lo que la escena necesita para dibujar un rajo tallado. Las cotas finas quedan además en el relieve (tallas). */
export interface RajoTallado {
  nombre: string
  talla: Talla
  /** Por punto: cuánto es pared con bancos (0 a 1) y la cota sin tallar sobre el fondo, en metros. */
  banco: Float32Array
  /** La cota del fondo, en metros sobre el mar: los bancos se cuentan desde ahí. */
  fondo: number
}

const suave = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Catmull-Rom en una dimensión. */
const cr = (p0: number, p1: number, p2: number, p3: number, t: number) =>
  p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)))

/** Distancia al borde de un polígono: positiva adentro, negativa afuera. */
function distanciaAlBorde(poli: { x: number; z: number }[], x: number, z: number) {
  let dentro = false
  let min = Infinity
  for (let a = 0, b = poli.length - 1; a < poli.length; b = a++) {
    const pa = poli[a]
    const pb = poli[b]
    if (pa.z > z !== pb.z > z && x < ((pb.x - pa.x) * (z - pa.z)) / (pb.z - pa.z) + pa.x) dentro = !dentro
    const ex = pb.x - pa.x
    const ez = pb.z - pa.z
    const t = THREE.MathUtils.clamp(((x - pa.x) * ex + (z - pa.z) * ez) / (ex * ex + ez * ez), 0, 1)
    const dx = pa.x + ex * t - x
    const dz = pa.z + ez * t - z
    min = Math.min(min, dx * dx + dz * dz)
  }
  return (dentro ? 1 : -1) * Math.sqrt(min)
}

export function tallarRajos(r: Relieve, defs: DefRajo[]): RajoTallado[] {
  const tallados = defs.map((d) => tallar(r, d))
  r.tallas = tallados.map((t) => t.talla)
  return tallados
}

function tallar(r: Relieve, def: DefRajo): RajoTallado {
  const dxG = r.ladoX / (r.nx - 1)
  const dzG = r.ladoZ / (r.nz - 1)
  const poli = def.poligono.map(([lon, lat]) => aEscena(r, lon, lat))
  const xs = poli.map((p) => p.x)
  const zs = poli.map((p) => p.z)
  // la malla fina calza con la grilla gruesa: parte y termina en sus líneas
  const i0 = Math.max(0, Math.floor((Math.min(...xs) - MARGEN + r.ladoX / 2) / dxG))
  const i1 = Math.min(r.nx - 1, Math.ceil((Math.max(...xs) + MARGEN + r.ladoX / 2) / dxG))
  const j0 = Math.max(0, Math.floor((Math.min(...zs) - MARGEN + r.ladoZ / 2) / dzG))
  const j1 = Math.min(r.nz - 1, Math.ceil((Math.max(...zs) + MARGEN + r.ladoZ / 2) / dzG))
  const nx = (i1 - i0) * FINURA + 1
  const nz = (j1 - j0) * FINURA + 1
  const x0 = -r.ladoX / 2 + i0 * dxG
  const z0 = -r.ladoZ / 2 + j0 * dzG
  const dx = dxG / FINURA
  const dz = dzG / FINURA
  const n = nx * nz

  // la distancia al borde del rajo, exacta en la grilla gruesa e interpolada en la fina (cambia parejo)
  const gx = i1 - i0 + 1
  const gz = j1 - j0 + 1
  const distGruesa = new Float32Array(gx * gz)
  for (let j = 0; j < gz; j++)
    for (let i = 0; i < gx; i++) distGruesa[j * gx + i] = distanciaAlBorde(poli, x0 + i * dxG, z0 + j * dzG)
  // la cota suave (bicúbica, separada: primero a lo largo de cada fila gruesa, después entre filas)
  const filas = gz + 3
  const enFila = new Float32Array(filas * nx)
  const h = (ii: number, jj: number) =>
    r.alturas[THREE.MathUtils.clamp(jj, 0, r.nz - 1) * r.nx + THREE.MathUtils.clamp(ii, 0, r.nx - 1)]
  for (let f = 0; f < filas; f++) {
    const jj = j0 - 1 + f
    for (let a = 0; a < nx; a++) {
      const i = i0 + Math.floor(a / FINURA)
      const u = (a % FINURA) / FINURA
      enFila[f * nx + a] = cr(h(i - 1, jj), h(i, jj), h(i + 1, jj), h(i + 2, jj), u)
    }
  }
  const lisa = new Float32Array(n)
  const dist = new Float32Array(n)
  for (let b = 0; b < nz; b++) {
    const f = Math.floor(b / FINURA) + 1
    const v = (b % FINURA) / FINURA
    for (let a = 0; a < nx; a++) {
      const k = b * nx + a
      const cubica = cr(enFila[(f - 1) * nx + a], enFila[f * nx + a], enFila[(f + 1) * nx + a], enFila[(f + 2) * nx + a], v)
      // en el borde de la malla manda la grilla gruesa (lineal), para que las dos calcen sin escalón
      const w = suave(0, 2, Math.min(a, nx - 1 - a, b, nz - 1 - b) / FINURA)
      const lineal = bilineal(r.alturas, r.nx, r.nz, i0 + a / FINURA, j0 + b / FINURA)
      lisa[k] = lineal + (cubica - lineal) * w
      dist[k] = bilineal(distGruesa, gx, gz, a / FINURA, b / FINURA)
    }
  }
  // el fondo: lo más bajo de adentro, sin el último centésimo por si hay ruido
  let cuantosAdentro = 0
  for (let k = 0; k < n; k++) if (dist[k] > 0) cuantosAdentro++
  const adentro = new Float32Array(cuantosAdentro)
  for (let k = 0, q = 0; k < n; k++) if (dist[k] > 0) adentro[q++] = lisa[k]
  adentro.sort()
  const fondo = adentro[Math.floor(adentro.length * 0.01)]

  // los bancos: la cota se escalona cada 15 m sobre el fondo, de a poco desde el borde hacia adentro
  const alturas = new Float32Array(n)
  const datos = new Float32Array(n * 2)
  for (let b = 0; b < nz; b++)
    for (let a = 0; a < nx; a++) {
      const k = b * nx + a
      const w = suave(-15, 80, dist[k])
      // los bancos van en las paredes; donde el suelo es casi plano (el fondo, las plataformas) queda liso
      const ka = Math.min(nx - 1, a + 1) - Math.max(0, a - 1)
      const kb = Math.min(nz - 1, b + 1) - Math.max(0, b - 1)
      const gx = (lisa[b * nx + Math.min(nx - 1, a + 1)] - lisa[b * nx + Math.max(0, a - 1)]) / (ka * dx)
      const gz = (lisa[Math.min(nz - 1, b + 1) * nx + a] - lisa[Math.max(0, b - 1) * nx + a]) / (kb * dz)
      const enPared = w * suave(0.1, 0.3, Math.hypot(gx, gz))
      const f = (lisa[k] - fondo) / ALTO_BANCO
      const piso = Math.floor(f)
      const tallada = fondo + ALTO_BANCO * (piso + suave(1 - CARA, 1, f - piso))
      alturas[k] = lisa[k] + (tallada - lisa[k]) * enPared
      datos[k * 2] = enPared
      datos[k * 2 + 1] = lisa[k] - fondo
    }

  const talla: Talla = { i0, i1, j0, j1, nx, nz, x0, z0, dx, dz, alturas }
  return { nombre: def.nombre, talla, banco: datos, fondo }
}
