// El chancador primario, abierto en corte: los camiones vacían por atrás, a nivel del suelo; al medio, el cono que gira
// y muele la roca contra las paredes; abajo, el alimentador de placas y la correa que sube por la zanja hasta el terreno.
import * as THREE from 'three'
import { MAT } from '../materiales'
import { type Modelo, correrTextura, materialQueCorre } from './modelo'
import { Obra, type V3 } from './obra'

/** El piso de la excavación, y dónde vuelve a salir la correa al terreno. */
export const FONDO = 27
export const LARGO_ZANJA = 112
/** Los hoyos que hay que abrir en el terreno, en el plano del chancador: centro (x, z) y medio tamaño. */
export const EXCAVACION: { x: number; z: number; mx: number; mz: number }[] = [
  { x: 0, z: 16, mx: 32, mz: 26 },
  { x: 0, z: 42 + (LARGO_ZANJA - 42) / 2, mx: 6.4, mz: (LARGO_ZANJA - 42) / 2 },
]
/** Dónde se paran a vaciar los camiones: el centro de cada uno, mirando hacia -z. */
export const BAHIAS: [x: number, z: number][] = [
  [-8.5, -21.5],
  [8.5, -21.5],
]

const alAzar = (i: number, j: number) => (Math.abs(Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1) - 0.5

export function chancador(codigo: string): Modelo {
  const o = new Obra()
  const H = FONDO

  // ---- la excavación: muro de tierra armada atrás y a los lados, talud adelante, piso de hormigón
  const [X, Z0, Z1] = [32, -10, 42]
  o.cara('panelTierra', [[-X, -H, Z0], [-13, -H, Z0], [-13, 0, Z0], [-X, 0, Z0]]).cara('panelTierra', [[13, -H, Z0], [X, -H, Z0], [X, 0, Z0], [13, 0, Z0]])
  o.cara('panelTierra', [[-X, -H, Z1], [-X, -H, Z0], [-X, 0, Z0], [-X, 0, Z1]]).cara('panelTierra', [[X, -H, Z0], [X, -H, Z1], [X, 0, Z1], [X, 0, Z0]])
  const pieTalud = Z1 - 15
  for (const s of [-1, 1]) {
    const a: V3[] = [[s * 6.4, -H, pieTalud], [s * X, -H, pieTalud], [s * X, 0, Z1], [s * 6.4, 0, Z1]]
    o.cara('ripio', s > 0 ? a.reverse() : a)
  }
  o.caja('loza', X * 2, 1, Z1 - Z0, 0, -H - 1, (Z0 + Z1) / 2)
  // la zanja de la correa: sube pareja hasta el terreno
  const [zb, ybelt] = [6, -H + 1.6]
  const finZanja = LARGO_ZANJA
  const subida = (-ybelt + 6) / (finZanja + 6 - zb)
  const yCorrea = (z: number) => ybelt + Math.max(0, z - zb) * subida
  const n = 10
  for (let k = 0; k < n; k++) {
    const za = pieTalud + ((finZanja - pieTalud) * k) / n
    const zc = pieTalud + ((finZanja - pieTalud) * (k + 1)) / n
    const pa = Math.min(-0.1, yCorrea(za) - 2.2)
    const pc = Math.min(-0.1, yCorrea(zc) - 2.2)
    o.cara('loza', [[-6.4, pa, za], [-6.4, pc, zc], [6.4, pc, zc], [6.4, pa, za]])
    o.cara('hormigon', [[-6.4, pa, za], [-6.4, 0, za], [-6.4, 0, zc], [-6.4, pc, zc]], true)
    o.cara('hormigon', [[6.4, pa, za], [6.4, pc, zc], [6.4, 0, zc], [6.4, 0, za]], true)
  }
  o.cara('loza', [[-6.4, -H, pieTalud - 1], [-6.4, Math.min(-0.1, yCorrea(pieTalud) - 2.2), pieTalud], [6.4, Math.min(-0.1, yCorrea(pieTalud) - 2.2), pieTalud], [6.4, -H, pieTalud - 1]])
  for (const s of [-1, 1]) {
    o.caja('hormigon', 0.7, 0.7, finZanja - Z1, s * 6.75, -0.1, (finZanja + Z1) / 2)
    o.baranda([[s * 6.75, 0.6, Z1], [s * 6.75, 0.6, finZanja]])
    o.caja('hormigon', 0.7, 1, Z1 - Z0, s * (X + 0.3), -0.2, (Z0 + Z1) / 2)
    o.baranda([[s * (X + 0.3), 0.8, Z0], [s * (X + 0.3), 0.8, Z1], [s * 6.75, 0.8, Z1 + 0.3]])
    o.baranda([[s * (X + 0.3), 0.2, Z0], [s * 21, 0.2, Z0]])
  }

  // ---- la losa donde maniobran los camiones y los topes de cada bahía
  o.caja('ripio', 100, 9, 62, 0, -8.8, Z0 - 31)
  o.caja('loza', 40, 0.3, 24, 0, 0.12, Z0 - 12)
  for (const [bx] of BAHIAS) {
    o.caja('hormigon', 13, 1.7, 1.9, bx, 0.2, Z0 - 0.95).caja('peligro', 13.05, 0.9, 1.95, bx, 1.05, Z0 - 0.95)
    for (const s of [-1, 1]) {
      o.caja('hormigon', 1.2, 3.6, 2.4, bx + s * 6.9, 0.2, Z0 - 0.4).cil('amarillo', 0.16, 5, bx + s * 7, 0.2, Z0 - 3.4, { lados: 8 })
      o.caja('blanco', 0.16, 0.14, 26, bx + s * 7, 0.36, Z0 - 16)
    }
    o.caja('aceroOscuro', 0.8, 2, 0.5, bx + 7, 5, Z0 - 3.4).bola('balizaVerde', 0.26, bx + 7, 5.5, Z0 - 3.72).bola('goma', 0.24, bx + 7, 6.3, Z0 - 3.68)
  }

  // ---- el cuerpo de hormigón, cortado al medio (en z = 0)
  const izq: [number, number][] = [[-20, 0.2], [-16, 0.2], [-6.4, -8.6], [-6.4, -16.6], [-8.2, -17.6], [-8.2, -22], [-3.6, -24.4], [-3.6, -H], [-20, -H]]
  const der: [number, number][] = [[16, 0.2], [18.5, 0.2], [18.5, -8], [11, -11], [11, -H], [3.6, -H], [3.6, -24.4], [8.2, -22], [8.2, -17.6], [6.4, -16.6], [6.4, -8.6]]
  for (const perfil of [izq, der]) {
    o.prisma('hormigon', perfil, Z0, 0)
    tapaDeCorte(o, perfil, 0.03)
  }
  o.cara('hormigon', [[-16, -H, Z0 + 0.4], [16, -H, Z0 + 0.4], [16, 0.2, Z0 + 0.4], [-16, 0.2, Z0 + 0.4]])
  // la tolva: planchas de acero que se cierran hacia el chancador
  const boca = -8.6
  o.cara('aceroGastado', [[-16, 0.1, Z0], [-6.4, boca, -6], [6.4, boca, -6], [16, 0.1, Z0]], true)
  o.cara('aceroGastado', [[-16, 0.1, Z0], [-16, 0.1, 0], [-6.4, boca, 0], [-6.4, boca, -6]], true)
  o.cara('aceroGastado', [[16, 0.1, 0], [16, 0.1, Z0], [6.4, boca, -6], [6.4, boca, 0]], true)
  for (let k = 0; k < 7; k++) o.barra('aceroOscuro', [-13.4 + k * 4.4, -0.9, Z0 + 0.8], [-5.2 + k * 1.75, boca + 0.5, -5.6], 0.34, 0.2)
  o.barra('peligro', [-16, 0.35, 0.1], [-20, 0.35, 0.1], 0.5, 0.4).barra('peligro', [16, 0.35, 0.1], [18.5, 0.35, 0.1], 0.5, 0.4)

  // ---- el chancador: la carcasa cortada, los cóncavos, la araña
  const cavidad: [number, number][] = [[5.3, -8.7], [5, -10.4], [4.5, -12.6], [3.95, -14.8], [3.55, -16.4]]
  o.torno('grisMaquina', [[6.3, -8.5], [6.3, -11.6], [6, -12], [6, -16.4], [5.4, -17.4], [4.2, -17.6], [4.2, -16.6], ...[...cavidad].reverse().map(([r, y]): [number, number] => [r + 0.5, y]), [5.8, -8.5], [6.3, -8.5]], 0, 0, 0, { lados: 48, desde: 90, arco: 180, corte: 'corte' })
  o.torno('bronce', cavidad.map(([r, y]) => [r, y] as [number, number]), 0, 0, 0, { lados: 48, desde: 90, arco: 180, afuera: -1 })
  o.torno('aceroOscuro', [...cavidad.map(([r, y]): [number, number] => [r, y]), ...[...cavidad].reverse().map(([r, y]): [number, number] => [r + 0.5, y])], 0, 0, 0, { lados: 48, desde: 90, arco: 180, corte: 'aceroOscuro' })
  for (let k = 0; k <= 12; k++) {
    const a = Math.PI * (0.5 + k / 12)
    o.cil('aceroOscuro', 0.17, 0.5, Math.sin(a) * 6.02, -11.9, Math.cos(a) * 6.02, { lados: 6 })
  }
  // la araña: el puente que sostiene el cono por arriba
  for (const s of [-1, 1]) {
    o.prisma('amarilloMaquina', [[s * 1.1, -7.5], [s * 5.9, -8.5], [s * 6.3, -8.5], [s * 6.3, -7.5], [s * 4.6, -6.9], [s * 1.1, -6]], -0.8, 0.8)
  }
  o.torno('amarilloMaquina', [[0, -5.6], [1.2, -5.7], [1.5, -6.2], [1.5, -7.9], [0.8, -8.2]], 0, 0, 0, { lados: 24 })

  // ---- abajo: el buzón, el alimentador de placas y el chute
  o.cara('aceroGastado', [[-8.2, -17.6, -5], [-8.2, -22, -5], [8.2, -22, -5], [8.2, -17.6, -5]], true)
  o.cara('aceroGastado', [[-8.2, -22, -5], [-3.6, -24.4, -3.6], [3.6, -24.4, -3.6], [8.2, -22, -5]], true)
  for (const s of [-1, 1]) {
    o.caja('azulMaquina', 0.5, 1.5, 15, s * 2.5, -24.2, 2.6).caja('grisMaquina', 0.24, 1.3, 9, s * 2.1, -22.9, 4.6)
    for (let k = 0; k < 5; k++) o.caja('azulMaquina', 0.5, 2.8, 0.5, s * 2.5, -H, -3.4 + k * 3.2)
  }
  for (const z of [-4.4, 9.6]) o.cil('aceroOscuro', 0.62, 4.4, 0, -23.6, z, { eje: 'x', lados: 14 })
  o.motor(5.2, -24.6, 9.6, 0.8, 2.2, 'azulMaquina', 180).cil('aceroOscuro', 0.3, 2.4, 3.6, -23.6, 9.6, { eje: 'x', lados: 10 })
  o.cara('grisMaquina', [[-2.4, -23, 10.6], [2.4, -23, 10.6], [1.5, ybelt + 1, 11.6], [-1.5, ybelt + 1, 11.6]], true)
  for (const s of [-1, 1]) o.cara('grisMaquina', [[s * 2.4, -23, 8.6], [s * 2.4, -23, 10.6], [s * 1.5, ybelt + 1, 11.6], [s * 1.5, ybelt + 1, 8.6]], true)

  // ---- la transmisión, a la derecha: el motor y el eje que mueve el cono
  o.cil('cromo', 0.42, 8.6, 6.4, -18.8, 0.2, { eje: 'x', lados: 14 }).cil('grisMaquina', 1, 2.2, 5.4, -18.8, 0.2, { eje: 'x', lados: 18 })
  o.motor(14.6, -20.7, 0.2, 1.5, 4.2, 'azulMaquina', 180).cil('amarilloMaquina', 0.8, 1.2, 11.7, -18.8, 0.2, { eje: 'x', lados: 18 })
  o.caja('acero', 9, 0.4, 7, 15.6, -21.2, 1)
  for (const [x, z] of [[11.6, 4], [19.6, 4], [19.6, -2]]) o.viga('acero', [x, -H, z], [x, -21.1, z], 0.5)
  o.baranda([[11.2, -20.8, 4.5], [20.1, -20.8, 4.5], [20.1, -20.8, -2.5]])

  // ---- la correa de descarga
  o.en({ x: 0, y: 0, z: 0 }, () => {
    const largo = finZanja + 6 - zb
    const tramos = Math.round(largo / 3)
    for (let k = 0; k <= tramos; k++) {
      const z = zb + (largo * k) / tramos
      const y = yCorrea(z)
      const base = z > pieTalud ? Math.min(-0.1, y - 2.2) : -H
      for (const s of [-1, 1]) o.barra('acero', [s * 1.35, base, z], [s * 1.35, y - 0.4, z], 0.16).barra('acero', [s * 0.45, y - 0.42, z], [s * 1.25, y - 0.05, z], 0.16, 0.2)
      o.barra('acero', [-1.35, y - 0.5, z], [1.35, y - 0.5, z], 0.18)
    }
    for (const s of [-1, 1]) o.barra('verdeMaquina', [s * 1.35, yCorrea(zb) - 0.3, zb], [s * 1.35, yCorrea(finZanja + 6) - 0.3, finZanja + 6], 0.2, 0.34)
    o.pasarela([2.5, yCorrea(zb) - 0.4, zb], [2.5, yCorrea(finZanja + 6) - 0.4, finZanja + 6], 1.2, 'derecho')
    o.cil('aceroOscuro', 0.55, 2.4, 0, yCorrea(zb) - 0.45, zb - 0.6, { eje: 'x', lados: 14 })
  })
  for (const z of [28, 62, 92]) o.caja('grisMaquina', 0.3, 3, 0.3, -5.4, yCorrea(z) - 2.2, z).caja('luz', 0.3, 0.16, 1, -5.1, yCorrea(z) + 0.7, z)

  // ---- la torre de transferencia, donde empiezan las correas largas
  const zt = finZanja + 9
  o.caja('loza', 26, 6, 24, 0, -5.8, zt)
  for (const x of [-7, 7]) for (const z of [zt - 6, zt + 6]) o.viga('acero', [x, 0, z], [x, 17, z], 0.6)
  for (const y of [5.4, 11, 17]) {
    for (const z of [zt - 6, zt + 6]) o.viga('acero', [-7, y, z], [7, y, z], 0.46)
    for (const x of [-7, 7]) o.viga('acero', [x, y, zt - 6], [x, y, zt + 6], 0.46)
  }
  for (const s of [-1, 1]) o.barra('acero', [s * 7, 0, zt - 6], [s * 7, 5.4, zt + 6], 0.2).barra('acero', [-7, 5.4, zt + s * 6], [7, 11, zt + s * 6], 0.2)
  o.plataforma(0, 5.6, zt, 14, 12, 'n').plataforma(0, 11.2, zt, 14, 12)
  o.caja('techoAzul', 15.4, 5.6, 13.2, 0, 11.5, zt).caja('techoGris', 16, 0.4, 13.8, 0, 17.1, zt)
  o.caja('verdeMaquina', 3, 5, 3, 0, 5.8, zt + 1).motor(4.6, 5.8, zt + 1, 0.8, 2.2, 'azulMaquina', 180)
  o.escala([8.4, 0.2, zt + 5], [8.4, 5.6, zt - 3], 1.1).escala([8.4, 5.6, zt - 3], [8.4, 11.2, zt + 5], 1.1)
  o.letrero(codigo, 2.4, 0, 13, zt + 6.72)

  // ---- la sala de control, mirando a la tolva
  o.en({ x: -25, z: Z0 + 5 }, () => {
    o.caja('loza', 11, 28, 10, 0, -27.6, 0)
    for (const x of [-4, 4]) for (const z of [-3.4, 3.4]) o.viga('acero', [x, 0, z], [x, 5, z], 0.5)
    o.caja('blanco', 10, 0.5, 9, 0, 5, 0).caja('techoBlanco', 9.4, 1.2, 8.4, 0, 5.5, 0).caja('vidrio', 9.5, 1.9, 8.5, 0, 6.7, 0).caja('techoBlanco', 9.4, 0.8, 8.4, 0, 8.6, 0).caja('verdeMaquina', 10.4, 0.5, 9.4, 0, 9.4, 0)
    for (const x of [-4.6, -1.6, 1.6, 4.6]) for (const s of [-1, 1]) o.caja('blanco', 0.24, 1.9, 0.16, x, 6.7, s * 4.28)
    for (const z of [-4.1, -1.4, 1.4, 4.1]) o.caja('blanco', 0.16, 1.9, 0.24, 4.78, 6.7, z)
    o.plataforma(6, 5.4, 0, 2, 9, 'o').escala([6, 0.2, 10.4], [6, 5.4, 4.6], 1)
    o.cil('acero', 0.08, 5, -3, 9.8, 0, { lados: 6 }).bola('baliza', 0.2, -3, 15, 0).caja('grisMaquina', 1.8, 1, 1.4, 2.4, 9.9, -1.6)
    o.letrero(codigo, 1.5, 0, 3, 4.6)
  })

  // ---- el pórtico para sacar el cono, y la escalera por fuera
  for (const s of [-1, 1]) {
    const x = s < 0 ? -18.3 : 17.4
    for (const z of [-7.4, 5.4]) o.barra('amarilloMaquina', [x, z < 0 ? 0.2 : 0.2, z], [x, 24, -1 + (z < 0 ? -1.6 : 1.6)], 0.9)
    o.caja('hormigon', 2.4, FONDO, 2.2, x, 0.2 - FONDO, 5.4)
    o.barra('amarilloMaquina', [x, 11, -5], [x, 11, 3], 0.6)
  }
  for (const z of [-2.4, 0.4]) o.caja('amarilloMaquina', 38, 1.6, 0.8, -0.4, 24, z)
  o.caja('grisMaquina', 3.4, 1.5, 4.4, 4, 25.6, -1).cil('aceroOscuro', 0.7, 2.2, 4, 27.4, -1, { eje: 'x', lados: 14 })
  o.barra('aceroOscuro', [4, 25.6, -1], [4, 15, -1], 0.14).caja('rojoMaquina', 1, 1.6, 0.8, 4, 13.4, -1).aro('aceroOscuro', 0.5, 0.14, 4, 12.9, -1, { eje: 'z', seg: 16 })
  o.letrero(`${codigo} · 60 t`, 1.1, -9, 24.25, 0.83, { fondo: '#e2b02f', letra: '#26241f' })
  for (let k = 0; k < 4; k++) {
    const y0 = -H + k * 6.8
    const [za, zc] = k % 2 ? [14, 5] : [5, 14]
    o.escala([24.4 + (k % 2) * 1.6, y0, za], [24.4 + (k % 2) * 1.6, y0 + 6.8, zc], 1.2)
    o.plataforma(25.2, y0 + 6.8, k % 2 ? 3.6 : 15.4, 4, 2.6, k % 2 ? 's' : 'n')
  }
  for (const x of [23, 27.4]) for (const z of [2.2, 16.8]) o.viga('acero', [x, -H, z], [x, 1.4, z], 0.4)
  o.pasarela([27.4, 0.2, 3.6], [31.6, 0.2, 3.6], 1.6)

  // ---- lo que da vida: un cono de repuesto, el captador de polvo, gente y luces
  o.en({ x: 19, y: -H, z: 26 }, () => {
    o.torno('aceroOscuro', [[0, 0.4], [3.1, 0.4], [3.1, 1], [2.3, 4.4], [1.4, 7.4], [0.9, 7.6], [0, 7.6]], 0, 0, 0, { lados: 32 })
    for (const s of [-1, 1]) o.caja('oxido', 0.6, 0.4, 7, s * 1.8, 0, 0)
  })
  o.en({ x: -23.5, y: -H, z: 7 }, () => {
    for (const x of [-2.6, 2.6]) for (const z of [-2.6, 2.6]) o.viga('acero', [x, 0, z], [x, 5, z], 0.34)
    o.caja('techoCeleste', 6, 7, 6, 0, 5, 0)
    for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) o.torno('grisMaquina', [[0.3, 2.4], [1.4, 5]], x, 0, z, { lados: 12 })
    o.cano('tanque', [[3, 9, 0], [8, 9, 0], [13, 5.4, -3.4], [15.2, 5, -6.8]], 0.75, false).cil('tanque', 0.7, 9, -1.4, 12, 0, { lados: 14 }).plataforma(0, 12, 0, 6.4, 6.4)
  })
  o.persona(21.8, -20.8, 2.6, 200).persona(15.6, -20.8, 3.6, 170, 'balizaVerde').persona(-8, -H, 20, 40).persona(-9.4, -H, 21, 200, 'balizaVerde').persona(-19.4, 5.4, Z0 + 3, 90)
  for (const [x, z] of [[-34, Z1 + 3], [34, Z1 + 3], [-30, Z0 - 22], [30, Z0 - 22]]) o.foco(x, 0.2, z, 15, x > 0 ? -90 : 90)

  // ---- el mineral: lo que hay en la tolva, en la cavidad y en el buzón
  mineralEnTolva(o)
  o.torno('mineral', [[1.2, -8.9], [4.9, -9.3], [4.4, -12.4], [3.5, -16], [3.2, -16], [2.2, -12]], 0, 0, 0, { lados: 36, desde: 90, arco: 180, corte: 'mineral' })
  o.cara('mineralFino', [[-8.1, -21.6, 0], [-3.5, -24.3, 0], [3.5, -24.3, 0], [8.1, -21.6, 0], [5, -20, 0], [0, -18.7, 0], [-5, -20.2, 0]])
  o.cara('mineralFino', [[-8.1, -21.6, 0], [-5, -20.2, 0], [0, -18.7, 0], [0, -20.4, -4.8], [-8.1, -21.9, -4.8]]).cara('mineralFino', [[0, -18.7, 0], [5, -20, 0], [8.1, -21.6, 0], [8.1, -21.9, -4.8], [0, -20.4, -4.8]])

  const grupo = o.listo(codigo)

  // ---- lo que se mueve
  const cono = new Obra()
  cono.torno('acero', [[0, 0.2], [0.9, 0.2], [1, -0.6], [1.35, -1.5], [1.9, -4.4], [2.55, -7.4], [3.05, -9], [3, -9.6], [1.4, -9.9], [1.4, -10.6], [0, -10.6]], 0, 0, 0, { lados: 40 })
  for (const y of [-3, -5.4, -7.6]) cono.aro('aceroOscuro', 1.35 + (-y - 1.5) * 0.222, 0.05, 0, y, 0, { seg: 36, lados: 6 })
  const manto = new THREE.Group()
  manto.add(cono.listo('manto'))
  manto.position.y = -7.2
  const giro = new THREE.Group()
  giro.add(manto)
  // el excéntrico y su corona
  const exc = new Obra()
  exc.torno('bronce', [[1.6, -17.4], [2.9, -17.4], [2.9, -18.2], [3.4, -18.2], [3.4, -18.9], [2.4, -19.2], [2.4, -20.4], [0, -20.4]], 0, 0, 0, { lados: 30 })
  for (let k = 0; k < 30; k++) {
    const a = (k / 30) * Math.PI * 2
    exc.en({ giro: (a * 180) / Math.PI }, () => exc.caja('bronce', 0.3, 0.7, 0.42, 3.5, -18.9, 0))
  }
  const corona = exc.listo('excéntrico')

  // las placas del alimentador
  const placa = new Obra().caja('aceroOscuro', 4.4, 0.2, 0.74, 0, 0, 0).caja('acero', 4.4, 0.16, 0.12, 0, 0.2, 0.28).listo()
  const placas = (placa.children as THREE.Mesh[]).map((m) => {
    const i = new THREE.InstancedMesh(m.geometry, m.material, 18)
    i.frustumCulled = false
    i.receiveShadow = true
    return i
  })
  const carga = materialQueCorre(MAT.mineralFino)
  const lecho = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 11.6), carga)
  lecho.position.set(0, -22.35, 3.4)
  lecho.geometry.getAttribute('uv').needsUpdate = true
  // la cinta con su carga
  const cinta = materialQueCorre(MAT.cinta)
  const largoCinta = Math.hypot(finZanja + 6 - zb, yCorrea(finZanja + 6) - yCorrea(zb))
  const banda = new THREE.PlaneGeometry(largoCinta, 2.3, 1, 6)
  // en artesa: los bordes suben
  const pos = banda.getAttribute('position')
  for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.abs(pos.getY(i)) > 0.7 ? 0.34 : Math.abs(pos.getY(i)) > 0.3 ? 0.24 : 0.36)
  const uvb = banda.getAttribute('uv')
  for (let i = 0; i < uvb.count; i++) uvb.setX(i, (uvb.getX(i) * largoCinta) / 6)
  banda.computeVertexNormals()
  const correa = new THREE.Mesh(banda, cinta)
  correa.receiveShadow = true
  const eje = new THREE.Vector3(0, yCorrea(finZanja + 6) - yCorrea(zb), finZanja + 6 - zb).normalize()
  const lado = new THREE.Vector3(1, 0, 0)
  correa.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(eje, lado, new THREE.Vector3().crossVectors(eje, lado)))
  correa.position.set(0, (yCorrea(zb) + yCorrea(finZanja + 6)) / 2 - 0.1, (zb + finZanja + 6) / 2)
  // el picador de rocas: base, dos brazos y el martillo
  const picador = armarPicador()
  picador.grupo.position.set(-18.6, 0.2, 1.4)

  grupo.add(giro, corona, lecho, correa, picador.grupo, ...placas)
  const donde = new THREE.Matrix4()
  const animar = (t: number) => {
    // el cono no gira sobre sí mismo: su eje da vueltas apenas inclinado
    const a = t * 3.4
    giro.rotation.set(Math.cos(a) * 0.036, 0, Math.sin(a) * 0.036)
    giro.position.set(0, 0, 0)
    corona.rotation.y = -a
    for (let i = 0; i < 18; i++) {
      donde.makeTranslation(0, -23.05, -4.6 + ((i * 0.79 + t * 0.35) % 14.2))
      for (const p of placas) p.setMatrixAt(i, donde)
    }
    for (const p of placas) p.instanceMatrix.needsUpdate = true
    carga.map?.offset.set(0, -(t * 0.35) / 5)
    correrTextura(cinta, (-t * 4.2) / 6)
    picador.mover(t)
  }
  animar(0)

  return {
    grupo,
    animar,
    caja: { w: 66, h: 40, d: 60, y: -12, z: 8 },
    vista: { azimut: 24, altura: 34, distancia: 92 },
    partes: [
      { nombre: 'Tolva de descarga', texto: 'Los camiones retroceden hasta el tope y vacían la carga aquí. Caben dos a la vez.', en: [-12, -1.4, -2] },
      { nombre: 'Picador de rocas', texto: 'Un martillo hidráulico para los bolones que no entran.', en: [-15, 7, 1] },
      { nombre: 'Cono (manto)', texto: 'Su eje da vueltas apenas inclinado: aprieta la roca contra la pared y la rompe.', en: [1.8, -11.6, 2] },
      { nombre: 'Cóncavos', texto: 'El revestimiento de acero de la pared. Se gasta y se cambia.', en: [5.4, -13.6, 0.2] },
      { nombre: 'Alimentador de placas', texto: 'Saca el mineral del buzón, parejo, hacia la correa.', en: [2.6, -23, 6] },
      { nombre: 'Correa de descarga', texto: 'Sube el mineral, ya de menos de 20 cm, a las correas largas.', en: [0, yCorrea(34) + 0.6, 34] },
    ],
  }
}

