// La molienda: el molino SAG con su motor de anillo, el molino de bolas con su corona, y la batería de ciclones con el
// cajón y las bombas que la alimentan.
import * as THREE from 'three'
import type { EstadoEquipo } from '../demo'
import { MAT } from '../materiales'
import { type Modelo, correrTextura, materialQueCorre } from './modelo'
import { Obra, repetir, lugar } from './obra'

/** El tambor de un molino, con su eje a lo largo de x y al centro: casco, tapas, pernos, muñones y harnero. */
function tambor(R: number, L: number, { muñon = R * 0.36, harnero = 3.4, filas = 5, vueltas = 30, color = 'cremaMaquina' as const } = {}) {
  const o = new Obra()
  const x = L / 2
  o.cil(color, R, L, 0, 0, 0, { eje: 'x', lados: 56 })
  for (const s of [-1, 1]) {
    o.cil('aceroOscuro', R + 0.34, 0.5, s * x, 0, 0, { eje: 'x', lados: 56 })
    // la tapa cónica y el muñón
    const [xa, xb] = [s * (x + 0.2), s * (x + R * 0.24)]
    o.en({ rz: s > 0 ? -90 : 90 }, () => o.torno(color, [[R, x + 0.2], [muñon + 0.5, x + R * 0.24], [muñon + 0.5, x + R * 0.24 + 0.3], [muñon, x + R * 0.24 + 0.3], [muñon, x + R * 0.24 + 3.4]], 0, 0, 0, { lados: 44 }))
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2
      const p = (r: number, t: number): [number, number, number] => [xa + (xb - xa) * t + s * 0.1, Math.sin(a) * r, Math.cos(a) * r]
      o.barra(color, p(R - 0.4, 0.06), p(muñon + 0.8, 0.95), 0.16, 0.42)
      for (const t of [0.2, 0.42, 0.64, 0.84]) o.tubo('aceroOscuro', p(R + (muñon + 0.5 - R) * t, t), [p(R + (muñon + 0.5 - R) * t, t)[0] + s * 0.2, ...(p(R + (muñon + 0.5 - R) * t, t).slice(1) as [number, number])], 0.13, 6)
    }
  }
  // los pernos que sujetan los revestimientos por dentro
  for (let f = 0; f < filas; f++)
    for (let k = 0; k < vueltas; k++) {
      const a = ((k + (f % 2) * 0.5) / vueltas) * Math.PI * 2
      const px = -x + (L * (f + 0.5)) / filas
      o.tubo('aceroOscuro', [px, Math.sin(a) * R, Math.cos(a) * R], [px, Math.sin(a) * (R + 0.17), Math.cos(a) * (R + 0.17)], 0.14, 6)
    }
  // el harnero de la descarga gira con el molino
  const xh = x + R * 0.24 + 3.6
  o.cil('aceroOscuro', muñon + 0.35, 0.3, xh, 0, 0, { eje: 'x', lados: 30 })
  o.en({ x: xh, rz: -90 }, () => o.torno('parrilla', [[muñon + 0.2, 0], [muñon + 0.5, harnero]], 0, 0, 0, { lados: 30 }))
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2
    o.barra('aceroOscuro', [xh, Math.sin(a) * (muñon + 0.25), Math.cos(a) * (muñon + 0.25)], [xh + harnero, Math.sin(a) * (muñon + 0.55), Math.cos(a) * (muñon + 0.55)], 0.16)
  }
  o.cil('aceroOscuro', muñon + 0.66, 0.22, xh + harnero, 0, 0, { eje: 'x', lados: 30, abierto: true })
  return { grupo: o.listo('tambor'), xh }
}

/** El descanso de un muñón: el machón de hormigón y la caja partida que lo abraza. */
function descanso(o: Obra, x: number, yc: number, muñon: number, ancho: number) {
  o.caja('hormigon', 3.6, yc - muñon - 1.6, ancho, x, 0.2, 0)
  o.caja('azulMaquina', 2.7, 1.5, muñon * 3, x, yc - muñon - 1.4, 0)
  o.en({ x, y: yc }, () => o.en({ rz: -90 }, () => o.torno('azulMaquina', [[muñon + 0.08, -1.1], [muñon + 0.85, -1.1], [muñon + 0.85, 1.1], [muñon + 0.08, 1.1]], 0, 0, 0, { lados: 32, desde: 0, arco: 360 })))
  for (const s of [-1, 1]) for (const k of [-0.9, 0.9]) o.cil('cromo', 0.16, 0.5, x + k, yc - 0.1, s * (muñon + 1.1), { lados: 8 }).caja('azulMaquina', 0.9, 0.5, 0.9, x + k, yc - 0.5, s * (muñon + 1.05))
}

