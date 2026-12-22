// Los óxidos: el riego y el apilador de las pilas, la piscina de solución, la extracción por solventes, la nave de
// electroobtención con sus cátodos y los rectificadores.
import * as THREE from 'three'
import type { EstadoEquipo } from '../demo'
import { MAT } from '../materiales'
import { cuadrilla } from './mina'
import { type Modelo, correrTextura, materialQueCorre, pegada } from './modelo'
import { interior } from './nave'
import { Obra, lugar, repetir, type V3 } from './obra'

export function riego(codigo: string, estado: EstadoEquipo): Modelo {
  const o = new Obra()
  const [W, D] = [86, 64]
  const seco = estado !== 'operativo'
  // el módulo: la superficie de la pila, mojada donde se riega
  o.caja('pila', W + 14, 5, D + 14, 0, -4.9, 0)
  if (!seco) o.caja('pilaMojada', W, 0.12, D, 0, 0.1, 0)
  o.cano('aguaMaquina', [[-W / 2 - 4, 0.7, D / 2 + 3], [W / 2 + 4, 0.7, D / 2 + 3]], 0.5).cano('aguaMaquina', [[-W / 2 - 4, 0.7, D / 2 + 3], [-W / 2 - 4, 0.7, D / 2 + 26]], 0.6)
  for (let k = 0; k < 7; k++) {
    const x = -W / 2 + 6 + (k * (W - 12)) / 6
    o.cano('verdeMaquina', [[x, 0.7, D / 2 + 3], [x, 0.45, D / 2], [x, 0.36, -D / 2]], 0.16, false).caja('rojoMaquina', 0.5, 0.6, 0.5, x, 0.55, D / 2 + 1.4)
    // las líneas de goteros
    for (let j = 0; j < 40; j++) o.barra('goma', [x - 5.6, 0.24, -D / 2 + 0.8 + j * 1.6], [x + 5.6, 0.24, -D / 2 + 0.8 + j * 1.6], 0.07)
  }
  // la estación de filtros
  o.en({ x: -W / 2 + 12, z: D / 2 + 12 }, () => {
    o.caja('loza', 18, 0.5, 9, 0, 0, 0)
    for (let k = 0; k < 4; k++) o.cil('verdeMaquina', 1.2, 2.6, -6 + k * 4, 1, 0, { lados: 22 }).bola('verdeMaquina', 1.2, -6 + k * 4, 3.6, 0, 0.4).cano('aguaMaquina', [[-6 + k * 4, 1.6, 1.1], [-6 + k * 4, 1.6, 2.6]], 0.26, false)
    o.cano('aguaMaquina', [[-8.4, 1.6, 2.6], [8.4, 1.6, 2.6]], 0.36).letrero(codigo, 1.2, 0, 0.6, 4.4)
  })
  o.persona(-W / 2 + 22, 0.2, D / 2 + 9, 200).persona(8, 0.2, 14, 90, 'balizaVerde')
  if (seco) cuadrilla(o, 16, D / 2 + 12, estado)
  return {
    grupo: o.listo(codigo),
    caja: { w: W + 8, h: 6, d: D + 20, y: 1, z: 6 },
    vista: { azimut: 24, altura: 30, distancia: 96 },
    partes: [
      { nombre: 'Goteros', texto: 'Mojan la pila de a poco con solución ácida, durante meses.', en: [4, 0.6, 4] },
      { nombre: 'Matriz de riego', texto: 'Reparte la solución entre las líneas.', en: [20, 1.4, D / 2 + 3] },
      { nombre: 'Filtros', texto: 'Sacan lo que podría tapar los goteros.', en: [-W / 2 + 12, 4.4, D / 2 + 12] },
    ],
  }
}

