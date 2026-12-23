// Dónde pasa el turno: el rajo Escondida Norte, con hasta ocho palas en su piso y el chancador en el borde. El terreno, el camino
// y las maniobras son los del gemelo.
import { antesDeCargar, antesDeVaciar, cargando, delante, entrada, llegada, pose } from '../distrito/maniobras'
import { cota, type Relieve } from '../distrito/relieve'
import { type EnTrayecto, type Pose, RITMO, Trazo, type Trayecto } from '../distrito/trayecto'
import type { Viaje } from './trafico'

export const CHANCADOR = 'CH-03'
/** Lo que en el gemelo ocupa el piso y el borde de este rajo: en el turno, las palas las pone la simulación. */
export const SIN = new Set(['PA-11', 'PA-12', 'PA-13', 'PA-14', 'PE-11'])

/** Las palas, en el orden en que se van sumando: las primeras quedan holgadas; las últimas, apretadas. */
export const PUESTOS: Pose[] = [
  pose(4328, -11215, 0),
  pose(4205, -11395, 90),
  pose(4050, -11190, 180),
  pose(4330, -11095, 20),
  pose(4050, -11315, 180),
  pose(4052, -11082, 180),
  pose(4326, -11330, 8),
  pose(4112, -11402, 95),
]

// ---------------------------------------------------------------- las rutas

/** Del centro de la pala, unos metros hacia donde maniobran los camiones: para mirarlos a los dos. */
export function delCamion(p: Pose) {
  const q = delante(p, -14, -14)
  return { x: q.x - p.x, z: q.z - p.z }
}

/** La calle del medio: los vacíos van al norte por el este, y los cargados vuelven al sur por el oeste. */
const NORTE = pose(4214, -11060, 90)
const SUR = pose(4174, -11070, -90)
interface Paso {
  /** Por dónde pasa desde el pie del camino hasta la llegada, y desde la pala de vuelta. */
  entra: Pose[]
  sale: Pose[]
  /** Si la fila llega hasta un cruce: desde qué lugar lo deja libre, y cuántos metros. */
  salta?: [lugar: number, metros: number]
}
const PASOS: Paso[] = [
  { entra: [pose(4238, -11070, 90), pose(4238, -11150, 90)], sale: [pose(4212, -11214, 182), pose(4174, -11176, -90), SUR] },
  { entra: [NORTE, pose(4214, -11210, 90)], sale: [pose(4178, -11250, -92), SUR], salta: [4, 48] },
  { entra: [pose(4194, -11060, 90), pose(4194, -11176, 90)], sale: [SUR], salta: [3, 32] },
  { entra: [], sale: [pose(4206, -11062, 182), pose(4174, -11030, -90)] },
  { entra: [pose(4194, -11060, 90), pose(4194, -11286, 90)], sale: [pose(4174, -11262, -90), SUR], salta: [3, 32] },
  { entra: [pose(4194, -11050, 90)], sale: [pose(4168, -11046, -80)] },
  { entra: [NORTE, pose(4220, -11270, 86)], sale: [pose(4212, -11329, 184), pose(4174, -11290, -90), SUR] },
  { entra: [pose(4194, -11060, 90), pose(4194, -11262, 98)], sale: [pose(4174, -11282, -84), SUR] },
]

export interface Rutas {
  /** Cargado: de cada pala a la fila del chancador. */
  ida: Trayecto[]
  /** Vacío: de cada bahía del chancador a la fila de cada pala. */
  vuelta: Trayecto[][]
  /** Marcha atrás: del primer lugar de la fila a la pala, y del de la fila del chancador a cada bahía. */
  aLaPala: Trayecto[]
  aLaBahia: Trayecto[]
  salta: Paso['salta'][]
  /** Hasta qué metro, contado desde que entran al camino, dos viajes van por lo mismo. */
  comun: (a: Viaje, b: Viaje) => number
}

export function trazarRutas(r: Relieve, bahias: Pose[], palas: number): Rutas {
  const eje = r.caminos!.find((c) => c.descarga === CHANCADOR)!.puntos
  const alReves = [...eje].reverse()
  const usados = PUESTOS.slice(0, palas)
  const espera = antesDeVaciar(bahias)
  const ida = usados.map((p, k) => {
    const t = new Trazo(cargando(p))
    for (const q of [...PASOS[k].sale, entrada(alReves)]) t.curva(q)
    // deja el camino un poco antes, para doblar con holgura
    return t.camino(alReves.slice(0, -2), RITMO.cargado).curva(espera, RITMO.maniobra).listo()
  })
  const vuelta = bahias.map((b) =>
    usados.map((p, k) => {
      const t = new Trazo(b).curva(entrada(eje), RITMO.maniobra).camino(eje, RITMO.vacio)
      for (const q of [...PASOS[k].entra, llegada(p)]) t.curva(q)
      return t.curva(antesDeCargar(p), RITMO.maniobra).listo()
    }),
  )
  // los que van a palas distintas se separan recién en el piso
  const separa = vuelta[0].map((a, i) => vuelta[0].map((b, j) => (i === j ? Infinity : seSeparan(a, b))))
  const aCual = new Map(vuelta.flatMap((v) => v.map((t, k) => [t, k])))
  return {
    ida,
    vuelta,
    aLaPala: usados.map((p) => new Trazo(antesDeCargar(p)).reversa(cargando(p)).listo()),
    // los últimos metros, derecho: al lado puede haber otro vaciando
    aLaBahia: bahias.map((b) => new Trazo(espera).reversa(delante(b, 20)).reversa(b).listo()),
    salta: usados.map((_, k) => PASOS[k].salta),
    comun: (a, b) => separa[aCual.get(a.ruta) ?? 0][aCual.get(b.ruta) ?? 0],
  }
}

/** A cuántos metros de haber entrado al camino dos trayectos ya van a más de un camión de ancho. */
function seSeparan(a: Trayecto, b: Trayecto) {
  const [p, q] = [{}, {}] as [EnTrayecto, EnTrayecto]
  for (let s = a.via[1] - a.via[0]; s < a.largo - a.via[0]; s += 5) {
    a.a(a.via[0] + s, p)
    b.a(b.via[0] + s, q)
    if (Math.hypot(p.x - q.x, p.z - q.z) > 15) return s
  }
  return a.largo - a.via[0]
}

/** La altura del piso bajo una pala: la del punto más alto de su suelo, para que el terreno no asome. */
export function pisoDePuesto(r: Relieve, p: Pose) {
  let alto = -Infinity
  for (let x = -24; x <= 24; x += 8)
    for (let z = -16; z <= 16; z += 8) {
      const q = delante(p, x, z)
      alto = Math.max(alto, cota(r, q.x, q.z))
    }
  return alto
}
