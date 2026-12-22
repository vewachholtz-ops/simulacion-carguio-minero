// Los equipos de la mina: el camión de extracción (con su tolva y sus ruedas aparte, para que se muevan), la pala
// eléctrica cargando, la perforadora, el cargador, el bulldozer y la motoniveladora. Miran hacia +x.
import * as THREE from 'three'
import type { EstadoEquipo } from '../demo'
import { type Modelo, pegada } from './modelo'
import { Obra, type V3 } from './obra'

// ---------------------------------------------------------------- piezas comunes

/** Una rueda de equipo minero, con su eje en z: neumático con tacos, llanta y masa. */
function rueda(o: Obra, r: number, ancho: number, x = 0, y = 0, z = 0, tacos = 22) {
  o.en({ x, y, z, rx: 90 }, () => {
    const a = ancho / 2
    o.torno('goma', [[r * 0.56, -a * 0.9], [r * 0.8, -a], [r * 0.95, -a * 0.86], [r * 0.97, -a * 0.5], [r * 0.97, a * 0.5], [r * 0.95, a * 0.86], [r * 0.8, a], [r * 0.56, a * 0.9]], 0, 0, 0, { lados: 30 })
    for (const s of [-1, 1]) {
      o.torno('amarilloMaquina', [[0, s * a * 0.45], [r * 0.3, s * a * 0.45], [r * 0.36, s * a * 0.72], [r * 0.56, s * a * 0.84]], 0, 0, 0, { lados: 24, afuera: -s })
      for (let k = 0; k < 8; k++) o.cil('aceroOscuro', r * 0.035, 0.1, Math.cos(k * 0.785) * r * 0.22, s > 0 ? a * 0.45 : -a * 0.45 - 0.1, Math.sin(k * 0.785) * r * 0.22, { lados: 6 })
    }
    for (let k = 0; k < tacos; k++) {
      const g = (k / tacos) * 360
      o.en({ giro: g }, () => {
        o.en({ x: r * 0.975, y: a * 0.42, rx: 24 }, () => o.caja('goma', r * 0.08, a * 0.9, r * 0.12, 0, -a * 0.45, 0))
        o.en({ x: r * 0.975, y: -a * 0.42, rx: -24 }, () => o.caja('goma', r * 0.08, a * 0.9, r * 0.12, 0, -a * 0.45, 0))
      })
    }
  })
}

/** Una oruga a lo largo de x: zapatas, rueda motriz, rueda guía y rodillos. */
function oruga(o: Obra, largo: number, alto: number, ancho: number, z: number, color: 'amarilloMaquina' | 'aceroOscuro' = 'amarilloMaquina') {
  const r = alto / 2
  const L = largo - alto
  o.en({ z }, () => {
    o.caja(color, L * 0.94, alto * 0.42, ancho * 0.62, 0, alto * 0.3, 0)
    for (const s of [-1, 1]) o.cil('aceroOscuro', r * 0.84, ancho * 0.5, (s * L) / 2, r, 0, { eje: 'z', lados: 20 }).cil(color, r * 0.42, ancho * 0.66, (s * L) / 2, r, 0, { eje: 'z', lados: 16 })
    const n = Math.max(4, Math.round(L / (alto * 0.62)))
    for (let k = 0; k <= n; k++) o.cil('aceroOscuro', alto * 0.17, ancho * 0.56, -L / 2 + (L * k) / n, alto * 0.22, 0, { eje: 'z', lados: 12 })
    const paso = 0.62
    const plano = Math.round(L / paso)
    for (let k = 0; k <= plano; k++) {
      const x = -L / 2 + (L * k) / plano
      o.caja('goma', paso * 0.86, 0.22, ancho, x, 0, 0).caja('goma', paso * 0.86, 0.22, ancho, x, alto - 0.22, 0)
    }
    const c = Math.round((Math.PI * r) / paso)
    for (const s of [-1, 1])
      for (let k = 1; k < c; k++) {
        const a = -Math.PI / 2 + (Math.PI * k) / c
        o.en({ x: (s * L) / 2 + s * Math.cos(a) * (r - 0.11), y: r + Math.sin(a) * (r - 0.11), rz: s * ((a * 180) / Math.PI - 90) }, () => o.caja('goma', paso * 0.86, 0.22, ancho, 0, -0.11, 0))
      }
  })
}

/** Quien está trabajando en un equipo detenido: la camioneta, la cuadrilla, los conos y la baliza. */
export function cuadrilla(o: Obra, x: number, z: number, estado: EstadoEquipo, giro = 0) {
  o.en({ x, z, giro }, () => {
    // camión de servicio con pluma
    o.caja('goma', 8.4, 0.5, 2.2, 0, 0.8, 0).caja('blanco', 2.4, 2.3, 2.5, 3, 1.1, 0).caja('vidrio', 0.12, 1, 2.1, 4.2, 2.1, 0).caja('vidrio', 1.2, 0.8, 2.54, 3.3, 2.2, 0).caja('rojoMaquina', 5.4, 1.9, 2.5, -1.2, 1.3, 0)
    for (const s of [-1, 1]) for (const k of [-2.8, -1.4, 3]) o.cil('goma', 0.55, 0.44, k, 0.55, s * 1.05, { eje: 'z', lados: 16 })
    for (let k = 0; k < 3; k++) o.caja('grisMaquina', 1.5, 1.4, 0.06, -3 + k * 1.75, 1.55, 1.27)
    o.cil('amarilloMaquina', 0.3, 1.1, -3.2, 3.2, 0, { lados: 12 }).barra('amarilloMaquina', [-3.2, 4.3, 0], [-1, 6.6, 2.4], 0.34, 0.44).barra('amarilloMaquina', [-1, 6.6, 2.4], [1.4, 6.9, 5.4], 0.24, 0.3).barra('aceroOscuro', [1.4, 6.9, 5.4], [1.4, 3.4, 5.4], 0.05)
    o.caja(estado === 'falla' ? 'baliza' : 'amarillo', 0.5, 0.22, 1.2, 3, 3.4, 0)
    o.persona(0.6, 0, 4.4, 20).persona(2.4, 0, 5.6, 250, 'balizaVerde').persona(-1.8, 0, 6, 100)
    // la caja de herramientas y el pasto de conos
    o.caja('rojoMaquina', 1.3, 0.9, 0.7, -0.6, 0, 6.8).caja('aceroOscuro', 1.32, 0.12, 0.72, -0.6, 0.7, 6.8)
    for (let k = 0; k < 7; k++) o.cil('naranja', 0.24, 0.8, -6 + k * 2.4, 0.05, 8.8 + (k % 2) * 0.5, { r2: 0.05, lados: 10 }).cil('blanco', 0.17, 0.14, -6 + k * 2.4, 0.35, 8.8 + (k % 2) * 0.5, { r2: 0.14, lados: 10 }).caja('naranja', 0.6, 0.06, 0.6, -6 + k * 2.4, 0, 8.8 + (k % 2) * 0.5)
  })
}