export function apilador(codigo: string): Modelo {
  const o = new Obra()
  const L = 132
  o.caja('pila', L + 26, 5, 74, 0, -4.9, 0)
  // el puente sobre orugas
  for (const z of [-3.4, 3.4]) {
    for (const y of [9, 14.4]) o.barra('amarilloMaquina', [-L / 2, y, z], [L / 2, y, z], 0.5, 0.6)
    const n = 24
    for (let k = 0; k < n; k++) {
      const [a, b] = [-L / 2 + (L * k) / n, -L / 2 + (L * (k + 1)) / n]
      o.barra('amarilloMaquina', [a, 9, z], [a, 14.4, z], 0.3).barra('amarilloMaquina', k % 2 ? [a, 14.4, z] : [a, 9, z], k % 2 ? [b, 9, z] : [b, 14.4, z], 0.26)
    }
  }
  for (let k = 0; k <= 12; k++) o.barra('amarilloMaquina', [-L / 2 + (L * k) / 12, 14.4, -3.4], [-L / 2 + (L * k) / 12, 14.4, 3.4], 0.26)
  for (let k = 0; k < 5; k++) {
    const x = -L / 2 + 8 + (k * (L - 16)) / 4
    for (const s of [-1, 1]) {
      o.barra('amarilloMaquina', [x, 9, s * 3], [x, 3, s * 5.4], 0.6)
      o.caja('goma', 5.4, 1.9, 1.5, x, 0.05, s * 5.6).caja('amarilloMaquina', 4, 1.1, 1.7, x, 0.5, s * 5.6).caja('amarilloMaquina', 1.6, 1.5, 1.6, x, 1.9, s * 5.6)
    }
    o.motor(x + 2, 2, 5.4, 0.4, 1.1, 'azulMaquina')
  }
  o.pasarela([-L / 2, 9.4, 4.8], [L / 2, 9.4, 4.8], 1.3, 'derecho')
  o.letrero(codigo, 2.2, -20, 10.6, 3.8, { fondo: '#e3ae24', letra: '#26241f' })
  // lo ya apilado: un cordón largo de mineral
  for (let k = 0; k < 17; k++) o.monton('mineralFino', 9.4, 5.6 + (k % 3) * 0.3, -L / 2 + 4 + k * 7, -0.2, -17 - (k % 2) * 1.4, 18)
  o.persona(20, 9.4, 4.8, 90).persona(-8, 0.1, 14, 170, 'balizaVerde')
  const grupo = o.listo(codigo)
  // el carro que descarga y recorre el puente
  const c = new Obra()
  c.caja('naranja', 7, 3.4, 8, 0, 14.8, 0).caja('blanco', 2.6, 2.6, 2.6, -2, 18.2, 2.2).caja('vidrio', 2.64, 1.2, 2.64, -2, 19, 2.2)
  c.barra('naranja', [0, 16.6, -3], [0, 15.4, -17], 2.2, 0.8).barra('naranja', [0, 21, -1], [0, 16, -15], 0.2).barra('naranja', [0, 15, 0], [0, 21, -1], 0.5).cara('mineralFino', [[-0.9, 17.1, -3], [0.9, 17.1, -3], [0.9, 15.9, -17], [-0.9, 15.9, -17]], true)
  c.torno('mineralFino', [[0.5, 6], [0.9, 15]], 0, 0, -17, { lados: 12 })
  const carro = c.listo('carro')
  const cinta = materialQueCorre(MAT.cinta)
  const g = new THREE.PlaneGeometry(L, 2.6)
  g.rotateX(-Math.PI / 2)
  const uv = g.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * L) / 6)
  const banda = new THREE.Mesh(g, cinta)
  banda.position.y = 12
  grupo.add(carro, banda)
  return {
    grupo,
    animar: (t) => {
      carro.position.x = (L / 2 - 14) * Math.sin(t * 0.05)
      correrTextura(cinta, (-t * 4) / 6)
    },
    caja: { w: L, h: 20, d: 24, y: 8, z: -4 },
    vista: { azimut: 34, altura: 26, distancia: 104 },
    partes: [
      { nombre: 'Puente', texto: 'Avanza sobre orugas y deja la pila pareja.', en: [-20, 14.8, 3.6] },
      pegada(carro, { nombre: 'Carro de descarga', texto: 'Recorre el puente y bota el mineral por un costado.', en: [0, 21, 0] }),
      { nombre: 'Mineral apilado', texto: 'Óxido chancado y aglomerado, listo para regar.', en: [18, 5, -14] },
    ],
  }
}

