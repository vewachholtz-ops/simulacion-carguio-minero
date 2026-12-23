// Un trayecto por el suelo: por dónde va un camión, hacia dónde mira y cuánto se demora en cada parte. Se arma de a pedazos
// (por un camino, en curva, marcha atrás) y después dice dónde va el camión a los `d` metros o a tal fracción del viaje.

/** Un lugar y hacia dónde mira: el rumbo es el giro alrededor de la vertical, con 0 hacia el este (+x). */
export interface Pose {
  x: number
  z: number
  rumbo: number
}

/** Cuánto se aparta cada sentido del eje del camino, en metros. */
export const PISTA = 7.4

/** Qué tan rápido va en cada parte, respecto de un camión vacío bajando. */
export const RITMO = { vacio: 1, cargado: 0.7, piso: 0.62, maniobra: 0.34, reversa: 0.2 }

export interface EnTrayecto extends Pose {
  /** Cuánto llevan rodado las ruedas (baja al retroceder). */
  rodado: number
}

type Punto = [x: number, z: number, rumbo: number, sentido: number, ritmo: number]

const rumboDe = (dx: number, dz: number) => Math.atan2(-dz, dx)
const hacia = (r: number) => [Math.cos(r), -Math.sin(r)] as const

/** Una curva suave, siempre de frente, de una pose a otra: sus puntos, con el primero y el último. */
function curvaEntre(a: Pose, b: Pose): Pose[] {
  const d = Math.hypot(b.x - a.x, b.z - a.z)
  const k = Math.max(8, d * 0.42)
  const [ax, az] = hacia(a.rumbo)
  const [bx, bz] = hacia(b.rumbo)
  const q = [[a.x, a.z], [a.x + ax * k, a.z + az * k], [b.x - bx * k, b.z - bz * k], [b.x, b.z]]
  const en = (s: number) => [0, 1].map((e) => (1 - s) ** 3 * q[0][e] + 3 * (1 - s) ** 2 * s * q[1][e] + 3 * (1 - s) * s * s * q[2][e] + s ** 3 * q[3][e])
  const n = Math.max(6, Math.round(d / 3))
  return Array.from({ length: n + 1 }, (_, i) => {
    if (i === 0) return a
    if (i === n) return b
    const [x, z] = en(i / n)
    const [x0, z0] = en(i / n - 0.01)
    const [x1, z1] = en(i / n + 0.01)
    return { x, z, rumbo: rumboDe(x1 - x0, z1 - z0) }
  })
}

/** Arma un trayecto desde una pose. */
export class Trazo {
  private p: Punto[]
  /** Entre qué puntos va por el camino, y cuáles son el medio de una curva cerrada. */
  private via: [desde: number, hasta: number] = [0, 0]
  private cerradas: number[] = []

  constructor(desde: Pose) {
    this.p = [[desde.x, desde.z, desde.rumbo, 1, RITMO.maniobra]]
  }

  private get ultima(): Pose {
    const [x, z, rumbo] = this.p[this.p.length - 1]
    return { x, z, rumbo }
  }

  /** Por la pista derecha de un camino, en el orden en que vienen sus puntos. */
  camino(eje: readonly (readonly [x: number, z: number, cota: number])[], ritmo: number) {
    this.via[0] = this.p.length
    const n = eje.length
    const rumbos = eje.map((_, i) => {
      const [a, b] = [eje[Math.max(0, i - 1)], eje[Math.min(n - 1, i + 1)]]
      return rumboDe(b[0] - a[0], b[1] - a[1])
    })
    /** Cuánto dobla en cada punto, en radianes por metro; hacia la izquierda es positivo. */
    const dobla = rumbos.map((_, i) => {
      const [a, b] = [Math.max(0, i - 2), Math.min(n - 1, i + 2)]
      return Math.atan2(Math.sin(rumbos[b] - rumbos[a]), Math.cos(rumbos[b] - rumbos[a])) / Math.hypot(eje[b][0] - eje[a][0], eje[b][1] - eje[a][1])
    })
    dobla.forEach((d, i) => Math.abs(d) > 0.025 && Math.abs(d) >= Math.max(...dobla.slice(Math.max(0, i - 4), i + 5).map(Math.abs)) && this.cerradas.push(this.p.length + i))
    // un camión largo dobla ocupando más ancho: el que va por fuera de una curva se abre, para no rozar al que viene por dentro
    const abre = dobla.map((d) => Math.min(5, Math.max(0, 130 * d)))
    let pista = eje.map(([x, z], i) => {
      const d = PISTA + (abre[Math.max(0, i - 1)] + 2 * abre[i] + abre[Math.min(n - 1, i + 1)]) / 4
      return [x + Math.sin(rumbos[i]) * d, z + Math.cos(rumbos[i]) * d]
    })
    // sin quiebres: se alisa y se devuelve lo que se achicó
    for (const k of [0.5, -0.52, 0.5, -0.52]) pista = pista.map((q, i) => (i && i < n - 1 ? [0, 1].map((e) => q[e] + k * ((pista[i - 1][e] + pista[i + 1][e]) / 2 - q[e])) : q))
    pista.forEach(([x, z], i) => {
      const [a, b] = [pista[Math.max(0, i - 1)], pista[Math.min(n - 1, i + 1)]]
      this.p.push([x, z, i && i < n - 1 ? rumboDe(b[0] - a[0], b[1] - a[1]) : rumbos[i], 1, ritmo])
    })
    this.via[1] = this.p.length - 1
    return this
  }