// ---------------------------------------------------------------- el camión de extracción

/** Dónde bascula la tolva y dónde van las ruedas, respecto del centro del camión. */
export const CAMION = { pivote: [-5, 3.5, 0] as V3, ruedas: [[4.1, 3.95], [4.1, -3.95], [-3.5, 4.1], [-3.5, 2.55], [-3.5, -2.55], [-3.5, -4.1]] as [number, number][], radio: 2 }

/** El camión, en cuatro partes: el chasis, la tolva (en su bisagra), la carga y una rueda. */
export function partesCamion() {
  const o = new Obra()
  // bastidor, ejes y suspensión
  for (const z of [-1.1, 1.1]) o.prisma('amarilloMaquina', [[-6.2, 2.5], [-6.2, 3.4], [-2, 2.7], [5.4, 2.7], [5.4, 1.5], [-1.6, 1.5]], z - 0.35, z + 0.35)
  o.cil('aceroOscuro', 1.05, 5.4, -3.5, 2, 0, { eje: 'z', lados: 20 }).cil('aceroOscuro', 0.5, 7, 4.1, 2, 0, { eje: 'z', lados: 14 })
  for (const z of [-2.5, 2.5]) o.cil('cromo', 0.3, 1.6, 4.1, 2.2, z, { lados: 12 }).cil('amarilloMaquina', 0.44, 1.2, 4.1, 3.4, z, { lados: 14 })
  for (const z of [-1.2, 1.2]) o.tubo('cromo', [-4.8, 2.6, z], [-4.4, 3.9, z], 0.24, 10)
  // el frente: parachoques, radiador, focos y la escala
  o.caja('amarilloMaquina', 1, 1.3, 8.6, 6.7, 1.3, 0).caja('aceroOscuro', 0.3, 2.9, 4, 6.5, 2.5, 0).caja('amarilloMaquina', 0.5, 3.1, 0.34, 6.5, 2.4, 2.2).caja('amarilloMaquina', 0.5, 3.1, 0.34, 6.5, 2.4, -2.2)
  for (let k = 0; k < 7; k++) o.caja('grisMaquina', 0.08, 0.07, 3.9, 6.68, 2.8 + k * 0.38, 0)
  for (const z of [-3.4, -2.8, 2.8, 3.4]) o.caja('luz', 0.14, 0.36, 0.42, 7.22, 1.8, z)
  o.caja('grisMaquina', 3.4, 2.4, 2.4, 4.4, 2.6, 0)
  o.escala([7.4, 1.4, -1.9], [6.7, 5.4, 1.9], 0.8)
  // la cubierta con la cabina a la izquierda y los armarios eléctricos a la derecha
  o.caja('amarilloMaquina', 4.6, 0.3, 9.4, 4.5, 5.3, 0)
  for (const z of [-3.9, 3.9]) o.prisma('amarilloMaquina', [[2.4, 4.1], [2.4, 5.3], [6.6, 5.3], [6.6, 3.9], [5.9, 4.5], [2.9, 4.5]], z - 0.75, z + 0.75)
  o.baranda([[2.3, 5.6, 4.6], [6.7, 5.6, 4.6], [6.7, 5.6, 1.2]]).baranda([[6.7, 5.6, -4.6], [2.3, 5.6, -4.6]])
  o.caja('blanco', 2.5, 2.5, 2.7, 4.7, 5.6, -2.8).caja('vidrio', 0.12, 1.3, 2.4, 5.95, 6.4, -2.8).caja('vidrio', 1.7, 1.2, 2.74, 4.8, 6.4, -2.8).caja('blanco', 2.9, 0.2, 3.1, 4.7, 8.1, -2.8).bola('baliza', 0.18, 4, 8.5, -2.2)
  o.caja('grisMaquina', 2.2, 1.9, 2.2, 4, 5.6, 2.9).caja('grisMaquina', 1.6, 1.4, 1.6, 3.8, 5.6, 0.4)
  for (const z of [0.3, 1.5]) o.cil('aceroOscuro', 0.42, 1.1, 6, 5.8, z, { eje: 'x', lados: 16 })
  // el estanque de combustible y el hidráulico
  o.cil('amarilloMaquina', 0.95, 2.6, 0.7, 2.2, 3.1, { eje: 'x', lados: 22 }).cil('amarilloMaquina', 0.8, 2.2, 0.7, 2.2, -3, { eje: 'x', lados: 22 })
  o.barra('aceroOscuro', [-1.8, 1.4, 3.2], [-1.8, 1.4, -3.2], 0.2)

  // ---- la tolva, medida desde su bisagra
  const [px, py] = CAMION.pivote
  const t = new Obra()
  const T = (x: number, y: number): [number, number] => [x - px, y - py]
  t.en({ x: 0 }, () => {
    const piso: [number, number][] = [T(-9, 4.6), T(-6, 3.6), T(1.9, 4.1), T(2.6, 7.3), T(7.2, 7.9), T(7.2, 8.15), T(2.3, 7.65), T(1.5, 4.5), T(-6, 4.1), T(-9.1, 5)]
    t.prisma('amarilloMaquina', piso, -4.4, 4.4)
    for (const z of [-4.4, 4.4]) {
      const lado: [number, number][] = [T(-9.1, 4.9), T(-6, 3.9), T(1.6, 4.4), T(2.4, 7.5), T(-7.6, 7.1), T(-9.1, 5.7)]
      t.prisma('amarilloMaquina', lado, z - 0.14, z + 0.14)
      for (let k = 0; k < 6; k++) t.barra('amarilloMaquina', [T(-7.6 + k * 1.75, 3.95)[0], T(0, 3.9 + (k > 0 ? 0.1 * k : 0.3))[1], z * 1.045], [T(-7.4 + k * 1.75, 0)[0], T(0, 7.1)[1], z * 1.045], 0.2, 0.34)
      t.barra('amarilloMaquina', [...T(-7.6, 7.2), z * 1.02] as V3, [...T(2.4, 7.6), z * 1.02] as V3, 0.36, 0.3)
    }
    for (let k = 0; k < 5; k++) t.barra('amarilloMaquina', [...T(-6 + k * 1.8, 3.6 + k * 0.1), -4.3] as V3, [...T(-6 + k * 1.8, 3.6 + k * 0.1), 4.3] as V3, 0.34, 0.4)
    // por dentro, gastada
    t.cara('aceroGastado', [[...T(-8.9, 5.02), 4.2] as V3, [...T(-6, 4.13), 4.2] as V3, [...T(-6, 4.13), -4.2] as V3, [...T(-8.9, 5.02), -4.2] as V3], true).cara('aceroGastado', [[...T(-6, 4.13), 4.2] as V3, [...T(1.48, 4.53), 4.2] as V3, [...T(1.48, 4.53), -4.2] as V3, [...T(-6, 4.13), -4.2] as V3], true)
  })
  // la carga: un lomo de piedras
  const c = new Obra()
  const [nx, nz] = [9, 6]
  const azar = (i: number, j: number) => (Math.abs(Math.sin(i * 12.9 + j * 78.2) * 43758.5) % 1) - 0.5
  const p = (i: number, j: number): V3 => {
    const [u, v] = [i / nx, (j / nz) * 2 - 1]
    const borde = Math.min(1, Math.min(u, 1 - u) * 4) * Math.sqrt(Math.max(0, 1 - v * v * 0.9))
    return [T(-7.7 + u * 9.7, 0)[0], T(0, 6.3 + borde * 2.3 + azar(i, j) * 0.4)[1], v * 4.2]
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) c.cara('mineral', [p(i, j), p(i, j + 1), p(i + 1, j + 1)]).cara('mineral', [p(i, j), p(i + 1, j + 1), p(i + 1, j)])
  for (let k = 0; k < 9; k++) c.roca('roca', 0.42 + Math.abs(azar(k, 3)) * 0.8, T(-6 + k * 0.85, 0)[0], T(0, 8.1)[1], azar(k, 7) * 4.6, k)

  const r = new Obra()
  rueda(r, CAMION.radio, 1.45)
  return { chasis: o.listo('chasis'), tolva: t.listo('tolva'), carga: c.listo('carga'), rueda: r.listo('rueda') }
}