export function piscina(codigo: string): Modelo {
  const o = new Obra()
  const [W, D] = [90, 88]
  const anillo = (w: number, d: number, y: number): V3[] => [[-w / 2, y, d / 2], [w / 2, y, d / 2], [w / 2, y, -d / 2], [-w / 2, y, -d / 2]]
  const [a, b, c, e] = [anillo(W + 26, D + 26, -6), anillo(W + 8, D + 8, 2.2), anillo(W, D, 2.2), anillo(W - 14, D - 14, -2.6)]
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4
    o.cara('ripio', [a[k], a[j], b[j], b[k]]).cara('ripio', [b[k], b[j], c[j], c[k]]).cara('geomembrana', [c[k], c[j], e[j], e[k]])
  }
  o.cara('solucionRica', anillo(W - 5, D - 5, 0.4))
  const orilla = anillo(W + 7, D + 7, 2.2)
  o.baranda([...orilla, orilla[0]])
  // la torre de bombas
  o.pasarela([W / 2 + 4, 2.5, 6], [W / 2 - 14, 2.5, 6], 1.6).plataforma(W / 2 - 17, 2.5, 6, 7, 9, 'e')
  for (const z of [3.4, 8.6]) o.cil('azulMaquina', 0.7, 2.2, W / 2 - 17, 3.6, z, { lados: 18 }).cil('grisMaquina', 0.44, 6, W / 2 - 17, -2.4, z, { lados: 14 }).cano('organico', [[W / 2 - 17, 3.2, z], [W / 2 - 12, 3.2, z], [W / 2 + 6, 3.2, z]], 0.34)
  o.cano('organico', [[W / 2 + 6, 3.2, 3.4], [W / 2 + 6, 3.2, 26], [W / 2 + 6, 1, 38]], 0.5)
  o.letrero(codigo, 1.5, 0, 2.4, D / 2 + 3.8).persona(W / 2 - 1, 2.5, 6, 90).persona(-10, 2.2, D / 2 + 2, 170, 'balizaVerde')
  return {
    grupo: o.listo(codigo),
    caja: { w: W + 10, h: 8, d: D + 10, y: 1 },
    vista: { azimut: 28, altura: 30, distancia: 96 },
    partes: [
      { nombre: 'Solución rica', texto: 'Lo que escurre de las pilas, cargado de cobre: por eso el color.', en: [-6, 0.8, 4] },
      { nombre: 'Lámina', texto: 'Una membrana que no deja filtrar nada al suelo.', en: [-W / 2 + 3, 1, 10] },
      { nombre: 'Bombas', texto: 'Mandan la solución a la planta SX.', en: [W / 2 - 17, 6, 6] },
    ],
  }
}

export function solventes(codigo: string): Modelo {
  const o = new Obra()
  const [L, D] = [120, 21]
  o.caja('loza', L + 34, 6, D + 14, -6, -5.7, 0)
  // el decantador: un estanque largo y bajo, con el orgánico arriba
  o.caja('hormigon', L, 0.6, D, 6, 0.3, 0)
  for (const s of [-1, 1]) o.caja('hormigon', L, 3.4, 0.6, 6, 0.3, (s * D) / 2).caja('hormigon', 0.6, 3.4, D, 6 + (s * L) / 2, 0.3, 0)
  o.caja('organicoLiquido', L - 26, 0.1, D - 0.6, -6.6, 3, 0).caja('electrolito', 23, 0.1, D - 0.6, 54, 2.8, 0)
  for (const x of [-46, -30, 41]) o.caja('hormigon', 0.5, 3.6, D, x, 0.3, 0)
  // la cubierta de paneles, abierta en un tramo para ver
  for (let k = 0; k < 13; k++) if (k !== 4 && k !== 5 && k !== 11 && k !== 12) o.en({ x: -50 + k * 8.6, y: 3.9 }, () => o.prisma('techoBlanco', [[-4.1, 0], [4.1, 0], [4.1, 0.25], [0, 0.9], [-4.1, 0.25]], -D / 2 - 0.4, D / 2 + 0.4))
  for (const s of [-1, 1]) o.pasarela([-54, 4, s * (D / 2 + 1.2)], [L / 2 + 6, 4, s * (D / 2 + 1.2)], 1.4, s > 0 ? 'derecho' : 'izquierdo')
  o.escala([L / 2 + 14, 0.3, D / 2 + 1.2], [L / 2 + 7, 4, D / 2 + 1.2], 1)
  // los mezcladores
  for (let k = 0; k < 3; k++) {
    const z = -6.8 + k * 6.8
    o.caja('cremaMaquina', 6.4, 5.2, 6.2, -58.4, 0.3, z).caja('organicoLiquido', 5.8, 0.1, 5.6, -58.4, 5.46, z)
    for (const s of [-0.7, 0.7]) o.viga('aceroOscuro', [-62, 6.4, z + s], [-54.8, 6.4, z + s], 0.36)
    o.cil('grisMaquina', 0.7, 1, -58.4, 6.6, z, { lados: 18 }).cil('azulMaquina', 0.6, 1.8, -58.4, 7.6, z, { lados: 18 }).cil('cromo', 0.16, 3, -58.4, 3.8, z, { lados: 10 })
  }
  o.cano('organico', [[-66, 1.4, -8], [-66, 1.4, 12], [40, 1.4, 14.4]], 0.45).cano('electrolitoCano', [[50, 1.2, 15.6], [-66, 1.2, 15.6]], 0.4)
  o.letrero(codigo, 1.7, -30, 1, D / 2 + 0.34).persona(-22, 4, D / 2 + 1.2, 180).persona(20, 0.3, D / 2 + 5, 200, 'balizaVerde')
  return {
    grupo: o.listo(codigo),
    caja: { w: L + 14, h: 10, d: D + 8, x: -2, y: 3 },
    vista: { azimut: 30, altura: 30, distancia: 86 },
    partes: [
      { nombre: 'Mezcladores', texto: 'Revuelven la solución rica con un solvente orgánico que atrapa el cobre.', en: [-58.4, 9.6, 6.8] },
      { nombre: 'Fase orgánica', texto: 'El solvente flota, cargado de cobre.', en: [-13, 3.3, 4] },
      { nombre: 'Electrolito', texto: 'Recibe el cobre, ya limpio, y va a electroobtención.', en: [54, 3.1, 4] },
    ],
  }
}

