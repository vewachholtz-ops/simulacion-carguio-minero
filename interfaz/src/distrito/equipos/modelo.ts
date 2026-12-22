// Lo que entrega cada equipo detallado. Van en metros y en su propio lugar: el suelo en y = 0, el frente (por donde se
// mira mejor) hacia +z.
import * as THREE from 'three'
import type { V3 } from './obra'

/** Una parte del equipo que se nombra al verlo de cerca. */
export interface Parte {
  nombre: string
  texto: string
  en: V3
  /** Lo que se mueve con ella: su lugar va en las medidas de ese objeto, y la etiqueta lo acompaña. */
  sigue?: THREE.Object3D
}

export interface Modelo {
  grupo: THREE.Group
  /** Mueve lo que se mueve, a los `t` segundos. No se llama si el equipo está detenido. */
  animar?: (t: number) => void
  partes: Parte[]
  /** El tamaño para tocarlo, y el punto que se mira: centrado en x y z, desde `y`. */
  caja: { w: number; h: number; d: number; x?: number; y?: number; z?: number }
  /** Desde dónde se ve mejor: azimut respecto del frente y altura sobre el horizonte, en grados; distancia en metros. */
  vista: { azimut: number; altura: number; distancia: number }
}

/** Una parte que va en algo que se mueve. Su lugar se anota como las demás, en las medidas del modelo tal como quedó armado. */
export function pegada(a: THREE.Object3D, parte: Parte): Parte {
  a.updateWorldMatrix(true, false)
  const p = a.worldToLocal(new THREE.Vector3(...parte.en))
  return { ...parte, en: [p.x, p.y, p.z], sigue: a }
}

/** Corre la textura de una cinta a lo largo. */
export function correrTextura(m: THREE.Material, avance: number) {
  const map = (m as THREE.MeshStandardMaterial).map
  if (map) map.offset.x = avance % 1
}

/** Una copia del material con su propia textura, para que avance sin mover a las demás. */
export function materialQueCorre(m: THREE.MeshStandardMaterial) {
  const c = m.clone()
  c.userData = { ...m.userData }
  if (m.map) {
    c.map = m.map.clone()
    c.map.needsUpdate = true
  }
  return c
}