export function molinoSag(codigo: string): Modelo {
  const [R, L, yc, m] = [6.2, 7.2, 10.4, 2.3]
  const o = new Obra()
  o.caja('loza', 46, 0.4, 26, 1, 0, 0)
  const xd = L / 2 + R * 0.24 + 1.9
  descanso(o, -xd, yc, m, 9)
  descanso(o, xd, yc, m, 9)

  // ---- el motor de anillo: abraza el casco y lo hace girar sin tocarlo
  const xm = 1.5
  o.en({ x: xm, y: yc }, () => {
    o.en({ rz: -90 }, () => o.torno('azulMaquina', [[R + 0.5, -1.7], [R + 2.5, -1.7], [R + 2.7, -1.2], [R + 2.7, 1.2], [R + 2.5, 1.7], [R + 0.5, 1.7]], 0, 0, 0, { lados: 64 }))
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2 + 0.05
      if (Math.sin(a) < -0.86) continue
      const [c, s] = [Math.cos(a), Math.sin(a)]
      o.barra('grisMaquina', [-1.3, s * (R + 2.75), c * (R + 2.75)], [1.3, s * (R + 2.75), c * (R + 2.75)], 1.1, 0.34)
      for (const q of [-1.72, 1.72]) o.tubo('aceroOscuro', [q, s * (R + 1.5), c * (R + 1.5)], [q * 1.06, s * (R + 1.5), c * (R + 1.5)], 0.13, 6)
    }
    for (const s of [-1, 1]) o.caja('azulMaquina', 4.2, 2.6, 2.4, 0, -yc + 4.4, s * (R + 2.2)).caja('hormigon', 5.6, 4.4, 4.4, 0, -yc + 0.2, s * (R + 2.2))
    o.caja('grisMaquina', 3, 1.7, 2.6, 0, R + 2.6, 0)
    for (const z of [-0.7, 0, 0.7]) o.cano('naranja', [[0.8, R + 4, z], [0.8, R + 5.6, z], [0.8, R + 5.6, z - 13]], 0.13, false)
  })

  // ---- la alimentación: la correa llega por arriba y el chute mete el mineral con agua al muñón
  const xa = -xd - 3.6
  o.cara('verdeMaquina', [[xa - 2.6, yc + 7, 2.2], [xa + 1.8, yc + 7, 2.2], [xa + 2.6, yc + 0.7, 1.3], [xa - 0.6, yc + 0.7, 1.3]], true)
  o.cara('verdeMaquina', [[xa - 2.6, yc + 7, -2.2], [xa + 1.8, yc + 7, -2.2], [xa + 2.6, yc + 0.7, -1.3], [xa - 0.6, yc + 0.7, -1.3]], true)
  o.cara('verdeMaquina', [[xa - 2.6, yc + 7, -2.2], [xa - 2.6, yc + 7, 2.2], [xa - 0.6, yc + 0.7, 1.3], [xa - 0.6, yc + 0.7, -1.3]], true)
  o.cil('verdeMaquina', m - 0.7, 4, xa + 1.6, yc + 0.1, 0, { eje: 'x', lados: 24, r2: m - 0.5 })
  o.caja('aceroOscuro', 6, 0.7, 5, xa + 0.4, yc - 3.6, 0)
  for (const x of [-2, 2.6]) for (const z of [-2.1, 2.1]) o.viga('acero', [xa + x, 0.3, z], [xa + x, yc - 3.4, z], 0.4)
  for (const s of [-1, 1]) o.cil('aceroOscuro', 0.45, 0.5, xa - 1.4, yc - 4, s * 2, { eje: 'z', lados: 14 }).cil('aceroOscuro', 0.45, 0.5, xa + 2, yc - 4, s * 2, { eje: 'z', lados: 14 })
  o.cano('aguaMaquina', [[xa - 0.4, yc + 4, 2.4], [xa - 0.4, yc + 4, 5.4], [xa - 0.4, 1, 5.4], [xa - 6, 1, 5.4]], 0.3)
  // la correa que sube desde el acopio
  const [bx0, by0, bx1, by1] = [xa - 27, yc - 1.4, xa - 0.6, yc + 8.2]
  const yb = (x: number) => by0 + ((x - bx0) / (bx1 - bx0)) * (by1 - by0)
  for (const z of [-1.6, 1.6]) {
    o.barra('acero', [bx0, by0 - 1.6, z], [bx1, by1 - 1.6, z], 0.24, 0.4).barra('acero', [bx0, by0 - 0.3, z], [bx1, by1 - 0.3, z], 0.2, 0.3)
    for (let k = 0; k < 10; k++) {
      const xs = bx0 + ((bx1 - bx0) * k) / 10
      const xe = bx0 + ((bx1 - bx0) * (k + 1)) / 10
      o.barra('acero', [xs, yb(xs) - 1.6, z], [xe, yb(xe) - 0.3, z], 0.14).barra('acero', [xs, yb(xs) - 1.6, z], [xs, yb(xs) - 0.3, z], 0.14)
    }
  }
  for (const x of [bx0 + 1, bx0 + 14]) for (const z of [-1.6, 1.6]) o.viga('acero', [x, 0.3, z * 1.3], [x, yb(x) - 1.7, z], 0.44)
  o.pasarela([bx0, by0 - 0.3, 2.6], [bx1, by1 - 0.3, 2.6], 1.2, 'derecho')

  // ---- la descarga: el cajón de pulpa y la correa de pebbles
  const xh = L / 2 + R * 0.24 + 3.6
  o.prisma('hormigon', [[xh - 1.4, 0.2], [xh - 1.4, 5.6], [xh - 0.8, 5.6], [xh - 0.8, 1], [xh + 4.2, 1], [xh + 4.2, 5.6], [xh + 4.8, 5.6], [xh + 4.8, 0.2]], -4, 4)
  o.caja('hormigon', 6.2, 5.4, 0.6, xh + 1.7, 0.2, -3.9).caja('hormigon', 6.2, 2.6, 0.6, xh + 1.7, 0.2, 3.9).caja('pulpaMolino', 5, 0.3, 7.2, xh + 1.7, 4, 0)
  o.cara('grisMaquina', [[xh + 3.6, yc + m + 1.4, -m - 1.4], [xh + 3.6, yc + m + 1.4, m + 1.4], [xh + 5.6, 6, m + 1.4], [xh + 5.6, 6, -m - 1.4]], true)
  o.cara('grisMaquina', [[xh - 0.4, yc + m + 1.6, -m - 1.4], [xh + 3.6, yc + m + 1.4, -m - 1.4], [xh + 5.6, 6, -m - 1.4], [xh - 0.4, 6, -m - 1.4]], true)
  o.barra('verdeMaquina', [xh + 6.4, 4.4, 1.4], [xh + 6.4, 5.4, -14], 0.2, 0.4).barra('verdeMaquina', [xh + 8.2, 4.4, 1.4], [xh + 8.2, 5.4, -14], 0.2, 0.4).cara('mineralFino', [[xh + 6.4, 4.8, 1.4], [xh + 8.2, 4.8, 1.4], [xh + 8.2, 5.8, -14], [xh + 6.4, 5.8, -14]], true)
  for (const z of [0, -6, -12]) for (const x of [6.4, 8.2]) o.barra('acero', [xh + x, 0.3, z], [xh + x, 4.6 - z / 15, z], 0.2)

  // ---- pasarelas, escalas, la unidad de lubricación y la gente
  o.plataforma(xd + 0.4, yc - 1.4, 6.6, 6, 2.6, 'n').escala([xd + 8.4, 0.4, 7.6], [xd + 3.4, yc - 1.4, 7.6], 1.1)
  for (const x of [xd - 2.2, xd + 3]) o.viga('acero', [x, 0.3, 7.6], [x, yc - 1.5, 7.6], 0.34)
  o.plataforma(-xd - 0.2, yc - 1.4, 6.6, 6, 2.6, 'n')
  for (const x of [-xd - 2.8, -xd + 2.4]) o.viga('acero', [x, 0.3, 7.6], [x, yc - 1.5, 7.6], 0.34)
  o.en({ x: -4, z: 11 }, () => {
    o.caja('verdeMaquina', 5.4, 2, 2.4, 0, 0.4, 0).cil('cromo', 0.5, 2.6, -1.6, 2.9, 0, { eje: 'x', lados: 14 }).motor(1.4, 2.4, 0.4, 0.42, 1.2, 'azulMaquina').motor(1.4, 2.4, -0.6, 0.42, 1.2, 'azulMaquina')
    o.cano('bronce', [[-2.4, 2.6, -0.8], [-2.4, 5, -0.8], [-4, 5, -3.6], [-4, yc - m - 1, -5.4]], 0.12, false)
  })
  o.letrero(codigo, 1.9, xm - 6.4, 0.9, R + 6.62, { giro: 0 })
  o.caja('hormigon', 0.3, 1, 0.3, xm - 6.4, 0, R + 6.4)
  o.persona(xd + 1.4, yc - 1.4, 6.6, 220).persona(8.6, 0.4, 10.8, 160, 'balizaVerde').persona(-9.4, 0.4, 10.4, 120)

  const grupo = o.listo(codigo)
  const t = tambor(R, L, { muñon: m, filas: 5, vueltas: 32 })
  t.grupo.position.y = yc
  const cinta = materialQueCorre(MAT.cinta)
  const largo = Math.hypot(bx1 - bx0, by1 - by0)
  const banda = new THREE.PlaneGeometry(largo, 2.6)
  banda.rotateX(-Math.PI / 2)
  const uv = banda.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * largo) / 6)
  const correa = new THREE.Mesh(banda, cinta)
  correa.position.set((bx0 + bx1) / 2, (by0 + by1) / 2, 0)
  correa.rotation.z = Math.atan2(by1 - by0, bx1 - bx0)
  grupo.add(t.grupo, correa)
  return {
    grupo,
    animar: (s) => {
      t.grupo.rotation.x = s * 0.95
      correrTextura(cinta, (-s * 3) / 6)
    },
    caja: { w: 34, h: 21, d: 22, x: 1, y: 9.4 },
    vista: { azimut: 32, altura: 20, distancia: 50 },
    partes: [
      { nombre: 'Tambor', texto: 'Gira a unas 9 vueltas por minuto. Adentro, el mineral y las bolas de acero caen y se muelen.', en: [-2.6, yc + 3.4, R - 0.8] },
      { nombre: 'Motor de anillo', texto: 'Rodea el tambor y lo mueve con imanes, sin engranajes.', en: [xm, yc + R + 2.6, 2.4] },
      { nombre: 'Chute de alimentación', texto: 'Por aquí entran el mineral del acopio y el agua.', en: [xa - 0.4, yc + 6, 2.2] },
      { nombre: 'Descanso', texto: 'El tambor completo flota aquí sobre una película de aceite.', en: [xd, yc - m + 0.4, m + 1.6] },
      { nombre: 'Harnero de descarga', texto: 'Lo fino pasa a la bomba; los pebbles vuelven por una correa.', en: [xh + 1.8, yc + 1, m + 0.4] },
    ],
  }
}

