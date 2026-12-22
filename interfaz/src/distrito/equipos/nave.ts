// Un edificio industrial visto por dentro: la losa, los pilares y las vigas a la vista, el puente grúa, y los muros, que
// solo se ven desde adentro (por fuera no tapan), como en una casa de muñecas. Los pilares de cada costado van aparte, para
// poder esconder los que quedan entre la cámara y el equipo.
import * as THREE from 'three'
import type { NombreMaterial } from '../materiales'
import { Obra, type V3 } from './obra'

export interface DefInterior {
  w: number
  d: number
  h: number
  /** Cada cuántos metros va un pilar. */
  paso?: number
  muro?: NombreMaterial
  /** Capacidad del puente grúa, para el letrero; sin grúa si no viene. */
  grua?: string
  /** Dónde va el puente, de 0 a 1 a lo largo. */
  puente?: number
  piso?: NombreMaterial
  zocalo?: number
}

/** Lo arma en `o`, menos las dos filas de pilares, que devuelve: `userData.fila` dice en qué z va cada una. */
export function interior(o: Obra, { w, d, h, paso = 13, muro = 'muro', grua, puente = 0.72, piso = 'loza', zocalo = 14 }: DefInterior): THREE.Object3D[] {
  const [x, z] = [w / 2, d / 2]
  o.caja(piso, w + 5, zocalo, d + 5, 0, 0.25 - zocalo, 0)
  // los muros miran hacia adentro
  const alto = h * 0.96
  o.cara(muro, [[-x, 0, -z], [x, 0, -z], [x, alto, -z], [-x, alto, -z]])
  o.cara(muro, [[x, 0, z], [-x, 0, z], [-x, alto, z], [x, alto, z]])
  o.cara(muro, [[-x, 0, z], [-x, 0, -z], [-x, alto, -z], [-x, alto, z]])
  o.cara(muro, [[x, 0, -z], [x, 0, z], [x, alto, z], [x, alto, -z]])
  for (const s of [-1, 1]) {
    // la franja de ventanas, también solo por dentro
    const v: V3[] = [[-x + 3, h * 0.66, s * (z - 0.12)], [x - 3, h * 0.66, s * (z - 0.12)], [x - 3, h * 0.76, s * (z - 0.12)], [-x + 3, h * 0.76, s * (z - 0.12)]]
    o.cara('ventana', s < 0 ? v : v.reverse())
  }
  const n = Math.max(2, Math.round(w / paso))
  const grueso = Math.min(0.9, 0.35 + h * 0.012)
  const px = (i: number) => -x + (w * i) / n
  // la cercha del techo, delgada: solo se insinúa
  for (let i = 0; i <= n; i++) o.barra('acero', [px(i), h, -z], [px(i), h, z], grueso * 0.5)
  const filas = [-z, z].map((pz) => {
    const f = new Obra()
    for (let i = 0; i <= n; i++) {
      f.viga('acero', [px(i), 0.2, pz], [px(i), h, pz], grueso)
      o.caja('hormigon', grueso * 2, 0.9, grueso * 2, px(i), 0.1, pz)
    }
    f.viga('acero', [-x, h, pz], [x, h, pz], grueso * 0.8)
    if (grua) f.viga('acero', [-x, h * 0.8, pz], [x, h * 0.8, pz], grueso * 1.1)
    // las diagonales de los extremos
    for (const i of [0, n - 1]) f.barra('acero', [px(i), 1, pz], [px(i + 1), h * 0.8, pz], 0.22)
    const fila = f.listo('fila')
    fila.userData.fila = pz
    return fila
  })
  if (grua) {
    const xp = -x + w * puente
    for (const s of [-1.5, 1.5]) o.caja('amarilloMaquina', 0.8, 1.7, d - 1, xp + s, h * 0.8 + 0.7, 0)
    for (const s of [-1, 1]) o.caja('amarilloMaquina', 5.4, 0.9, 1, xp, h * 0.8 + 0.5, s * (z - 0.8))
    o.caja('grisMaquina', 3.4, 1.3, 3.2, xp, h * 0.8 + 2.4, -z * 0.3).cil('aceroOscuro', 0.6, 2.4, xp, h * 0.8 + 4.1, -z * 0.3, { eje: 'z', lados: 14 })
    o.barra('aceroOscuro', [xp, h * 0.8 + 1, -z * 0.3], [xp, h * 0.56, -z * 0.3], 0.12).caja('rojoMaquina', 0.9, 1.3, 0.7, xp, h * 0.56 - 1.3, -z * 0.3)
    o.letrero(grua, 1, xp + 1.95, h * 0.8 + 1, z * 0.3, { giro: 90, fondo: '#e2b02f', letra: '#26241f' })
  }
  return filas
}