/** La nave de electroobtención: cientos de celdas con sus placas, el puente grúa y los cátodos terminados. */
export function electroobtencion(codigo: string, w = 430, d = 46, h = 15): Modelo {
  const o = new Obra()
  const filas = interior(o, { w, d, h, paso: 14, muro: 'muro', zocalo: 10 })
  const paso = 2.15
  const porLado = Math.floor((w - 60) / paso)
  const c = new Obra()
  c.caja('cremaMaquina', 1.9, 1.7, 14, 0, 0.6, 0).caja('electrolito', 1.6, 0.05, 13.6, 0, 2.2, 0)
  for (let k = 0; k < 13; k++) c.caja('cobre', 1.72, 0.3, 0.3, 0, 2.2, -6.3 + k * 1.05)
  const lugares: THREE.Matrix4[] = []
  for (const z of [-11.4, 11.4]) for (let k = 0; k < porLado; k++) if (k % 40 < 38) lugares.push(lugar(-w / 2 + 22 + k * paso, 0.2, z))
  for (const z of [-19.2, -3.6, 3.6, 19.2]) o.caja('cobre', w - 60, 0.24, 0.5, -8, 2.3, z)
  o.caja('techoArena', w - 40, 0.12, 5.4, -4, 0.28, 0)
  // los cátodos terminados: paquetes de placas de cobre
  const p = new Obra()
  for (let k = 0; k < 9; k++) p.caja('cobre', 1.05, 0.13, 1.1, 0.03 * ((k * 7) % 3), 0.2 + k * 0.17, 0.03 * ((k * 5) % 3))
  for (const s of [-0.3, 0.3]) p.caja('aceroOscuro', 0.08, 1.56, 1.14, s, 0.2, 0)
  p.caja('oxido', 1, 0.2, 1, 0, 0, 0)
  const paquetes: THREE.Matrix4[] = []
  for (let i = 0; i < 7; i++) for (let j = 0; j < 9; j++) if ((i * 3 + j) % 11) paquetes.push(lugar(w / 2 - 17 + i * 2.1, 0.25, -16 + j * 2.1, (i * 7 + j * 3) % 5))
  // la máquina despegadora
  o.en({ x: w / 2 - 10, z: 11 }, () => {
    o.caja('azulMaquina', 13, 2.8, 3.4, 0, 0.25, 0).caja('amarilloMaquina', 2.4, 4.4, 4, -3, 0.25, 0).caja('vidrio', 2, 1.4, 3.5, 2.4, 1.6, 0)
    for (let k = 0; k < 9; k++) o.caja('cobre', 0.08, 1.1, 1.1, 3.4 + k * 0.32, 3.1, 0)
  })
  o.letrero(codigo, 1.6, 0, 3, d / 2 + 0.3).persona(10, 0.3, 0.6, 90).persona(-34, 0.3, -0.8, 270, 'balizaVerde').persona(w / 2 - 14, 0.3, 6, 200)
  const grupo = o.listo(codigo)
  grupo.add(...filas, ...repetir(c.listo(), lugares).children, ...repetir(p.listo(), paquetes).children)
  const g = new Obra()
  for (const s of [-1.3, 1.3]) g.caja('amarilloMaquina', 0.8, 1.3, d - 3, s, h - 3.4, 0)
  for (const s of [-1, 1]) g.caja('amarilloMaquina', 4.6, 0.8, 1, 0, h - 3.8, s * (d / 2 - 2))
  const carro = new Obra()
  carro.caja('grisMaquina', 3, 1.1, 2.6, 0, h - 2.2, 0)
  for (const s of [-5.4, 5.4]) carro.barra('aceroOscuro', [0, h - 2.2, 0], [0, 6.4, s], 0.1)
  carro.caja('amarilloMaquina', 0.8, 0.6, 13.6, 0, 6, 0)
  for (let k = 0; k < 17; k++) carro.caja('cobre', 1.1, 1.3, 0.09, 0, 4.6, -6.4 + k * 0.8)
  const puente = g.listo()
  const gancho = carro.listo()
  gancho.position.z = 11.4
  puente.add(gancho)
  grupo.add(puente)
  return {
    grupo,
    animar: (t) => (puente.position.x = 30 + 34 * Math.sin(t * 0.08)),
    caja: { w, h, d, y: 4 },
    vista: { azimut: 38, altura: 34, distancia: 74 },
    partes: [
      { nombre: 'Celdas', texto: 'La corriente hace que el cobre se pegue a las placas, átomo por átomo.', en: [8, 3, 11.4] },
      pegada(puente, { nombre: 'Puente grúa', texto: 'Cosecha las placas después de unos seis días.', en: [0, h - 2, 11] }),
      { nombre: 'Barras de cobre', texto: 'Llevan miles de amperes de una celda a otra.', en: [-18, 2.8, 3.6] },
    ],
  }
}