/** Un camión armado, quieto, para poner al lado de una pala. */
export function camionArmado() {
  const { chasis, tolva, carga, rueda: r } = partesCamion()
  const g = new THREE.Group()
  const caja = new THREE.Group()
  caja.position.set(...CAMION.pivote)
  caja.add(tolva, carga)
  g.add(chasis, caja)
  for (const [x, z] of CAMION.ruedas) {
    const w = r.clone()
    w.position.set(x, CAMION.radio, z)
    g.add(w)
  }
  return { grupo: g, caja, carga }
}

// ---------------------------------------------------------------- la pala eléctrica

/** Dónde se pone el camión para que la pala lo cargue: a esta distancia del centro, en este rumbo respecto del frente de excavación. */
export const CARGUIO = { radio: 14.6, angulo: -112 }

export function pala(codigo: string, estado: EstadoEquipo, conCamion: boolean): Modelo {
  const o = new Obra()
  // el tren de orugas
  oruga(o, 12, 2.7, 3.2, 5.3, 'aceroOscuro')
  oruga(o, 12, 2.7, 3.2, -5.3, 'aceroOscuro')
  o.caja('grisMaquina', 7, 1.8, 7.6, 0, 1, 0).cil('grisMaquina', 4.1, 0.9, 0, 2.8, 0, { lados: 36 }).cil('aceroOscuro', 4.4, 0.5, 0, 3.6, 0, { lados: 36 })
  // el cable eléctrico que la alimenta, por el suelo
  const cable: V3[] = Array.from({ length: 12 }, (_, k) => [-6 - k * 2.6, 0.16, Math.sin(k * 0.9) * 2.2])
  o.cano('naranja', cable, 0.13, false)
  // el banco tronado que va comiendo
  frente(o)
  if (estado !== 'operativo') cuadrilla(o, -3, 15, estado, 0)
  const grupo = o.listo(codigo)

  // ---- lo que gira: la tornamesa, la sala de máquinas, la cabina y la pluma
  const g = new Obra()
  g.caja('aceroOscuro', 17, 0.8, 11.6, -2.4, 4.2, 0)
  g.caja('amarilloMaquina', 14.4, 6.6, 9.6, -3.6, 5, 0).caja('blanco', 14.8, 0.5, 10, -3.6, 11.6, 0)
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) g.caja('aceroOscuro', 2.3, 2.6, 0.1, -8.6 + k * 3.1, 7.4, s * 4.83)
    g.pasarela([-10.6, 5, s * 5.6], [4.6, 5, s * 5.6], 1.3, s > 0 ? 'derecho' : 'izquierdo')
    g.baranda([[-10.8, 12.1, s * 4.9], [3.6, 12.1, s * 4.9]])
  }
  g.baranda([[-10.8, 12.1, -4.9], [-10.8, 12.1, 4.9]]).caja('aceroOscuro', 2.8, 6, 9.4, -11.4, 5, 0)
  g.letrero(codigo, 2.6, -3.6, 8.9, 4.9, { fondo: '#e3ae24', letra: '#26241f' }).letrero(codigo, 2.6, -3.6, 8.9, -4.9, { fondo: '#e3ae24', letra: '#26241f', giro: 180 })
  for (const x of [-8, -4.6, -1.2]) g.caja('grisMaquina', 2.2, 1.3, 2.6, x, 12.1, 1.4)
  // la cabina, alta y adelante
  g.caja('amarilloMaquina', 3.4, 5.4, 3.2, 4.6, 5, -3.9).caja('blanco', 3.6, 3, 3.4, 4.8, 10.4, -3.9).caja('vidrio', 0.12, 1.9, 3.1, 6.6, 11, -3.9).caja('vidrio', 2.8, 1.5, 3.46, 5, 11.3, -3.9).caja('blanco', 4.2, 0.24, 3.8, 4.9, 13.4, -3.9)
  // el caballete y los tirantes que sostienen la pluma
  for (const s of [-1, 1]) g.barra('amarilloMaquina', [1.6, 11.8, s * 2.6], [-0.4, 18.6, s * 1.4], 0.6).barra('amarilloMaquina', [-6, 11.8, s * 2.6], [-0.4, 18.6, s * 1.4], 0.44).barra('aceroOscuro', [-0.4, 18.6, s * 1.2], [16.9, 20.6, s * 0.9], 0.16)
  g.caja('amarilloMaquina', 1, 0.8, 3.6, -0.4, 18.3, 0)
  // la pluma, con sus poleas en la punta y el eje de empuje al medio
  for (const s of [-1, 1]) g.barra('amarilloMaquina', [3.4, 5.2, s * 2.2], [17, 20, s * 0.9], 0.6, 1.9)
  for (const t of [0.12, 0.34, 0.56, 0.78, 0.95]) g.barra('amarilloMaquina', [3.4 + 13.6 * t, 5.2 + 14.8 * t, -2.2 + 1.3 * t], [3.4 + 13.6 * t, 5.2 + 14.8 * t, 2.2 - 1.3 * t], 0.5, 1.2)
  for (const s of [-0.75, 0.75]) g.cil('aceroOscuro', 1.4, 0.34, 17.3, 20.4, s, { eje: 'z', lados: 30 }).cil('amarilloMaquina', 0.5, 0.5, 17.3, 20.4, s, { eje: 'z', lados: 16 })
  g.cil('grisMaquina', 0.9, 4.4, 9.2, 11.6, 0, { eje: 'z', lados: 20 })
  g.bola(estado === 'falla' ? 'baliza' : estado === 'mantencion' ? 'amarillo' : 'balizaVerde', 0.42, -6, 12.7, -3)
  const torre = g.listo('tornamesa')

  // ---- el brazo con el balde, y el cable de levante
  const b = new Obra()
  for (const s of [-1, 1]) b.barra('amarilloMaquina', [-4.6, 0, s * 1.75], [6.4, 0, s * 1.75], 0.5, 1)
  b.caja('amarilloMaquina', 0.8, 0.9, 4, -4.4, -0.45, 0).caja('amarilloMaquina', 1, 1.2, 4.2, 6.2, -0.6, 0)
  const brazo = b.listo('brazo')
  const d = new Obra()
  // el balde: abierto hacia adelante y arriba, con sus dientes
  d.prisma('aceroGastado', [[0, 1.2], [0.4, 1.2], [0.4, -2.8], [0, -2.8]], -2.5, 2.5)
  for (const s of [-1, 1]) d.prisma('aceroGastado', [[0, 1.2], [0, -2.9], [3.6, -2.6], [4.4, 1.6], [2.4, 2]], s * 2.5 - 0.15, s * 2.5 + 0.15)
  d.prisma('aceroGastado', [[3.6, -2.6], [4.4, 1.6], [4.1, 1.7], [3.3, -2.5]], -2.5, 2.5)
  for (let k = 0; k < 6; k++) d.en({ x: 4.3, y: 1.55, z: -2.2 + k * 0.88 }, () => d.prisma('aceroOscuro', [[-0.3, 0], [0.24, -0.1], [0.5, 1.5], [0.2, 0.9]], -0.17, 0.17))
  d.aro('aceroOscuro', 2.3, 0.2, 1.6, 2.2, 0, { eje: 'x', seg: 24 })
  const balde = d.listo('balde')
  const puerta = new THREE.Group()
  puerta.position.set(0.1, -2.75, 0)
  puerta.add(new Obra().caja('aceroGastado', 3.4, 0.3, 4.8, 1.75, -0.15, 0).caja('aceroOscuro', 3.2, 0.3, 0.4, 1.75, -0.4, 1.4).caja('aceroOscuro', 3.2, 0.3, 0.4, 1.75, -0.4, -1.4).listo())
  const dentro = new Obra().monton('mineral', 2.2, 1.3, 2, 0.8, 0, 14).caja('mineral', 3.2, 3, 4.6, 1.95, -2.3, 0).listo()
  const cables = [-0.75, 0.75].map((z) => {
    const m = new Obra().cil('aceroOscuro', 0.09, 1, 0, 0, 0, { lados: 6 }).listo()
    m.position.z = z
    return m
  })
  const munon = new THREE.Group()
  munon.position.set(9.2, 11.6, 0)
  const cuchara = new THREE.Group()
  cuchara.add(balde, puerta, dentro)
  brazo.add(cuchara)
  cuchara.position.set(6.6, 0, 0)
  munon.add(brazo)
  torre.add(munon, ...cables)
  grupo.add(torre)

  // el camión que espera su carga
  const camion = conCamion ? camionArmado() : null
  if (camion) {
    const a = (CARGUIO.angulo * Math.PI) / 180
    camion.grupo.position.set(Math.cos(a) * CARGUIO.radio, 0, -Math.sin(a) * CARGUIO.radio)
    camion.grupo.rotation.y = a + Math.PI / 2
    grupo.add(camion.grupo)
  }

  /** El ciclo: cavar, girar, vaciar y volver. */
  const CICLO = 26
  const punta = new THREE.Vector3(17.3, 20.4, 0)
  const entre = (t: number, a: number, z: number) => THREE.MathUtils.smoothstep(t, a, z)
  const poner = (t: number) => {
    const c = t % CICLO
    const vuelta = Math.floor(t / CICLO)
    const cava = entre(c, 0.5, 9)
    const gira = entre(c, 9, 13.5) * (1 - entre(c, 16.5, 21.5))
    const baja = entre(c, 19, 25.5)
    const alto = cava * (1 - baja)
    torre.rotation.y = (CARGUIO.angulo * Math.PI * gira) / 180
    const ang = THREE.MathUtils.lerp(-1.22, -0.12, alto)
    const largo = THREE.MathUtils.lerp(1.1, 3.2, Math.sin(Math.min(1, cava) * Math.PI * 0.5)) * (1 - baja) + 1.1 * baja - 1.6 * gira
    munon.rotation.z = ang
    brazo.position.x = largo - 1.2
    cuchara.rotation.z = -ang * 0.34 - 0.16
    const abre = entre(c, 13.6, 14.4) * (1 - entre(c, 17, 18.5))
    puerta.rotation.z = -1.35 * abre
    dentro.visible = c > 6 && c < 14.2
    // los cables van de la punta de la pluma al asa del balde
    torre.updateMatrixWorld(true)
    const asa = cuchara.localToWorld(new THREE.Vector3(1.6, 4.2, 0))
    torre.worldToLocal(asa)
    const dir = asa.clone().sub(punta)
    for (const m of cables) {
      m.position.set(punta.x + 0.9, punta.y, m.position.z)
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().sub(new THREE.Vector3(0.9, 0, 0)).normalize())
      m.scale.set(1, dir.clone().sub(new THREE.Vector3(0.9, 0, 0)).length(), 1)
    }
    if (camion) {
      // se llena en cuatro baldadas y vuelve a empezar
      const n = (vuelta % 5) + (c > 14.6 ? 1 : 0)
      camion.carga.visible = n > 0
      camion.carga.scale.set(1, 1, 1)
      camion.carga.position.y = -1.9 * (1 - Math.min(4, n) / 4)
    }
  }
  poner(estado === 'operativo' ? 5 : 1)
  return {
    grupo,
    animar: poner,
    caja: { w: 34, h: 21, d: 20, x: 3, y: 8 },
    vista: { azimut: -24, altura: 20, distancia: 66 },
    partes: [
      { nombre: 'Balde', texto: 'Se lleva unas 100 toneladas por vez: con tres o cuatro llena un camión.', en: [2, 2.2, 2.4], sigue: cuchara },
      { nombre: 'Pluma', texto: 'Sostiene las poleas del cable que levanta el balde.', en: [12.2, 15.4, 1.8], sigue: torre },
      { nombre: 'Sala de máquinas', texto: 'Los motores eléctricos: la pala se alimenta por cable, no usa diésel.', en: [-4, 10.4, 4.9], sigue: torre },
      { nombre: 'Orugas', texto: 'Solo para cambiarse de frente; mientras carga no se mueve.', en: [-2, 2, 6.9] },
      ...(conCamion ? [{ nombre: 'Camión en carguío', texto: 'Se pone al lado para que la pala gire lo menos posible.', en: [-5.4, 7, 15] as V3 }] : []),
    ],
  }
}

