// La vuelta de un camión: va vacío hasta la pala, se da vuelta y retrocede para que lo carguen, vuelve cargado al chancador
// (o al botadero), retrocede hasta el tope, levanta la tolva, vacía y parte de nuevo.
import { entrada } from './maniobras'
import type { Camino } from './relieve'
import { type Pose, Trazo } from './trayecto'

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

/** Un lugar donde los camiones cargan o vacían, y cómo se llega y se sale de él. */
export interface Sitio {
  lugar: Pose
  /** De dónde retroceden; si no hay, llegan de frente. */
  espera?: Pose
  /** Por dónde pasan entre el camino y su lugar. */
  entra?: Pose[]
  sale?: Pose[]
  /** Cuántos puntos antes del final dejan el camino, y cuántos más allá lo vuelven a tomar. */
  deja?: number
  toma?: number
}

/** En metros por segundo del reloj de los camiones. */
const VELOCIDAD = { camino: 34, maniobra: 13, reversa: 7 }
const PAUSA = { reversa: 1.4, carga: 46, vaciado: 15 }

export function armarVuelta(c: Camino, cargar: Sitio, vaciar: Sitio, velocidad = VELOCIDAD.camino): Vuelta {
  const P: number[][] = []
  let t = 0
  let rodado = 0
  const poner = (q: Pose, tolva: number, carga: number) => P.push([t, q.x, q.z, q.rumbo, rodado, tolva, carga])
  const andar = (trazo: Trazo, carga: number) => {
    const [t0, r0] = [t, rodado]
    for (const q of trazo.listo().puntos()) {
      ;[t, rodado] = [t0 + q.t, r0 + q.rodado]
      poner(q, 0, carga)
    }
  }
  const ir = (de: Sitio, a: Sitio, eje: Camino['puntos'], carga: number) => {
    const tramo = eje.slice(de.toma ?? 0, eje.length - (a.deja ?? 0))
    const trazo = new Trazo(de.lugar)
    for (const q of [...(de.sale ?? []), entrada(tramo)]) trazo.curva(q, VELOCIDAD.maniobra)
    trazo.camino(tramo, velocidad)
    for (const q of [...(a.entra ?? []), a.espera ?? a.lugar]) trazo.curva(q, VELOCIDAD.maniobra)
    andar(trazo, carga)
    if (!a.espera) return
    t += PAUSA.reversa
    andar(new Trazo(a.espera).reversa(a.lugar, VELOCIDAD.reversa), carga)
  }

  ir(vaciar, cargar, c.puntos, 0)
  const desde = t
  // la pala lo llena de a baldadas
  for (let k = 1; k <= 4; k++) {
    t += PAUSA.carga / 4
    poner(cargar.lugar, 0, k / 4)
  }
  const hasta = t
  ir(cargar, vaciar, [...c.puntos].reverse(), 1)
  t += 2
  poner(vaciar.lugar, 0, 1)
  t += PAUSA.vaciado * 0.4
  poner(vaciar.lugar, 1, 0.1)
  t += PAUSA.vaciado * 0.2
  poner(vaciar.lugar, 1, 0)
  t += PAUSA.vaciado * 0.4
  poner(vaciar.lugar, 0, 0)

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
  cargar: Sitio
  /** Dónde vacían: si hay más de un lugar, se turnan. */
  vaciar: Sitio[]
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