export function molinoBolas(codigo: string, estado: EstadoEquipo = 'operativo'): Modelo {
  const [R, L, yc, m] = [3.9, 12.4, 7.2, 1.7]
  const o = new Obra()
  o.caja('loza', 38, 0.4, 20, 0, 0, 2)
  const xd = L / 2 + R * 0.24 + 1.9
  descanso(o, -xd, yc, m, 6.4)
  descanso(o, xd, yc, m, 6.4)
  // ---- la transmisión: el motor, el reductor y el piñón que empuja la corona
  const xc = -L / 2 + 0.9
  o.caja('hormigon', 4, yc - 3.4, 3.4, xc, 0.2, R + 2.6).caja('grisMaquina', 2.2, 1.6, 2, xc, yc - 3.2, R + 2.2).cil('bronce', 0.9, 1, xc, yc - 1.8, R + 1.5, { eje: 'x', lados: 20 })
  o.cil('cromo', 0.34, 8, xc + 5, yc - 1.8, R + 2.2, { eje: 'x', lados: 12 })
  o.caja('hormigon', 13, yc - 4.6, 4.4, xc + 10.4, 0.2, R + 2.4)
  o.caja('verdeMaquina', 3.2, 3, 3.2, xc + 6, yc - 4.4, R + 2.2).caja('verdeMaquina', 3.4, 0.4, 3.6, xc + 6, yc - 2.8, R + 2.2)
  o.motor(xc + 11.6, yc - 4.4, R + 2.2, 1.6, 4.6, 'azulMaquina', 180).caja('amarillo', 1, 1.6, 1.4, xc + 8.3, yc - 2.6, R + 2.2)
  // el resguardo de la corona: media caja amarilla por abajo y atrás
  o.en({ x: xc, y: yc }, () => o.en({ rz: -90 }, () => {
    o.torno('amarilloMaquina', [[R + 1.55, -0.95], [R + 1.75, -0.95], [R + 1.75, 0.95], [R + 1.55, 0.95]], 0, 0, 0, { lados: 48, desde: 95, arco: 215, afuera: 1 })
    for (const y of [-0.95, 0.95]) o.torno('amarilloMaquina', [[R + 0.7, y], [R + 1.75, y]], 0, 0, 0, { lados: 48, desde: 95, arco: 215, afuera: y < 0 ? 1 : -1 })
  }))
  // ---- alimentación y descarga
  const xa = -xd - 3
  o.cil('rojoMaquina', m - 0.4, 3, xa + 1.2, yc, 0, { eje: 'x', lados: 22 }).cano('rojoMaquina', [[xa, yc + 0.4, 0], [xa - 0.6, yc + 3.4, 0], [xa - 0.6, yc + 8, 0]], 0.62)
  const xh = L / 2 + R * 0.24 + 3.6
  o.prisma('hormigon', [[xh - 1, 0.2], [xh - 1, 4], [xh - 0.5, 4], [xh - 0.5, 0.8], [xh + 3.6, 0.8], [xh + 3.6, 4], [xh + 4.1, 4], [xh + 4.1, 0.2]], -3, 3)
  o.caja('hormigon', 5.1, 3.8, 0.5, xh + 1.55, 0.2, -2.9).caja('hormigon', 5.1, 2, 0.5, xh + 1.55, 0.2, 2.9).caja('pulpaMolino', 4.2, 0.3, 5.4, xh + 1.55, 3, 0)
  o.plataforma(xd + 0.2, yc - 1.4, -5, 5, 2.2, 's').plataforma(-xd, yc - 1.4, -5, 5, 2.2, 's')
  for (const x of [xd - 2, xd + 2.4, -xd - 2.2, -xd + 2.2]) o.viga('acero', [x, 0.3, -5.9], [x, yc - 1.5, -5.9], 0.3)
  o.escala([xd + 7.4, 0.4, -5.4], [xd + 2.8, yc - 1.4, -5.4], 1)
  o.letrero(codigo, 1.6, 4.4, 0.7, R + 4.72)
  o.persona(xc + 2.6, 0.4, R + 6, 150).persona(xd + 1, yc - 1.4, -5, 20, 'balizaVerde')
  if (estado !== 'operativo') {
    // el cambio de revestimientos: las corazas nuevas en el suelo, la máquina que las entra y la cuadrilla
    for (let k = 0; k < 9; k++) o.en({ x: 11.6 + (k % 3) * 1.5, y: 0.4 + Math.floor(k / 3) * 0.44, z: R + 7.4, giro: 4 * (k % 2) }, () => o.caja('aceroOscuro', 1.3, 0.4, 3))
    o.caja('naranja', 6, 1.4, 1.8, xd + 6.4, 0.9, -1).barra('naranja', [xd + 5, 2.4, -1], [xd + 1, yc, 0], 0.7).cil('goma', 0.5, 2, xd + 4.4, 0.9, -1, { eje: 'z', lados: 14 }).cil('goma', 0.5, 2, xd + 8.2, 0.9, -1, { eje: 'z', lados: 14 })
    o.persona(9.4, 0.4, R + 7, 100).persona(10, 0.4, R + 9, 40, 'balizaVerde').persona(xd + 6, 0.4, 2, 250).bola('amarillo', 0.4, xc, yc + R + 2.4, 0)
    for (let k = 0; k < 9; k++) o.cil('naranja', 0.24, 0.8, -13 + k * 3.3, 0.4, 11.6, { r2: 0.05, lados: 10 })
  }
  const grupo = o.listo(codigo)

  const t = tambor(R, L, { muñon: m, harnero: 2.6, filas: 9, vueltas: 22 })
  // la corona dentada va fija al casco
  const c = new Obra()
  c.cil('bronce', R + 1.05, 1.2, xc, 0, 0, { eje: 'x', lados: 60 })
  const n = 76
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2
    c.barra('bronce', [xc - 0.6, Math.sin(a) * (R + 1.18), Math.cos(a) * (R + 1.18)], [xc + 0.6, Math.sin(a) * (R + 1.18), Math.cos(a) * (R + 1.18)], 0.2, 0.3)
  }
  t.grupo.add(...c.listo().children)
  t.grupo.position.y = yc
  grupo.add(t.grupo)
  return {
    grupo,
    animar: (s) => (t.grupo.rotation.x = s * 1.25),
    caja: { w: 30, h: 13, d: 18, y: 6.4, z: 1 },
    vista: { azimut: 28, altura: 22, distancia: 42 },
    partes: [
      { nombre: 'Tambor', texto: 'Con bolas de acero de unos 6 cm, deja el mineral como arena fina.', en: [2.4, yc + 2.8, R - 1] },
      { nombre: 'Corona', texto: 'El anillo dentado con que el motor hace girar el tambor.', en: [xc, yc + 3.6, R - 0.2] },
      { nombre: 'Motor y reductor', texto: 'Bajan la velocidad del motor hasta la del molino.', en: [xc + 11, yc - 0.6, R + 2.6] },
      { nombre: 'Alimentación', texto: 'Aquí vuelve lo grueso que separan los ciclones.', en: [xa - 0.6, yc + 4.4, 0.6] },
    ],
  }
}