/** El frente de carguío: la roca ya tronada, en semicírculo delante de la pala. */
function frente(o: Obra) {
  const azar = (i: number, j: number) => (Math.abs(Math.sin(i * 17.3 + j * 51.7) * 43758.5) % 1) - 0.5
  const [na, nr] = [18, 6]
  const p = (i: number, j: number): V3 => {
    const a = -1.15 + (2.3 * i) / na
    const u = j / nr
    const lado = Math.min(1, Math.min(i, na - i) / 4)
    const r = 13.6 + u * 17 + azar(i, j) * 1.4
    const h = (j === 0 ? 0 : Math.sin(Math.min(1, u * 1.5) * Math.PI * 0.5) * 9.4 * (u > 0.72 ? 1 - (u - 0.72) * 3.4 : 1)) * (0.25 + 0.75 * lado) + (j ? azar(i + 3, j + 5) * 1.5 : -0.5)
    return [Math.cos(a) * r, Math.max(j === 0 || j === nr ? -1 : 0.1, h), Math.sin(a) * r]
  }
  for (let i = 0; i < na; i++) for (let j = 0; j < nr; j++) o.cara('mineral', [p(i, j), p(i + 1, j), p(i + 1, j + 1)], true).cara('mineral', [p(i, j), p(i + 1, j + 1), p(i, j + 1)], true)
  for (let k = 0; k < 40; k++) {
    const a = azar(k, 1) * 2.3
    const r = 13 + Math.abs(azar(k, 2)) * 6
    o.roca('roca', 0.4 + Math.abs(azar(k, 3)) * 1.5, Math.cos(a) * r, Math.max(0.1, (r - 13.4) * 0.9), Math.sin(a) * r, k)
  }
}

