// Cómo se arrima un camión a su lugar. En la pala y en el chancador la maniobra es la misma: llega de frente, dobla a la derecha,
// queda de espaldas a su lugar y retrocede. Así el que entra y el que sale no se cruzan, y nadie le pasa por encima a la pala.
import type { Camino } from './relieve'
import { PISTA, type Pose } from './trayecto'

export const RAD = Math.PI / 180
export const pose = (x: number, z: number, grados: number): Pose => ({ x, z, rumbo: grados * RAD })

/** A unos metros de una pose, hacia adelante y hacia la izquierda, y doblando unos grados. */
export function delante(p: Pose, metros: number, izquierda = 0, dobla = 0): Pose {
  const [ux, uz] = [Math.cos(p.rumbo), -Math.sin(p.rumbo)]
  return { x: p.x + metros * ux + izquierda * uz, z: p.z + metros * uz - izquierda * ux, rumbo: p.rumbo + dobla * RAD }
}

/** Donde empieza un camino, por la pista derecha. */
export function entrada([a, b]: Camino['puntos']): Pose {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
  return { x: a[0] - uz * PISTA, z: a[1] + ux * PISTA, rumbo: Math.atan2(-uz, ux) }
}

// ---------------------------------------------------------------- la pala

/** Una pala: su centro en la escena y hacia dónde mira, en radianes (0 es el este). */
export type Pala = Pose
/** El camión a la derecha de la pala, de espaldas al frente: ahí le llega el balde. */
export const cargando = (p: Pala) => delante(p, -10.4, -18.4, 168)
/** De dónde retrocede hasta la pala: el primero de la fila, que ya se dio vuelta. */
export const antesDeCargar = (p: Pala) => delante(p, -42.7, -51, 255)
/** Por donde llegan los demás, derecho hacia el frente. */
export const llegada = (p: Pala) => delante(p, -62, -26)

// ---------------------------------------------------------------- el chancador

/** De dónde retrocede a cualquiera de las dos bahías: a un lado de ellas, y de espaldas. */
export const antesDeVaciar = ([b]: Pose[]) => delante(b, 36, 28.6, 100)
