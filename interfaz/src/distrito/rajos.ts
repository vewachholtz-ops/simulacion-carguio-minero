// Los rajos, en una malla más fina que el resto. scripts/relieve.py los deja con la forma que dice la foto (las paredes van
// paralelas a sus bancos) y con los caminos ya cortados; aquí se afina la grilla, se asienta la calzada de cada camino y se
// marca dónde hay pared. Los bancos (cada 15 m de altura, una cara empinada y una berma plana) los dibuja terreno.ts al
// acercarse, cuando la foto ya no alcanza. Ilustran cómo se ve una pared por bancos; no son el diseño minero.
import * as THREE from 'three'
import { aEscena, bilineal, type Camino, FINURA_GRILLA, type GrillaRajo, type Relieve, type Talla } from './relieve'

/** La altura de un banco, en metros. */
export const ALTO_BANCO = 15
/** Qué parte de cada banco (en altura) es la cara; el resto es la berma. */
export const CARA = 0.36
/** Cuántas veces más fina que la grilla del rajo es su malla (y seis veces más que la del relieve). */
const DETALLE = 2
const FINURA = FINURA_GRILLA * DETALLE
/** La calzada de un camino, desde su eje, y hasta dónde llega el talud que la une con los bancos (m). */
const CALZADA = { mitad: 16, talud: 30 }

type LonLat = [number, number]

export interface DefRajo {
  nombre: string
  poligono: LonLat[]
}

/** Lo que la escena necesita para dibujar un rajo. Las cotas finas quedan además en el relieve (tallas). */
export interface RajoTallado {
  nombre: string
  talla: Talla
  /** Por punto: cuánto es pared con bancos (0 a 1) y su cota sobre el fondo, en metros. */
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

/** Afina cada rajo del que haya grilla, y deja sus cotas en el relieve. */
export function tallarRajos(r: Relieve, defs: DefRajo[]): RajoTallado[] {
  const tallados = defs.flatMap((d) => {
    const grilla = r.rajos?.find((g) => g.nombre === d.nombre)
    return grilla ? [tallar(r, d, grilla, r.caminos ?? [])] : []
  })
  r.tallas = tallados.map((t) => t.talla)
  return tallados
}

function tallar(r: Relieve, def: DefRajo, g: GrillaRajo, caminos: Camino[]): RajoTallado {
  const dxG = r.ladoX / (r.nx - 1)
  const dzG = r.ladoZ / (r.nz - 1)
  const poli = def.poligono.map(([lon, lat]) => aEscena(r, lon, lat))
  // la malla fina calza con la grilla gruesa: parte y termina en sus líneas
  const [i0, i1] = g.columnas
  const [j0, j1] = g.filas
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

  // la cota suave (bicúbica, separada: primero a lo largo de cada fila de la grilla del rajo, después entre filas)
  const mx = (i1 - i0) * FINURA_GRILLA + 1
  const mz = (j1 - j0) * FINURA_GRILLA + 1
  const enFila = new Float32Array(mz * nx)
  const h = (i: number, j: number) => g.alturas[j * mx + THREE.MathUtils.clamp(i, 0, mx - 1)]
  for (let j = 0; j < mz; j++)
    for (let a = 0; a < nx; a++) {
      const i = Math.floor(a / DETALLE)
      enFila[j * nx + a] = cr(h(i - 1, j), h(i, j), h(i + 1, j), h(i + 2, j), (a % DETALLE) / DETALLE)
    }
  const fila = (j: number, a: number) => enFila[THREE.MathUtils.clamp(j, 0, mz - 1) * nx + a]
  const lisa = new Float32Array(n)
  const dist = new Float32Array(n)
  for (let b = 0; b < nz; b++) {
    const j = Math.floor(b / DETALLE)
    const v = (b % DETALLE) / DETALLE
    for (let a = 0; a < nx; a++) {
      const k = b * nx + a
      const cubica = cr(fila(j - 1, a), fila(j, a), fila(j + 1, a), fila(j + 2, a), v)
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

  // a qué distancia queda el camino más cercano, y su cota ahí
  const alCamino = new Float32Array(n).fill(Infinity)
  const cotaCamino = new Float32Array(n)
  for (const c of caminos)
    for (let s = 0; s + 1 < c.puntos.length; s++) {
      const [px, pz, pc] = c.puntos[s]
      const [qx, qz, qc] = c.puntos[s + 1]
      const alcance = CALZADA.talud
      const aMin = Math.max(0, Math.ceil((Math.min(px, qx) - alcance - x0) / dx))
      const aMax = Math.min(nx - 1, Math.floor((Math.max(px, qx) + alcance - x0) / dx))
      const bMin = Math.max(0, Math.ceil((Math.min(pz, qz) - alcance - z0) / dz))
      const bMax = Math.min(nz - 1, Math.floor((Math.max(pz, qz) + alcance - z0) / dz))
      const ex = qx - px
      const ez = qz - pz
      const largo2 = ex * ex + ez * ez || 1
      for (let b = bMin; b <= bMax; b++)
        for (let a = aMin; a <= aMax; a++) {
          const x = x0 + a * dx
          const z = z0 + b * dz
          const t = THREE.MathUtils.clamp(((x - px) * ex + (z - pz) * ez) / largo2, 0, 1)
          const d = Math.hypot(px + ex * t - x, pz + ez * t - z)
          const k = b * nx + a
          if (d < alCamino[k]) {
            alCamino[k] = d
            cotaCamino[k] = pc + (qc - pc) * t
          }
        }
    }

  // la calzada, a su cota; y las paredes: donde el suelo es casi plano (el fondo, las plataformas) no hay bancos
  const alturas = new Float32Array(n)
  const datos = new Float32Array(n * 2)
  for (let b = 0; b < nz; b++)
    for (let a = 0; a < nx; a++) {
      const k = b * nx + a
      const calzada = 1 - suave(CALZADA.mitad, CALZADA.talud, alCamino[k])
      const ka = Math.min(nx - 1, a + 1) - Math.max(0, a - 1)
      const kb = Math.min(nz - 1, b + 1) - Math.max(0, b - 1)
      const pendX = (lisa[b * nx + Math.min(nx - 1, a + 1)] - lisa[b * nx + Math.max(0, a - 1)]) / (ka * dx)
      const pendZ = (lisa[Math.min(nz - 1, b + 1) * nx + a] - lisa[Math.max(0, b - 1) * nx + a]) / (kb * dz)
      alturas[k] = calzada > 0 ? lisa[k] + (cotaCamino[k] - lisa[k]) * calzada : lisa[k]
      datos[k * 2] = suave(-15, 80, dist[k]) * suave(0.1, 0.3, Math.hypot(pendX, pendZ)) * (1 - calzada)
      datos[k * 2 + 1] = lisa[k] - fondo
    }

  const talla: Talla = { i0, i1, j0, j1, nx, nz, x0, z0, dx, dz, alturas }
  return { nombre: def.nombre, talla, banco: datos, fondo }
}