// ---------------------------------------------------------------- la perforadora

export function perforadora(codigo: string, estado: EstadoEquipo): Modelo {
  const o = new Obra()
  oruga(o, 9.4, 2, 1.7, 3.1)
  oruga(o, 9.4, 2, 1.7, -3.1)
  o.caja('amarilloMaquina', 14.6, 1.1, 6.4, -0.4, 2, 0).caja('amarilloMaquina', 7.6, 3.3, 5.6, -3.6, 3.1, 0).caja('blanco', 7.8, 0.3, 5.8, -3.6, 6.4, 0)
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) o.caja('aceroOscuro', 1.9, 1.9, 0.1, -6 + k * 2.4, 3.8, s * 2.83)
  o.caja('blanco', 2.7, 2.7, 2.6, 4.2, 3.1, 1.7).caja('vidrio', 0.12, 1.6, 2.3, 5.58, 3.9, 1.7).caja('vidrio', 2.1, 1.4, 2.66, 4.3, 4, 1.7).caja('blanco', 3.1, 0.2, 3, 4.2, 5.8, 1.7)
  o.pasarela([-7.4, 3.1, 3.7], [3, 3.1, 3.7], 1, 'derecho').baranda([[-7.4, 3.1, -3.2], [6.8, 3.1, -3.2]])
  // la torre: cuatro cordones con su celosía
  const [xt, H] = [5.6, 20]
  for (const x of [xt - 0.9, xt + 0.9]) for (const z of [-1.9, -0.1]) o.barra('amarilloMaquina', [x, 2.2, z - 0.4], [x, 2.2 + H, z - 0.4], 0.28)
  for (let k = 0; k < 10; k++) {
    const [y0, y1] = [2.4 + k * 2, 4.4 + k * 2]
    for (const z of [-2.3, -0.5]) o.barra('amarilloMaquina', [xt - 0.9, y0, z], [xt + 0.9, y1, z], 0.13)
    o.barra('amarilloMaquina', [xt - 0.9, y0, -2.3], [xt - 0.9, y1, -0.5], 0.13).barra('amarilloMaquina', [xt - 0.9, y1, -2.3], [xt - 0.9, y1, -0.5], 0.13)
  }
  o.caja('grisMaquina', 2.3, 0.7, 2.4, xt, 2 + H, -1.4).barra('amarilloMaquina', [-4.4, 6.4, -1.4], [xt - 0.8, 14, -1.4], 0.36)
  // las patas que la nivelan y la falda que atrapa el polvo
  for (const x of [-6.4, 6.6]) for (const z of [-2.8, 2.8]) o.cil('amarilloMaquina', 0.34, 1.9, x, 1.2, z, { lados: 12 }).cil('cromo', 0.22, 1.2, x, 0.2, z, { lados: 10 }).cil('aceroOscuro', 0.75, 0.2, x, 0.02, z, { lados: 14 })
  o.caja('goma', 3.2, 1.9, 3.2, xt, 0.15, -1.4)
  o.letrero(codigo, 1.3, -3.6, 4.4, 2.92, { fondo: '#e3ae24', letra: '#26241f' })
  // la malla de tronadura: los pozos ya hechos, cada uno con su cono de detritus
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const [x, z] = [xt - 8 - i * 7.4 + (j % 2) * 3.7, -1.4 - 12 + j * 8]
      if (Math.abs(z + 1.4) < 6 && x > -10) continue
      o.cil('mineralFino', 1.25, 0.75, x, -0.05, z, { r2: 0.42, lados: 12 }).cil('goma', 0.24, 0.04, x, 0.7, z, { lados: 12 })
      o.cil('naranja', 0.03, 1.3, x + 1.4, 0, z, { lados: 5 })
    }
  o.persona(-2, 0, 7.4, 200)
  if (estado !== 'operativo') cuadrilla(o, -1, 9, estado)
  const grupo = o.listo(codigo)
  const b = new Obra()
  b.caja('grisMaquina', 1.5, 1.7, 1.5, 0, 0, 0).cil('azulMaquina', 0.4, 1, -0.45, 1.7, 0, { lados: 12 }).cil('azulMaquina', 0.4, 1, 0.45, 1.7, 0, { lados: 12 })
  const cabezal = b.listo()
  const barra = new Obra().cil('acero', 0.2, 17, 0, -17, 0, { lados: 12 }).caja('aceroOscuro', 0.5, 0.5, 0.12, 0, -8, 0).caja('aceroOscuro', 0.5, 0.5, 0.12, 0, -4, 0).listo()
  cabezal.add(barra)
  cabezal.position.set(xt, 12, -1.4)
  grupo.add(cabezal)
  return {
    grupo,
    animar: (t) => {
      const c = (t % 44) / 44
      cabezal.position.y = c < 0.86 ? 19 - 13 * (c / 0.86) : 6 + 13 * ((c - 0.86) / 0.14)
      barra.rotation.y = t * 7
    },
    caja: { w: 18, h: 22, d: 10, y: 9.5 },
    vista: { azimut: 34, altura: 22, distancia: 55 },
    partes: [
      { nombre: 'Torre', texto: 'Guía la barra y le da el empuje: unas 45 toneladas sobre el tricono.', en: [xt, 17.4, -0.5] },
      { nombre: 'Cabezal', texto: 'Hace girar la barra mientras baja.', en: [0.4, 0.8, 0.8], sigue: cabezal },
      { nombre: 'Pozos perforados', texto: 'Tienen unos 16 m de hondo; se llenan con explosivo para romper el banco.', en: [xt - 15.4, 0.9, 2.6] },
      { nombre: 'Falda de goma', texto: 'Encierra el polvo de la perforación.', en: [xt + 1.4, 1.2, 0.2] },
    ],
  }
}