/** La batería: el cajón y la bomba abajo, y arriba los ciclones en ronda alrededor del distribuidor. */
export function ciclones(codigo: string): Modelo {
  const o = new Obra()
  const N = 12
  const [yp, RC] = [15.4, 4.5]
  o.caja('loza', 30, 0.4, 20, -4, 0, 0)
  for (const x of [-6.4, 6.4]) for (const z of [-6.4, 6.4]) o.viga('acero', [x, 0.3, z], [x, yp + 6.6, z], 0.5)
  for (const y of [8, yp - 0.4, yp + 6.4]) {
    for (const z of [-6.4, 6.4]) o.viga('acero', [-6.4, y, z], [6.4, y, z], 0.4)
    for (const x of [-6.4, 6.4]) o.viga('acero', [x, y, -6.4], [x, y, 6.4], 0.4)
  }
  for (const s of [-1, 1]) o.barra('acero', [-6.4, 0.5, s * 6.4], [6.4, 8, s * 6.4], 0.2).barra('acero', [s * 6.4, 8, -6.4], [s * 6.4, yp - 0.4, 6.4], 0.2)
  o.plataforma(0, yp, 0, 14, 14).escala([9.4, 0.4, 6], [9.4, 8, -3.4], 1.1).escala([9.4, 8, -3.4], [9.4, yp, 6], 1.1).pasarela([7, yp, 6], [10, yp, 6], 1.2).plataforma(9.2, 8, -4.6, 3, 2.6, 's')
  // el distribuidor al centro, las dos canoas: arriba la que va a flotación, abajo la que vuelve al molino
  o.cil('grisMaquina', 1.5, 2, 0, yp + 2, 0, { lados: 28 }).bola('grisMaquina', 1.5, 0, yp + 4, 0, 0.45)
  o.cano('grisMaquina', [[0, yp + 2.2, 0], [0, 6.4, 0], [-9.4, 6.4, 0], [-9.4, 3.8, 0]], 0.66)
  o.torno('verdeMaquina', [[RC + 1.1, yp - 1.6], [RC + 1.1, yp - 3.6], [1.4, 9.4], [1.1, 9.4], [RC + 0.9, yp - 3.8], [RC + 0.9, yp - 1.6]], 0, 0, 0, { lados: 40 })
  o.torno('azulMaquina', [[2.2, yp + 5.3], [3.4, yp + 5.3], [3.4, yp + 6.9], [3.2, yp + 6.9], [3.2, yp + 5.5], [2.4, yp + 5.5], [2.4, yp + 6.9], [2.2, yp + 6.9]], 0, 0, 0, { lados: 40 })
  o.torno('pulpaMolino', [[2.4, yp + 6.4], [3.2, yp + 6.4]], 0, 0, 0, { lados: 40, afuera: -1 })
  o.cano('azulMaquina', [[0, yp + 5.6, -2.8], [0, yp + 5.6, -8.6], [0, 3, -8.6], [6, 3, -8.6]], 0.62).cano('verdeMaquina', [[0, 9.4, 0.4], [3.4, 7.4, 3], [12, 5.4, 3]], 0.55)
  // el cajón con la pulpa y sus dos bombas
  o.caja('hormigon', 6.6, 0.6, 6.6, -14, 0.3, -4).torno('cremaMaquina', [[1.2, 1], [3, 3.4], [3, 8], [3.2, 8], [3.2, 3.3], [1.4, 0.9]], -14, 0, -4, { lados: 30 }).cil('pulpaMolino', 2.96, 0.1, -14, 7, -4, { lados: 30 }).aro('aceroOscuro', 3.12, 0.12, -14, 8, -4, { seg: 36 })
  o.bomba(-10.4, 0.4, 0, 1.15, 0).bomba(-10.4, 0.4, 5.4, 1.15, 0, 'rojoMaquina')
  o.cano('grisMaquina', [[-14, 1.6, -4], [-14, 1.6, -1.6], [-7.2, 2.47, -1.6], [-7.2, 2.47, 0]], 0.5)
  o.letrero(codigo, 1.7, 0, 4, 6.72)
  o.persona(4.6, yp, 5.2, 200).persona(-17, 0.4, 3.6, 90, 'balizaVerde')

  // un ciclón: cabeza, conos, boquilla, la entrada con su válvula y la salida hacia arriba
  const c = new Obra()
  c.en({ x: RC, y: yp + 3.4, rz: 14 }, () => {
    c.cil('rojoMaquina', 0.72, 1.1, 0, -0.7, 0, { lados: 20 }).cil('aceroOscuro', 0.84, 0.14, 0, 0.4, 0, { lados: 20 }).cil('aceroOscuro', 0.84, 0.14, 0, -0.8, 0, { lados: 20 })
    c.cil('rojoMaquina', 0.36, 2, 0, -2.8, 0, { r2: 0.7, lados: 20 }).cil('aceroOscuro', 0.46, 0.12, 0, -2.86, 0, { lados: 16 }).cil('goma', 0.17, 1.2, 0, -4, 0, { r2: 0.34, lados: 16 })
    c.cano('azulMaquina', [[0, 0.5, 0], [0, 1.7, 0], [-1.1, 2.5, 0]], 0.3, false)
  })
  c.cano('grisMaquina', [[1.4, yp + 3, 0.2], [RC - 0.5, yp + 3.05, 0.2]], 0.3, false).caja('amarilloMaquina', 0.34, 1, 0.9, 2.6, yp + 2.5, 0.2).cil('cromo', 0.1, 1, 2.6, yp + 3.5, 0.2, { lados: 8 }).cil('azulMaquina', 0.2, 0.7, 2.6, yp + 4.2, 0.2, { lados: 12 })
  const grupo = o.listo(codigo)
  grupo.add(...repetir(c.listo(), Array.from({ length: N }, (_, k) => lugar(0, 0, 0, (k * 360) / N))).children)
  return {
    grupo,
    caja: { w: 28, h: 24, d: 17, x: -4, y: 12 },
    vista: { azimut: 30, altura: 24, distancia: 50 },
    partes: [
      { nombre: 'Ciclones', texto: 'La pulpa entra girando: lo pesado baja por el cono y lo fino sale por arriba.', en: [RC + 0.7, yp + 2.6, 1.4] },
      { nombre: 'Distribuidor', texto: 'Reparte la pulpa entre los ciclones. Aquí se mide la presión.', en: [0, yp + 4.6, 0.8] },
      { nombre: 'Lo fino, a flotación', texto: 'La canoa de arriba junta el producto ya molido.', en: [-3, yp + 6.8, 1] },
      { nombre: 'Lo grueso, al molino', texto: 'El embudo de abajo lo devuelve al molino de bolas.', en: [-4.4, yp - 3, 3] },
      { nombre: 'Cajón y bombas', texto: 'Suben la pulpa hasta la batería.', en: [-12.6, 7.4, -2] },
    ],
  }
}
