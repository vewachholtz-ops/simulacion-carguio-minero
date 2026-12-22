// La vuelta de un camión: va vacío hasta la pala, se da vuelta y retrocede para que lo carguen, vuelve cargado al chancador
// (o al botadero), retrocede hasta el tope, levanta la tolva, vacía y parte de nuevo.
import { type Camino } from './relieve'

/** Un lugar y hacia dónde mira: el rumbo es el giro alrededor de la vertical, con 0 hacia el este (+x). */
export interface Pose {
  x: number
  z: number
  rumbo: number
}

export interface Vuelta {
  /** El momento de cada punto, en segundos desde que parte vacío. */
  t: Float32Array
  x: Float32Array
  z: Float32Array
  rumbo: Float32Array
  /** Cuánto llevan rodado las ruedas (baja al retroceder). */
  rodado: Float32Array
  /** La tolva: 0 abajo, 1 arriba. */
  tolva: Float32Array
  /** La carga: 0 vacío, 1 lleno. */
  carga: Float32Array
  dura: number
  /** Cuándo empieza y termina de cargar. */
  cargando: [number, number]
}

/** Cuánto se aparta cada sentido del eje del camino, en metros. */
export const PISTA = 7.4
/** En metros por segundo del reloj de los camiones. */
const VELOCIDAD = { camino: 34, maniobra: 13, reversa: 7 }
const PAUSA = { carga: 46, vaciado: 15 }
/** Cuánto avanza de frente antes de retroceder hasta su lugar. */
const RETROCESO = 44