// ---------------------------------------------------------------- cargador, bulldozer y motoniveladora

export function cargador(codigo: string, estado: EstadoEquipo): Modelo {
  const o = new Obra()
  // atrás: el motor y la cabina; las ruedas de los dos trenes
  o.prisma('amarilloMaquina', [[-9.2, 2], [-9.2, 4.6], [-8.6, 5.2], [-1.2, 5.6], [-1.2, 2.2]], -2, 2)
  o.caja('aceroOscuro', 0.3, 2.4, 3.6, -9.3, 2.4, 0).caja('amarilloMaquina', 3.4, 0.6, 5.8, -5, 4.2, 0)
  o.caja('blanco', 2.7, 2.7, 2.6, -1.4, 5.6, 0).caja('vidrio', 0.12, 1.7, 2.3, 0, 6.2, 0).caja('vidrio', 2.1, 1.6, 2.66, -1.4, 6.2, 0).caja('blanco', 3.1, 0.24, 3, -1.4, 8.3, 0).bola('baliza', 0.18, -2.4, 8.8, 0.8)
  o.caja('amarilloMaquina', 5, 2.4, 2.6, 2, 2.2, 0).cil('aceroOscuro', 0.7, 2.6, -0.4, 1.8, 0, { lados: 16 })
  for (const x of [-5.4, 2.9]) for (const s of [-1, 1]) rueda(o, 2.1, 1.7, x, 2.1, s * 3)
  o.pasarela([-7.4, 5.3, 2.6], [-0.4, 5.3, 2.6], 1.1, 'derecho').escala([-1.4, 0.8, 4], [-1.4, 5.3, 3], 0.8)
  o.letrero(codigo, 1.2, -5.6, 3, 2.05, { fondo: '#e3ae24', letra: '#26241f' })
  o.monton('mineral', 10, 5.6, 20, -0.4, 0, 26)
  for (let k = 0; k < 14; k++) o.roca('roca', 0.3 + (k % 4) * 0.25, 9.8 + (k % 5) * 0.8, 0.2, ((k * 37) % 15) - 7, k)
  if (estado !== 'operativo') cuadrilla(o, -3, 9, estado)
  const grupo = o.listo(codigo)
  const b = new Obra()
  for (const s of [-1, 1]) b.prisma('amarilloMaquina', [[0, -0.5], [3, 0.5], [6.4, -1.8], [6.6, -1.1], [3.2, 1.4], [0, 0.6]], s * 1.6 - 0.2, s * 1.6 + 0.2)
  b.tubo('cromo', [-0.6, -1.4, 0.9], [2.8, 0.2, 0.9], 0.18).tubo('cromo', [-0.6, -1.4, -0.9], [2.8, 0.2, -0.9], 0.18)
  const brazos = b.listo()
  const c = new Obra()
  c.prisma('aceroGastado', [[0, 1.6], [-0.3, 0.2], [0.4, -1.2], [2.6, -1.4], [2.7, -1.2], [0.7, -0.9], [0.1, 0.2], [0.4, 1.7]], -3.7, 3.7)
  for (const s of [-1, 1]) c.prisma('aceroGastado', [[0, 1.6], [-0.3, 0.2], [0.4, -1.2], [2.6, -1.4], [1.8, 0.6], [0.4, 1.7]], s * 3.7 - 0.1, s * 3.7 + 0.1)
  for (let k = 0; k < 9; k++) c.caja('aceroOscuro', 0.8, 0.22, 0.3, 3, -1.42, -3.4 + k * 0.85)
  c.caja('mineral', 1.8, 1.4, 7, 1.2, -0.9, 0)
  const balde = c.listo()
  balde.position.set(6.5, -1.5, 0)
  brazos.add(balde)
  brazos.position.set(2.6, 4.4, 0)
  grupo.add(brazos)
  const animar = (t: number) => {
    const u = 0.5 - 0.5 * Math.cos(t * 0.5)
    brazos.rotation.z = -0.32 + 0.72 * u
    balde.rotation.z = 0.32 + 0.3 * u
  }
  animar(0)
  return {
    grupo,
    animar,
    caja: { w: 20, h: 9, d: 9, y: 4 },
    vista: { azimut: -28, altura: 22, distancia: 42 },
    partes: [
      pegada(balde, { nombre: 'Balde', texto: 'Lleva unas 35 toneladas; sirve para cargar camiones donde no conviene mover una pala.', en: [9.6, 3.2, 3] }),
      { nombre: 'Articulación', texto: 'Se dobla al medio para girar en poco espacio.', en: [-0.4, 3.6, 1.6] },
      { nombre: 'Neumáticos', texto: 'Miden unos 4 metros de alto, y van con cadenas donde el piso es de roca filosa.', en: [4.6, 3.8, 3.2] },
    ],
  }
}

