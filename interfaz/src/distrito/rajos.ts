// Los rajos, en una malla más fina que el resto. scripts/relieve.py los deja con la forma que dice la foto (las paredes van
// paralelas a sus bancos) y con los caminos ya cortados; aquí se afina la grilla, se asienta la calzada de cada camino y se
// marca dónde hay pared. Para mirarlos de cerca, `cortarEnBancos` parte esa pared en escalones de verdad: cada 15 m de
// altura, una cara empinada y una berma plana. Ilustran cómo se ve una pared por bancos; no son el diseño minero.
import * as THREE from 'three'
import { aEscena, bilineal, type Camino, FINURA_GRILLA, type GrillaRajo, type Relieve, type Talla } from './relieve'

/** La altura de un banco, en metros. */
export const ALTO_BANCO = 15
/** Qué parte de la altura de un banco, medida en el terreno liso, se vuelve berma plana; el resto sube de golpe. */
export const BERMA = 0.6
/** Cuántas veces más fina que la grilla del rajo es su malla. */
const DETALLE = 1
const FINURA = FINURA_GRILLA * DETALLE
/** La calzada de un camino, desde su eje, y hasta dónde llega el talud que la une con los bancos (m). */
const CALZADA = { mitad: 20, talud: 32 }

type LonLat = [number, number]

export interface DefRajo {
  nombre: string
  poligono: LonLat[]
}

