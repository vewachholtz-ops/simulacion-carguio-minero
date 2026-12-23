// Que los camiones del turno no se atraviesen. La simulación dice cuándo parte y cuándo llega cada uno, pero no sabe de choques:
// aquí el que sale cede el paso al que llega, y en el camino uno adelanta a otro solo cuando nadie viene de frente. Lo que se
// corre son metros o segundos; las horas de salida y de llegada no se tocan.
import type { Pose, Trayecto } from '../distrito/trayecto'

export const suave = (t: number) => {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}

/** ¿Dos camiones se topan? Con `aire`, además del cuerpo cuenta unos metros a la redonda. */
export function seTopan(a: Pose, b: Pose, aire = 0) {
  if ((b.x - a.x) ** 2 + (b.z - a.z) ** 2 > (29 + 3 * aire) ** 2) return false
  // de la punta a la cola mide 23,6 m, y su punto de referencia va 0,9 m delante del medio; de ancho, 13,2 m
  const [ca, sa, cb, sb] = [Math.cos(a.rumbo), Math.sin(a.rumbo), Math.cos(b.rumbo), Math.sin(b.rumbo)]
  const [dx, dz] = [b.x - a.x - 0.9 * (cb - ca), b.z - a.z + 0.9 * (sb - sa)]
  const [largo, ancho] = [11.8 + aire, 6.6 + aire / 2]
  const [c, s] = [Math.abs(ca * cb + sa * sb), Math.abs(ca * sb - sa * cb)]
  const [alLargo, alAncho] = [largo * (1 + c) + ancho * s, ancho * (1 + c) + largo * s]
  return Math.abs(dx * ca - dz * sa) < alLargo && Math.abs(dx * sa + dz * ca) < alAncho && Math.abs(dx * cb - dz * sb) < alLargo && Math.abs(dx * sb + dz * cb) < alAncho
}

// ---------------------------------------------------------------- ceder el paso

/** Una espera en medio de un viaje: cuándo se detiene, cuánto y en cuánto rato recupera lo perdido, en minutos. */
export interface Pausa {
  en: number
  dura: number
  vuelve: number
}

/** Lo que se demora en frenar o en partir, en minutos. */
const FRENO = 0.06
const rampa = (v: number) => (v <= -FRENO ? 0 : v >= FRENO ? v : (v + FRENO) ** 2 / (4 * FRENO))

/** El reloj propio de un viaje con una pausa: se detiene, espera y después corre un poco más rápido hasta ponerse al día. */
export const conPausa = (t: number, { en, dura, vuelve }: Pausa) => t - (rampa(t - en) - rampa(t - en - dura)) * (1 - suave((t - en - dura) / vuelve))

// ---------------------------------------------------------------- adelantar

/** Un viaje por el camino, de un camión. */
export interface Viaje {
  camion: number
  inicio: number
  fin: number
  ruta: Trayecto
  /** A cuántos metros termina. */
  hasta: number
  /** Cuántos metros lleva en el minuto t. */
  metros: (t: number) => number
}

/** La distancia entre dos que van por la misma pista, de centro a centro, en metros. */
const SEPARACION = 48
/** Cuánto se abre el que adelanta: lo justo para ocupar la otra pista. */
const ABIERTO = 14.6
/** La mitad de lo que toma adelantar, en minutos. */
const PASE = 0.2

/** Dos camiones que van cerca, en el mismo sentido. */
interface Pareja {
  a: Viaje
  b: Viaje
  desde: number
  hasta: number
  /** Quién va adelante al empezar: 1 si es `b`. */
  orden: 1 | -1
  /** Hasta qué metro del camino comparten la ruta. */
  comun: number
  /** Cuándo uno adelanta al otro, si lo hace. */
  pase?: number
}

export interface Corrimiento {
  /** Metros hacia adelante. */
  largo: number
  /** Metros hacia la izquierda de quien maneja, y cuánto dobla para irse para allá. */
  lado: number
  giro: number
}

/** El minuto en que `f` cruza de falso a verdadero entre a y b. */
function cuando(f: (t: number) => boolean, a: number, b: number) {
  for (let i = 0; i < 18; i++) {
    const m = (a + b) / 2
    if (f(m)) b = m
    else a = m
  }
  return b
}

/** Los metros por el camino que comparten todos (en la mina, el resto es la llegada). */
const porElCamino = (v: Viaje, t: number) => v.metros(t) - v.ruta.via[0]

export class Adelantos {
  /** Las parejas que se corren en cada minuto del turno. */
  private porMinuto: Pareja[][] = []

  /** `comun(a, b)`: hasta qué metro, contado desde que entran al camino, dos viajes del mismo sentido van por lo mismo. */
  constructor(sentidos: [Viaje[], Viaje[]], comun: (a: Viaje, b: Viaje) => number) {
    sentidos.forEach((viajes, k) => {
      const orden = [...viajes].sort((a, b) => a.inicio - b.inicio)
      const entra = orden.map((v) => cuando((t) => porElCamino(v, t) > 0, v.inicio, v.fin))
      orden.forEach((a, i) => {
        for (let j = i + 1; j < orden.length && orden[j].inicio < a.fin; j++) this.pareja(a, orden[j], Math.max(entra[i], entra[j]), comun(a, orden[j]), sentidos[1 - k])
      })
    })
  }