function tapaDeCorte(o: Obra, perfil: [number, number][], z: number) {
  const pts = perfil.map(([x, y]) => new THREE.Vector2(x, y))
  if (THREE.ShapeUtils.area(pts) < 0) pts.reverse()
  for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) o.cara('corte', t.map((i): V3 => [pts[i].x, pts[i].y, z]))
}

/** El mineral de la tolva: una superficie irregular apoyada en las planchas y su corte adelante. */
function mineralEnTolva(o: Obra) {
  const nx = 16
  const nz = 6
  const orilla = (z: number) => 15.2 - 3.4 * (1 + z / 10)
  const alto = (u: number, z: number) => {
    const lado = Math.abs(u) ** 1.6
    return -4.6 + 2.5 * lado - 0.22 * (z + 10) + 0.55 * alAzar(Math.round(u * 40), Math.round(z * 10))
  }
  const p = (i: number, j: number): V3 => {
    const z = -9.6 + (9.6 * j) / nz
    const u = (i / nx) * 2 - 1
    return [u * orilla(z) * (j === nz ? 0.82 : 0.9), alto(u, z), z]
  }
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      o.cara('mineral', [p(i, j), p(i, j + 1), p(i + 1, j + 1)]).cara('mineral', [p(i, j), p(i + 1, j + 1), p(i + 1, j)])
    }
  for (let i = 0; i < nx; i++) {
    const [a, b] = [p(i, nz), p(i + 1, nz)]
    const abajo = (x: number) => Math.max(-8.9, -(Math.abs(x) <= 6.4 ? 8.9 : 0.2 + (16 - Math.abs(x)) * 0.9))
    if (a[1] > abajo(a[0]) || b[1] > abajo(b[0])) o.cara('mineral', [[a[0], Math.min(a[1], abajo(a[0])), 0], [b[0], Math.min(b[1], abajo(b[0])), 0], b, a])
  }
  // algunos bolones sueltos encima
  for (let k = 0; k < 16; k++) {
    const u = alAzar(k, 3) * 1.7
    const z = -5 + alAzar(k, 8) * 8
    o.roca('roca', 0.7 + 1.1 * Math.abs(alAzar(k, 5)), u * 9, alto(u, z) + 0.15, z, k)
  }
}