export function bulldozer(codigo: string, estado: EstadoEquipo): Modelo {
  const o = new Obra()
  oruga(o, 6.6, 1.9, 0.95, 1.75)
  oruga(o, 6.6, 1.9, 0.95, -1.75)
  o.caja('amarilloMaquina', 6.2, 1.5, 2.3, 0.2, 0.8, 0).prisma('amarilloMaquina', [[0.4, 2.2], [3.6, 2], [3.6, 3.3], [0.4, 3.6]], -1, 1).caja('aceroOscuro', 0.16, 1.4, 1.8, 3.64, 1.9, 0)
  o.caja('amarilloMaquina', 2.6, 0.9, 3, -1.6, 2.2, 0).caja('blanco', 2, 1.8, 2, -1.1, 3, 0).caja('vidrio', 0.1, 1.2, 1.8, -0.06, 3.4, 0).caja('vidrio', 1.6, 1.1, 2.06, -1.1, 3.4, 0).caja('amarilloMaquina', 2.5, 0.2, 2.5, -1.1, 4.8, 0)
  o.cil('aceroOscuro', 0.13, 1.3, 1.4, 3.5, 0.5, { lados: 10 }).bola('baliza', 0.14, -1.8, 5.2, 0.7)
  // el desgarrador de atrás
  o.prisma('aceroOscuro', [[-3.6, 2.2], [-5.2, 1.9], [-5.5, 0.2], [-5.1, 0.1], [-4.7, 1.4], [-3.6, 1.6]], -0.2, 0.2).caja('amarilloMaquina', 0.7, 0.8, 2.6, -3.9, 1.6, 0)
  for (const s of [-1, 1]) o.barra('amarilloMaquina', [-0.6, 0.95, s * 2.4], [4.3, 0.7, s * 2.4], 0.3, 0.44).tubo('cromo', [2.8, 2.6, s * 0.8], [4.3, 1.7, s * 0.9], 0.1)
  // la hoja, curva
  const n = 6
  const hoja: [number, number][] = Array.from({ length: n + 1 }, (_, k) => [4.9 + 0.5 * Math.cos((k / n) * Math.PI), 0.05 + (2.4 * k) / n])
  o.prisma('aceroGastado', [...hoja.map(([x, y]): [number, number] => [x - (x - 4.9) * 0.6, y]), ...[...hoja].reverse().map(([x, y]): [number, number] => [x - (x - 4.9) * 0.6 - 0.2, y])], -3.2, 3.2)
  o.letrero(codigo, 0.7, 2, 2.3, 1.05, { fondo: '#e3ae24', letra: '#26241f' })
  const empuje = new Obra()
  empuje.monton('mineralFino', 3.4, 1.7, 7, -0.2, 0, 20)
  const g = new THREE.Group()
  g.add(o.listo(codigo), empuje.listo())
  const suelto = new Obra()
  if (estado !== 'operativo') cuadrilla(suelto, -2, 7, estado)
  for (let k = 0; k < 7; k++) suelto.monton('mineralFino', 3.4 + (k % 3), 1.5 + (k % 2) * 0.6, 15.5 + (k % 3), -0.3, -13 + k * 4.4, 16)
  const grupo = new THREE.Group()
  grupo.add(g, suelto.listo())
  return {
    grupo,
    animar: (t) => {
      const c = (t % 20) / 20
      g.position.x = c < 0.62 ? -7 + 13 * THREE.MathUtils.smoothstep(c / 0.62, 0, 1) : 6 - 13 * THREE.MathUtils.smoothstep((c - 0.62) / 0.38, 0, 1)
      g.children[1].visible = c < 0.62
    },
    caja: { w: 16, h: 6, d: 8, y: 2.4 },
    vista: { azimut: -30, altura: 24, distancia: 32 },
    partes: [
      { nombre: 'Hoja', texto: 'Empuja el lastre al borde y deja el botadero parejo.', en: [5.2, 2.6, 1.4], sigue: g },
      { nombre: 'Orugas', texto: 'Reparten sus 100 toneladas en el suelo: así no se hunde en el lastre recién botado.', en: [0.4, 1.8, 2.4], sigue: g },
      { nombre: 'Desgarrador', texto: 'Un diente que suelta el terreno duro.', en: [-5, 1.8, 0.6], sigue: g },
    ],
  }
}