export function rectificador(codigo: string): Modelo {
  const o = new Obra()
  const filas = interior(o, { w: 92, d: 60, h: 13, paso: 15, muro: 'muroOscuro', zocalo: 10 })
  for (let k = 0; k < 4; k++) {
    o.en({ x: -30 + k * 20, z: -4 }, () => {
      o.caja('hormigon', 12, 0.8, 14).caja('grisMaquina', 6.4, 5.4, 5, 0, 1, 2)
      for (const s of [-1, 1]) for (let j = 0; j < 8; j++) o.caja('grisMaquina', 1.4, 4, 0.16, s * 4.1, 1.7, -0.2 + j * 0.62)
      for (let j = 0; j < 3; j++) {
        const x = -1.7 + j * 1.7
        o.cil('blanco', 0.2, 1.8, x, 6.4, 2.6, { lados: 10 })
        for (let q = 0; q < 5; q++) o.cil('blanco', 0.36, 0.1, x, 6.5 + q * 0.32, 2.6, { lados: 12 })
        o.barra('cobre', [x, 8.2, 2.6], [x, 9.8, -4], 0.14)
      }
      o.cil('grisMaquina', 0.8, 4.4, 0, 8.4, 4.4, { eje: 'x', lados: 18 })
      o.caja('cremaMaquina', 9, 3.4, 3, 0, 0.8, -4.6)
      for (let j = 0; j < 4; j++) o.caja('aceroOscuro', 1.7, 2.6, 0.06, -3.3 + j * 2.2, 1.2, -3.06)
      for (const s of [-0.7, 0.7]) o.caja('cobre', 0.5, 0.7, 12, s - 2.6, 4.4, -10)
      o.letrero(k ? `T${k + 1}` : codigo, 1.2, 0, 3.6, 4.55)
    })
  }
  for (const y of [4.4, 5.6]) o.caja('cobre', 84, 0.7, 0.5, 0, y, -17)
  o.persona(-8, 0.3, 14, 190).persona(-10, 0.3, 15, 60, 'balizaVerde')
  const grupo = o.listo(codigo)
  grupo.add(...filas)
  return {
    grupo,
    caja: { w: 92, h: 13, d: 60, y: 4 },
    vista: { azimut: 26, altura: 32, distancia: 88 },
    partes: [
      { nombre: 'Transformador', texto: 'Baja la tensión y sube la corriente.', en: [-30, 7, 0.6] },
      { nombre: 'Rectificador', texto: 'Convierte la corriente alterna en continua, la que necesita el cobre para depositarse.', en: [-10, 4.4, -8] },
      { nombre: 'Barras de cobre', texto: 'Llevan la corriente a la nave de celdas.', en: [14, 6.4, -17] },
    ],
  }
}