  /** De frente, en una curva suave, hasta otra pose. */
  curva(b: Pose, ritmo = RITMO.piso) {
    for (const { x, z, rumbo } of curvaEntre(this.ultima, b).slice(1)) this.p.push([x, z, rumbo, 1, ritmo])
    return this
  }

  /** Marcha atrás hasta otra pose, por la misma curva que haría de frente al volver de ahí. */
  reversa(b: Pose, ritmo = RITMO.reversa) {
    for (const { x, z, rumbo } of curvaEntre(b, this.ultima).reverse().slice(1)) this.p.push([x, z, rumbo, -1, ritmo])
    return this
  }

  listo() {
    return new Trayecto(this.p, this.via, this.cerradas)
  }
}

export class Trayecto {
  /** En metros, de punta a punta. */
  readonly largo: number
  /** Desde qué metro y hasta cuál va por el camino que comparten todos, y en cuáles está el medio de una curva cerrada. */
  readonly via: readonly [desde: number, hasta: number]
  readonly cerradas: number[]
  private n: number
  private x: Float32Array
  private z: Float32Array
  private rumbo: Float32Array
  private rodado: Float32Array
  /** Los metros andados hasta cada punto, y lo que se demora: metros partidos por el ritmo de cada parte. */
  private d: Float32Array
  private t: Float32Array

  constructor(p: Punto[], via: readonly [desde: number, hasta: number], cerradas: number[]) {
    const n = (this.n = p.length)
    const col = () => new Float32Array(n)
    ;[this.x, this.z, this.rumbo, this.rodado, this.d, this.t] = [col(), col(), col(), col(), col(), col()]
    p.forEach(([x, z, r, sentido, ritmo], i) => {
      this.x[i] = x
      this.z[i] = z
      this.rumbo[i] = r
      if (!i) return
      const l = Math.hypot(x - p[i - 1][0], z - p[i - 1][1])
      this.d[i] = this.d[i - 1] + l
      this.rodado[i] = this.rodado[i - 1] + l * sentido
      this.t[i] = this.t[i - 1] + l / ritmo
      // los rumbos, seguidos: sin saltos de una vuelta completa
      this.rumbo[i] -= Math.round((this.rumbo[i] - this.rumbo[i - 1]) / (2 * Math.PI)) * 2 * Math.PI
    })
    this.largo = this.d[n - 1]
    this.via = [this.d[via[0]], this.d[via[1]]]
    this.cerradas = cerradas.map((i) => this.d[i])
  }

  /** Dónde va a los `d` metros del comienzo. */
  a(d: number, sal: EnTrayecto) {
    let lo = 0
    let hi = this.n - 1
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1
      if (this.d[m] <= d) lo = m
      else hi = m
    }
    const k = Math.min(1, Math.max(0, (d - this.d[lo]) / (this.d[hi] - this.d[lo] || 1)))
    sal.x = this.x[lo] + (this.x[hi] - this.x[lo]) * k
    sal.z = this.z[lo] + (this.z[hi] - this.z[lo]) * k
    sal.rumbo = this.rumbo[lo] + (this.rumbo[hi] - this.rumbo[lo]) * k
    sal.rodado = this.rodado[lo] + (this.rodado[hi] - this.rodado[lo]) * k
  }

  /** Cada punto, con lo que se demora en llegar a él. */
  puntos() {
    return Array.from({ length: this.n }, (_, i) => ({ t: this.t[i], x: this.x[i], z: this.z[i], rumbo: this.rumbo[i], rodado: this.rodado[i] }))
  }

  private tiempoA(d: number) {
    let lo = 0
    let hi = this.n - 1
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1
      if (this.d[m] <= d) lo = m
      else hi = m
    }
    return this.t[lo] + (this.t[hi] - this.t[lo]) * Math.min(1, Math.max(0, (d - this.d[lo]) / (this.d[hi] - this.d[lo] || 1)))
  }

  /** Cuántos metros lleva a la fracción `f` de un viaje que termina a `hasta` metros del comienzo: parte y frena de a poco. */
  avance(f: number, hasta: number) {
    const t = this.tiempoA(Math.max(0, hasta)) * parteYFrena(f)
    let lo = 0
    let hi = this.n - 1
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1
      if (this.t[m] <= t) lo = m
      else hi = m
    }
    return this.d[lo] + (this.d[hi] - this.d[lo]) * Math.min(1, Math.max(0, (t - this.t[lo]) / (this.t[hi] - this.t[lo] || 1)))
  }
}

/** La fracción recorrida, si al principio y al final va más lento. */
function parteYFrena(f: number): number {
  const x = Math.min(1, Math.max(0, f))
  if (x > 0.5) return 1 - parteYFrena(1 - x)
  const [punta, lento] = [0.05, 0.12]
  const v = 1 / (1 - (1 - lento) * punta)
  return x < punta ? v * (lento * x + ((1 - lento) * x * x) / (2 * punta)) : v * (x - ((1 - lento) * punta) / 2)
}