export function motoniveladora(codigo: string, estado: EstadoEquipo): Modelo {
  const o = new Obra()
  o.prisma('amarilloMaquina', [[-7.6, 1.6], [-7.6, 3.6], [-2.6, 3.7], [-2.6, 1.6]], -1.2, 1.2).caja('aceroOscuro', 0.16, 1.5, 2, -7.66, 1.9, 0)
  o.caja('blanco', 2.1, 2.2, 2.2, -1.5, 2.7, 0).caja('vidrio', 0.1, 1.7, 2, -0.42, 3, 0).caja('vidrio', 1.7, 1.5, 2.26, -1.5, 3.1, 0).caja('amarilloMaquina', 2.6, 0.2, 2.6, -1.5, 4.9, 0).bola('baliza', 0.14, -2.2, 5.3, 0.7)
  o.prisma('amarilloMaquina', [[-0.6, 1.9], [-0.6, 2.7], [2.6, 3.4], [7.6, 2.3], [7.6, 1.5], [2.8, 2.6]], -0.36, 0.36)
  for (const x of [-6.4, -3.9]) for (const s of [-1, 1]) rueda(o, 1.05, 0.7, x, 1.05, s * 1.5, 18)
  for (const s of [-1, 1]) rueda(o, 1.05, 0.7, 7.3, 1.05, s * 1.5, 18)
  o.cil('aceroOscuro', 0.24, 2.8, 7.3, 1.1, 0, { eje: 'z', lados: 12 })
  o.aro('amarilloMaquina', 1.15, 0.16, 2.2, 1.7, 0, { seg: 26 })
  o.en({ x: 2.2, y: 0.05, giro: 32 }, () => o.prisma('aceroGastado', [[0.24, 0], [0, 0.4], [0.24, 1.1], [0.38, 1.05], [0.16, 0.4], [0.38, 0]], -3.6, 3.6))
  for (const s of [-1, 1]) o.tubo('cromo', [2.6, 3.5, s * 0.5], [2.2, 1.7, s * 1], 0.1)
  o.letrero(codigo, 0.7, -5, 2.5, 1.24, { fondo: '#e3ae24', letra: '#26241f' })
  if (estado !== 'operativo') cuadrilla(o, -2, 7, estado)
  const g = new THREE.Group()
  g.add(o.listo(codigo))
  return {
    grupo: g,
    animar: (t) => (g.position.x = 15 * Math.sin(t * 0.09)),
    caja: { w: 18, h: 6, d: 7, y: 2.4 },
    vista: { azimut: -30, altura: 24, distancia: 34 },
    partes: [
      { nombre: 'Hoja', texto: 'Empareja el camino: así los camiones gastan menos neumáticos y combustible.', en: [3.4, 1.4, 1.8], sigue: g },
      { nombre: 'Tornamesa', texto: 'Gira la hoja para ir dejando el material a un costado.', en: [2.2, 2.2, 0.6], sigue: g },
      { nombre: 'Cabina', texto: 'Va alta y con vidrios hasta abajo: el operador tiene que ver los dos extremos de la hoja.', en: [-1.2, 4.6, 1.2], sigue: g },
    ],
  }
}