/** Lo que la escena necesita para dibujar un rajo. Las cotas finas quedan además en el relieve (tallas). */
export interface RajoTallado {
  nombre: string
  talla: Talla
  /** Por punto: cuánto es pared con bancos, de 0 a 1. */
  pared: Float32Array
  /** Por punto: cuánto queda dentro del rajo, de 0 a 1. */
  dentro: Float32Array
  /** Si es un rajo: las plantas tienen grilla fina, pero no bancos. */
  conBancos: boolean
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

/** Afina cada zona de la que haya grilla (los rajos y las plantas), y deja sus cotas en el relieve. */
export function tallarRajos(r: Relieve, defs: DefRajo[]): RajoTallado[] {
  const tallados = (r.rajos ?? []).map((g) => tallar(r, defs.find((d) => d.nombre === g.nombre) ?? { nombre: g.nombre, poligono: [] }, g, r.caminos ?? []))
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
  const distGruesa = new Float32Array(gx * gz).fill(-1e5)
  const conBancos = poli.length > 2
  for (let j = 0; j < gz; j++)
    for (let i = 0; conBancos && i < gx; i++) distGruesa[j * gx + i] = distanciaAlBorde(poli, x0 + i * dxG, z0 + j * dzG)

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
  const pared = new Float32Array(n)
  const dentro = new Float32Array(n)
  for (let b = 0; b < nz; b++)
    for (let a = 0; a < nx; a++) {
      const k = b * nx + a
      const calzada = 1 - suave(CALZADA.mitad, CALZADA.talud, alCamino[k])
      const ka = Math.min(nx - 1, a + 1) - Math.max(0, a - 1)
      const kb = Math.min(nz - 1, b + 1) - Math.max(0, b - 1)
      const pendX = (lisa[b * nx + Math.min(nx - 1, a + 1)] - lisa[b * nx + Math.max(0, a - 1)]) / (ka * dx)
      const pendZ = (lisa[Math.min(nz - 1, b + 1) * nx + a] - lisa[Math.max(0, b - 1) * nx + a]) / (kb * dz)
      alturas[k] = calzada > 0 ? lisa[k] + (cotaCamino[k] - lisa[k]) * calzada : lisa[k]
      dentro[k] = suave(-15, 80, dist[k])
      pared[k] = dentro[k] * suave(0.12, 0.3, Math.hypot(pendX, pendZ)) * (1 - calzada)
    }

  const talla: Talla = { i0, i1, j0, j1, nx, nz, x0, z0, dx, dz, alturas }
  return { nombre: def.nombre, talla, pared, dentro, conBancos }
}

/** La cota de un punto de la pared ya cortada en bancos: plana en la berma, y en la cara sube todo el banco. */
export function enBancos(cota: number) {
  const k = Math.floor(cota / ALTO_BANCO)
  const f = cota / ALTO_BANCO - k
  // va corrida media berma, para que en promedio quede a la altura del terreno liso
  return (k + Math.max(0, f - BERMA) / (1 - BERMA) + BERMA / 2) * ALTO_BANCO
}

/** Un ruido parejo y repetible entre -1 y 1: le quita lo perfecto al borde de los bancos. */
function ondas(x: number, z: number) {
  return (Math.sin(x * 0.071 + 1.7 * Math.sin(z * 0.043)) + Math.sin(z * 0.083 + 1.3 * Math.sin(x * 0.057)) + 0.6 * Math.sin((x + z) * 0.19)) / 2.6
}

export interface MallaBancos {
  /** x, y de la escena ya cortada en bancos, z. */
  posicion: Float32Array
  /** La cota lisa sobre la mínima del relieve, en metros; cuánto es pared, y cuánto queda dentro del rajo. */
  banco: Float32Array
}

/**
 * Corta la malla del rajo por las líneas de altura donde empieza y termina cada cara, y levanta los escalones. Como el corte
 * sigue las líneas de altura, las bermas quedan planas y los bordes, limpios. Va por filas, para no trabar la página: cada
 * paso avanza `filas` y al final entrega la malla.
 */
export function* cortarEnBancos(rajo: RajoTallado, cotaMin: number, exageracion: number, filas = 12): Generator<undefined, MallaBancos> {
  const { nx, nz, x0, z0, dx, dz, alturas } = rajo.talla
  let cupo = (nx - 1) * (nz - 1) * 12
  let pos = new Float32Array(cupo * 3)
  let ban = new Float32Array(cupo * 3)
  let n = 0
  const cotas = new Float32Array(nx * nz)
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i
      cotas[k] = alturas[k] + rajo.pared[k] * 1.5 * ondas(x0 + i * dx, z0 + j * dz)
    }
  type P = [x: number, z: number, cota: number, pared: number, dentro: number]
  const poner = (p: P) => {
    if (n >= cupo) {
      cupo = Math.ceil(cupo * 1.5)
      const [a, b] = [new Float32Array(cupo * 3), new Float32Array(cupo * 3)]
      a.set(pos)
      b.set(ban)
      pos = a
      ban = b
    }
    pos[n * 3] = p[0]
    pos[n * 3 + 1] = (p[2] + p[3] * (enBancos(p[2]) - p[2]) - cotaMin) * exageracion
    pos[n * 3 + 2] = p[1]
    ban[n * 3] = p[2] - cotaMin
    ban[n * 3 + 1] = p[3]
    ban[n * 3 + 2] = p[4]
    n++
  }
  const en = (a: P, b: P, cota: number): P => {
    const t = (cota - a[2]) / (b[2] - a[2])
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, cota, a[3] + (b[3] - a[3]) * t, a[4] + (b[4] - a[4]) * t]
  }
  const triangulo = (a: P, b: P, c: P) => {
    if (a[3] + b[3] + c[3] < 0.02) {
      poner(a)
      poner(b)
      poner(c)
      return
    }
    // de abajo hacia arriba, recordando si el orden dio vuelta el triángulo
    const v = [a, b, c]
    let vuelta = false
    const cambiar = (i: number, j: number) => {
      ;[v[i], v[j]] = [v[j], v[i]]
      vuelta = !vuelta
    }
    if (v[0][2] > v[1][2]) cambiar(0, 1)
    if (v[1][2] > v[2][2]) cambiar(1, 2)
    if (v[0][2] > v[1][2]) cambiar(0, 1)
    const [bajo, medio, alto] = v
    const largo = (p: P) => (p[2] >= alto[2] ? alto : en(bajo, alto, p[2]))
    // las líneas de corte: el pie y la cresta de cada cara entre la cota más baja y la más alta
    const cortes: number[] = []
    const k0 = Math.floor(bajo[2] / ALTO_BANCO)
    for (let k = k0; k * ALTO_BANCO < alto[2]; k++)
      for (const l of [k * ALTO_BANCO, (k + BERMA) * ALTO_BANCO]) if (l > bajo[2] + 1e-3 && l < alto[2] - 1e-3) cortes.push(l)
    let izq = bajo
    let der = bajo
    const franja = (i2: P, d2: P, conMedio: boolean) => {
      // la franja entre dos cortes: de dos a cinco puntas
      const poli: P[] = [izq]
      if (izq !== i2) poli.push(i2)
      if (d2 !== i2) poli.push(d2)
      if (conMedio) poli.push(medio)
      if (der !== izq) poli.push(der)
      for (let q = 1; q + 1 < poli.length; q++) {
        poner(poli[0])
        poner(poli[vuelta ? q : q + 1])
        poner(poli[vuelta ? q + 1 : q])
      }
      izq = i2
      der = d2
    }
    // la punta del medio entra una sola vez: en la franja que la contiene, o como punta de un corte justo a su altura
    let puesto = false
    for (const l of cortes) {
      const i2 = largo([0, 0, l, 0, 0])
      const d2 = l <= medio[2] ? en(bajo, medio, l) : en(medio, alto, l)
      const adentro: boolean = !puesto && medio[2] < l
      franja(i2, d2, adentro)
      puesto ||= adentro || medio[2] === l
    }
    franja(alto, alto, !puesto)
  }
  for (let j = 0; j < nz - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const p = (a: number, b: number): P => {
        const k = b * nx + a
        return [x0 + a * dx, z0 + b * dz, cotas[k], rajo.pared[k], rajo.dentro[k]]
      }
      const [a, b, c, d] = [p(i, j), p(i + 1, j), p(i, j + 1), p(i + 1, j + 1)]
      // la diagonal que sigue mejor las líneas de altura
      if (Math.abs(a[2] - d[2]) < Math.abs(b[2] - c[2])) {
        triangulo(a, c, d)
        triangulo(a, d, b)
      } else {
        triangulo(a, c, b)
        triangulo(b, c, d)
      }
    }
    if (j % filas === filas - 1) yield
  }
  return { posicion: pos.slice(0, n * 3), banco: ban.slice(0, n * 3) }
}