export function armarVuelta(c: Camino, cargar: Pose, vaciar: Pose, velocidad = VELOCIDAD.camino): Vuelta {
  const P: number[][] = []
  let t = 0
  let rodado = 0
  const poner = (x: number, z: number, rumbo: number, tolva: number, carga: number) => P.push([t, x, z, rumbo, rodado, tolva, carga])

  const eje = c.puntos
  /** Un sentido del camino, por su pista. */
  const lado = (alReves: boolean, carga: number) => {
    const p = alReves ? [...eje].reverse() : eje
    p.forEach(([x, z], i) => {
      const [ax, az] = p[Math.max(0, i - 1)]
      const [bx, bz] = p[Math.min(p.length - 1, i + 1)]
      const l = Math.hypot(bx - ax, bz - az) || 1
      const [ux, uz] = [(bx - ax) / l, (bz - az) / l]
      const [px, pz] = [x - uz * PISTA, z + ux * PISTA]
      if (i) avanzar(Math.hypot(px - P[P.length - 1][1], pz - P[P.length - 1][2]), velocidad, 1)
      poner(px, pz, Math.atan2(-uz, ux), 0, carga)
    })
  }
  const avanzar = (d: number, v: number, sentido: number) => {
    t += d / v
    rodado += d * sentido
  }
  const ultima = (): Pose => {
    const u = P[P.length - 1]
    return { x: u[1], z: u[2], rumbo: u[3] }
  }
  const dir = (r: number) => [Math.cos(r), -Math.sin(r)]
  /** Una curva suave de una pose a otra, siempre de frente. */
  const curva = (b: Pose, carga: number) => {
    const a = ultima()
    const d = Math.hypot(b.x - a.x, b.z - a.z)
    const k = Math.max(12, d * 0.46)
    const [ax, az] = dir(a.rumbo)
    const [bx, bz] = dir(b.rumbo)
    const p = [[a.x, a.z], [a.x + ax * k, a.z + az * k], [b.x - bx * k, b.z - bz * k], [b.x, b.z]]
    const en = (s: number) => [0, 1].map((e) => (1 - s) ** 3 * p[0][e] + 3 * (1 - s) ** 2 * s * p[1][e] + 3 * (1 - s) * s * s * p[2][e] + s ** 3 * p[3][e])
    const n = Math.max(6, Math.round(d / 3))
    let antes = p[0]
    for (let i = 1; i <= n; i++) {
      const q = en(i / n)
      avanzar(Math.hypot(q[0] - antes[0], q[1] - antes[1]), VELOCIDAD.maniobra, 1)
      const s = en(Math.min(1, i / n + 0.02))
      const r = i === n ? b.rumbo : Math.atan2(-(s[1] - q[1]), s[0] - q[0])
      poner(q[0], q[1], r, 0, carga)
      antes = q
    }
  }
  /** Llega a su lugar: pasa de largo, se alinea y retrocede. */
  const arrimarse = (l: Pose, carga: number) => {
    const [dx, dz] = dir(l.rumbo)
    curva({ x: l.x + dx * RETROCESO, z: l.z + dz * RETROCESO, rumbo: l.rumbo }, carga)
    t += 1.4
    const n = 10
    for (let i = 1; i <= n; i++) {
      avanzar(RETROCESO / n, VELOCIDAD.reversa, -1)
      const s = RETROCESO * (1 - i / n)
      poner(l.x + dx * s, l.z + dz * s, l.rumbo, 0, carga)
    }
  }

  lado(false, 0)
  arrimarse(cargar, 0)
  const desde = t
  // la pala lo llena de a baldadas
  for (let k = 1; k <= 4; k++) {
    t += PAUSA.carga / 4
    poner(cargar.x, cargar.z, cargar.rumbo, 0, k === 1 ? 0.25 : k / 4)
  }
  const hasta = t
  const salida = (alReves: boolean): Pose => {
    const p = alReves ? [...eje].reverse() : eje
    const l = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) || 1
    const [ux, uz] = [(p[1][0] - p[0][0]) / l, (p[1][1] - p[0][1]) / l]
    return { x: p[0][0] - uz * PISTA, z: p[0][1] + ux * PISTA, rumbo: Math.atan2(-uz, ux) }
  }
  curva(salida(true), 1)
  lado(true, 1)
  arrimarse(vaciar, 1)
  t += 2
  poner(vaciar.x, vaciar.z, vaciar.rumbo, 0, 1)
  t += PAUSA.vaciado * 0.4
  poner(vaciar.x, vaciar.z, vaciar.rumbo, 1, 0.1)
  t += PAUSA.vaciado * 0.2
  poner(vaciar.x, vaciar.z, vaciar.rumbo, 1, 0)
  t += PAUSA.vaciado * 0.4
  poner(vaciar.x, vaciar.z, vaciar.rumbo, 0, 0)
  curva(salida(false), 0)

  // los rumbos, seguidos: sin saltos de una vuelta completa
  for (let i = 1; i < P.length; i++) {
    const d = P[i][3] - P[i - 1][3]
    P[i][3] -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI
  }
  const col = (k: number) => Float32Array.from(P, (p) => p[k])
  return { t: col(0), x: col(1), z: col(2), rumbo: col(3), rodado: col(4), tolva: col(5), carga: col(6), dura: t, cargando: [desde, hasta] }
}

export interface EnVuelta {
  x: number
  z: number
  rumbo: number
  rodado: number
  tolva: number
  carga: number
}

/** Dónde va un camión a los `t` segundos de su vuelta. */
export function enVuelta(v: Vuelta, t: number, sal: EnVuelta) {
  const s = ((t % v.dura) + v.dura) % v.dura
  let lo = 0
  let hi = v.t.length - 1
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1
    if (v.t[m] <= s) lo = m
    else hi = m
  }
  const k = Math.min(1, Math.max(0, (s - v.t[lo]) / (v.t[hi] - v.t[lo] || 1)))
  const en = (a: Float32Array) => a[lo] + (a[hi] - a[lo]) * k
  sal.x = en(v.x)
  sal.z = en(v.z)
  sal.rumbo = en(v.rumbo)
  sal.rodado = en(v.rodado)
  sal.tolva = en(v.tolva)
  sal.carga = en(v.carga)
  return sal
}