  private pareja(a: Viaje, b: Viaje, desde: number, comun: number, deFrente: Viaje[]) {
    const antes = Math.min(a.fin, b.fin)
    const pasa = (v: Viaje) => porElCamino(v, antes) > comun
    const hasta = pasa(a) || pasa(b) ? cuando((t) => Math.max(porElCamino(a, t), porElCamino(b, t)) > comun, desde, antes) : antes
    if (hasta <= desde) return
    const entre = (t: number) => porElCamino(b, t) - porElCamino(a, t)
    const [al, fin] = [entre(desde), entre(hasta)]
    const orden = al > 0 ? 1 : -1
    // el que llega antes queda primero en la fila: al final manda eso
    const cruza = al * fin < 0
    if (!cruza && Math.min(Math.abs(al), Math.abs(fin)) > SEPARACION * 1.6) return
    const pase = cruza ? this.elegir(orden > 0 ? a : b, cuando((t) => entre(t) * orden < 0, desde, hasta), desde, hasta, deFrente, entre) : undefined
    const nueva: Pareja = { a, b, desde, hasta, orden, comun, pase }
    // después de separarse todavía se acomodan un poco
    for (let m = Math.floor(desde); m <= antes; m++) (this.porMinuto[m] ??= []).push(nueva)
  }

  /** Cuándo adelanta `v`: lo más cerca posible de cuando lo alcanza, sin nadie de frente ni en una curva cerrada. */
  private elegir(v: Viaje, alcanza: number, desde: number, hasta: number, deFrente: Viaje[], entre: (t: number) => number) {
    // recién en el camino, y antes de llegar a la fila
    const [lo, hi] = [desde + PASE + 0.2, hasta - PASE - 0.45]
    if (lo >= hi) return (desde + hasta) / 2
    const largo = v.ruta.via[1] - v.ruta.via[0]
    const curvas = v.ruta.cerradas.map((d) => cuando((t) => v.metros(t) > d, v.inicio, v.fin))
    // con cada uno que viene se encuentra una sola vez
    const encuentros = deFrente.flatMap((o) => {
      if (o.fin < desde - 1 || o.inicio > hasta + 1) return []
      const [t0, t1] = [Math.max(v.inicio, o.inicio), Math.min(v.fin, o.fin)]
      const junta = (t: number) => porElCamino(v, t) / largo + porElCamino(o, t) / (o.ruta.via[1] - o.ruta.via[0]) > 1
      return t0 < t1 && !junta(t0) && junta(t1) ? [cuando(junta, t0, t1)] : []
    })
    let mejor = Math.min(hi, Math.max(lo, alcanza))
    let aire = -1
    for (let corre = 0; corre < 3; corre += 0.05)
      for (const t of corre ? [alcanza - corre, alcanza + corre] : [mejor]) {
        // tampoco tan lejos que uno tenga que correr demasiado para que cuadre
        if (t < lo || t > hi || (corre && Math.abs(entre(t)) > 75)) continue
        const libre = Math.min(PASE + 0.07, ...encuentros.map((e) => Math.abs(e - t)), ...curvas.map((e) => Math.abs(e - t)))
        if (libre > aire + 1e-6) [aire, mejor] = [libre, t]
        if (aire > PASE + 0.06) return mejor
      }
    return mejor
  }

  /** Cuánto se corre cada camión en el minuto t. */
  correr(t: number, sal: Corrimiento[]) {
    for (const { a, b, desde, orden, comun, pase } of this.porMinuto[Math.floor(t)] ?? []) {
      if (t < desde || t >= a.fin || t >= b.fin) continue
      const [ma, mb] = [a.metros(t), b.metros(t)]
      const [ka, kb] = [ma - a.ruta.via[0], mb - b.ruta.via[0]]
      const u = kb - ka
      const fase = pase === undefined ? -1 : Math.min(1, Math.max(-1, (t - pase) / PASE))
      // de -1 a 1 mientras adelanta: quién va primero
      const s = -Math.sin((fase * Math.PI) / 2) * orden
      const quiere = s * SEPARACION + Math.max(0, u * Math.sign(s) - SEPARACION) * s
      // al entrar al camino, al separarse y al llegar a su fila, cada uno va por donde le toca
      const manda = suave(Math.min(ka, kb) / 60) * suave((comun + 60 - Math.max(ka, kb)) / 60) * suave((a.hasta - ma) / 60) * suave((b.hasta - mb) / 60)
      const mitad = ((quiere - u) / 2) * manda
      sal[a.camion].largo -= mitad
      sal[b.camion].largo += mitad
      if (Math.abs(fase) >= 1) continue
      const pasa = orden > 0 ? a : b
      const lado = (f: number) => ABIERTO * suave((1 - Math.abs(f)) / 0.45)
      const dt = 0.01
      const veloz = (pasa.metros(t + dt) - pasa.metros(t - dt)) / (2 * dt) + (SEPARACION * Math.PI * Math.cos((fase * Math.PI) / 2)) / (4 * PASE)
      const x = sal[pasa.camion]
      // si adelanta a dos seguidos, se queda en la otra pista
      if (lado(fase) * manda <= x.lado) continue
      x.lado = lado(fase) * manda
      x.giro = Math.atan2((lado(fase + dt / PASE) - lado(fase - dt / PASE)) / (2 * dt), Math.max(60, veloz)) * manda
    }
  }
}