function armarPicador() {
  const grupo = new THREE.Group()
  grupo.add(new Obra().cil('hormigon', 1.7, 1, 0, 0, 0, { lados: 18 }).cil('naranja', 1.1, 2, 0, 1, 0, { lados: 18 }).listo())
  const torre = new THREE.Group()
  torre.position.y = 3
  torre.add(new Obra().cil('naranja', 1.25, 0.8, 0, 0, 0, { lados: 18 }).caja('naranja', 1.8, 1.8, 1.4, 0, 0.6, 0).caja('aceroOscuro', 1.4, 1.2, 1.2, -1.3, 0.6, 0).listo())
  const brazo = new THREE.Group()
  brazo.position.set(0.4, 1.8, 0)
  brazo.add(new Obra().prisma('naranja', [[0, -0.5], [9.4, -0.3], [9.4, 0.3], [4.6, 1.1], [0, 0.5]], -0.42, 0.42).tubo('cromo', [0.4, -0.9, 0], [4.4, 0.1, 0], 0.16).tubo('aceroOscuro', [0.4, -0.9, 0], [2.4, -0.4, 0], 0.26).listo())
  const antebrazo = new THREE.Group()
  antebrazo.position.set(9.3, 0, 0)
  antebrazo.add(new Obra().prisma('naranja', [[0, -0.36], [6, -0.24], [6, 0.24], [0, 0.6]], -0.34, 0.34).tubo('cromo', [-2, 1.1, 0], [1.6, 0.6, 0], 0.14).listo())
  const martillo = new THREE.Group()
  martillo.position.set(5.9, 0, 0)
  martillo.add(new Obra().caja('aceroOscuro', 0.9, 2.6, 0.9, 0, -2.6, 0).cil('cromo', 0.2, 1.8, 0, -4.3, 0, { r2: 0.24, lados: 10 }).listo())
  antebrazo.add(martillo)
  brazo.add(antebrazo)
  torre.add(brazo)
  grupo.add(torre)
  const mover = (t: number) => {
    const s = Math.sin(t * 0.32)
    torre.rotation.y = 0.16 + 0.2 * s
    brazo.rotation.z = 0.5 + 0.07 * Math.sin(t * 0.5)
    antebrazo.rotation.z = -1.12 + 0.12 * Math.sin(t * 0.41 + 1)
    martillo.rotation.z = -brazo.rotation.z - antebrazo.rotation.z
    martillo.position.y = Math.sin(t * 0.32) > 0.75 ? 0.12 * Math.sin(t * 40) : 0
  }
  mover(0)
  return { grupo, mover }
}