// ---------------------------------------------------------------- la flota: que dos camiones nunca se topen

export interface Ruta {
  camino: Camino
  cargar: Pose
  /** Dónde vacían: si hay más de un lugar, se turnan. */
  vaciar: Pose[]
}

/** Un camión: su vuelta y en qué momento de ella parte. */
export interface Turno {
  vuelta: Vuelta
  fase: number
}

/** Cada cuánto pasa un camión por un punto de su ruta, en segundos: lo que toma arrimarse a la pala, cargar y salir, y algo más. */
export const CADA = 80
/** Lo que ocupa un camión, con su espacio: a lo largo y al ancho, en metros. */
const ESPACIO = { largo: 25, ancho: 14 }

/** ¿Dos camiones se topan? Se mira desde los dos: el que viene de frente por la otra pista no molesta. */
export function chocan(a: Pose, b: Pose) {
  const [dx, dz] = [b.x - a.x, b.z - a.z]
  if (Math.abs(dx) > ESPACIO.largo || Math.abs(dz) > ESPACIO.largo) return false
  return [a.rumbo, b.rumbo].every((r) => {
    const [c, s] = [Math.cos(r), Math.sin(r)]
    return Math.abs(dx * c - dz * s) < ESPACIO.largo && Math.abs(dx * s + dz * c) < ESPACIO.ancho
  })
}

const MOMENTOS = Array.from({ length: CADA }, (_, i) => i)
const donde = ({ vuelta, fase }: Turno, t: number) => enVuelta(vuelta, t + fase, {} as EnVuelta)

/** Los camiones de una ruta, a `CADA` segundos uno de otro: la vuelta dura justo eso por la cantidad, ajustando la velocidad en el camino. */
function repartir({ camino, cargar, vaciar }: Ruta): Turno[] {
  const V = VELOCIDAD.camino
  const medidas = vaciar.map((lugar) => {
    const [normal, doble] = [V, V * 2].map((v) => armarVuelta(camino, cargar, lugar, v).dura)
    const andando = (normal - doble) * 2
    return { andando, quieto: normal - andando }
  })
  const total = Math.max(...medidas.map((m) => m.andando + m.quieto))
  // lo menos que puede durar, sin que se vea que corren
  const apurado = Math.max(...medidas.map((m) => m.andando / 1.4 + m.quieto))
  const n = Math.max(1, Math.round(total / CADA), Math.ceil(apurado / CADA))
  const vueltas = vaciar.map((lugar, i) => armarVuelta(camino, cargar, lugar, (V * medidas[i].andando) / (n * CADA - medidas[i].quieto)))
  return Array.from({ length: n }, (_, k) => ({ vuelta: vueltas[k % vueltas.length], fase: k * CADA }))
}

/**
 * Los camiones de cada ruta. Todas despachan al mismo ritmo, así lo que pasa en un ciclo de `CADA` segundos se repite igual
 * para siempre: basta con elegir en qué momento parte cada ruta para que no se topen en los cruces ni en los tramos que comparten.
 */
export function programar(rutas: Ruta[]): Turno[][] {
  const puestos: Turno[] = []
  return rutas.map((ruta) => {
    const turnos = repartir(ruta)
    const otros = MOMENTOS.map((t) => puestos.map((x) => donde(x, t)))
    let mejor = { corre: 0, topes: Infinity }
    for (let corre = 0; corre < CADA && mejor.topes > 0; corre++) {
      let topes = 0
      for (const t of MOMENTOS)
        for (const x of turnos) {
          const a = donde(x, t + corre)
          topes += otros[t].filter((b) => chocan(a, b)).length
        }
      if (topes < mejor.topes) mejor = { corre, topes }
    }
    for (const x of turnos) x.fase += mejor.corre
    puestos.push(...turnos)
    return turnos
  })
}
