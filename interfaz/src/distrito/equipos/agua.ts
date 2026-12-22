// El agua y los relaves: la estación de bombas, la barcaza en la laguna y la estación de ciclones que arma el muro.
import * as THREE from 'three'
import type { EstadoEquipo } from '../demo'
import { cuadrilla } from './mina'
import type { Modelo } from './modelo'
import { Obra, repetir, lugar, type V3 } from './obra'

export function bombaDeAgua(codigo: string, estado: EstadoEquipo): Modelo {
  const o = new Obra()
  o.caja('loza', 30, 6, 20, 0, -5.7, 0)
  // la bomba multietapa: cuerpo partido, acople y motor
  o.caja('hormigon', 15, 1.2, 4.4, 0, 0.3, 0)
  o.cil('azulMaquina', 1.25, 4.6, 3, 3.2, 0, { eje: 'x', lados: 28 })
  for (let k = 0; k < 5; k++) o.cil('azulMaquina', 1.42, 0.3, 1.2 + k * 0.9, 3.2, 0, { eje: 'x', lados: 28 })
  for (const s of [-1, 1]) o.caja('azulMaquina', 4.8, 0.3, 0.4, 3, 3.05, s * 1.4).caja('azulMaquina', 0.7, 1.7, 2.4, 3 + s * 1.9, 1.5, 0)
  o.cil('cromo', 0.24, 1.6, 0, 3.2, 0, { eje: 'x', lados: 12 }).caja('amarilloMaquina', 1.5, 1.6, 1.4, -0.1, 2.4, 0)
  o.motor(-4, 1.5, 0, 1.4, 4.6, 'verdeMaquina').caja('grisMaquina', 1.4, 1.2, 1, -4, 4.6, 0)
  // la succión, la descarga con su válvula y el manifold común
  o.cano('aguaMaquina', [[1.4, 3.2, 1.2], [1.4, 3.2, 8.4], [1.4, -2, 8.4]], 0.75).cano('aguaMaquina', [[4.6, 4.2, 0], [4.6, 6.4, 0], [4.6, 6.4, -7], [4.6, 2, -7]], 0.6)
  o.cano('aguaMaquina', [[-15, 2, -7], [15, 2, -7]], 0.95)
  o.cil('rojoMaquina', 0.9, 0.9, 4.6, 6.4, -3, { eje: 'z', lados: 20 }).cil('rojoMaquina', 0.16, 1.4, 4.6, 7, -3, { lados: 8 }).aro('rojoMaquina', 0.8, 0.09, 4.6, 8.4, -3, { seg: 24, lados: 6 })
  o.cil('blanco', 0.34, 0.16, 5.4, 5.6, 0.2, { eje: 'z', lados: 18 }).caja('blanco', 0.12, 0.7, 0.12, 5.4, 4.9, 0)
  for (const x of [-12, -4, 12]) o.caja('hormigon', 1.2, 1.2, 1.8, x, 0.2, -7)
  // el techo liviano sobre cuatro pilares y el tablero
  for (const x of [-9, 9]) for (const z of [-4.4, 6]) o.viga('acero', [x, 0.3, z], [x, 9.4, z], 0.4)
  for (const z of [-4.4, 6]) o.viga('acero', [-9, 9.4, z], [9, 9.4, z], 0.4)
  o.caja('techoCeleste', 20, 0.3, 4.6, 0, 9.8, -4.2)
  o.caja('cremaMaquina', 4.4, 2.6, 1, -11.6, 0.3, 4.4).caja('grisMaquina', 0.9, 2, 0.06, -12.8, 0.6, 4.94).caja('grisMaquina', 0.9, 2, 0.06, -11.6, 0.6, 4.94).caja('grisMaquina', 0.9, 2, 0.06, -10.4, 0.6, 4.94)
  o.letrero(codigo, 1.3, -4, 0.35, 2.24).persona(-1.4, 0.3, 4.6, 190)
  if (estado !== 'operativo') cuadrilla(o, 4, 12.6, estado)
  const grupo = o.listo(codigo)
  const eje = new Obra()
  for (let k = 0; k < 4; k++) eje.en({ rx: k * 90 }, () => eje.caja('cromo', 0.5, 0.1, 0.36, -1.05, 0.22, 0))
  const acople = eje.listo()
  acople.position.y = 3.2
  grupo.add(acople)
  return {
    grupo,
    animar: (t) => (acople.rotation.x = t * 14),
    caja: { w: 24, h: 10, d: 17, y: 4 },
    vista: { azimut: 26, altura: 22, distancia: 44 },
    partes: [
      { nombre: 'Bomba multietapa', texto: 'Varias ruedas en serie suben la presión para vencer la altura hasta la planta.', en: [3.4, 4.7, 0.6] },
      { nombre: 'Motor', texto: 'Trabaja con media tensión.', en: [-4, 4.4, 1] },
      { nombre: 'Sellos', texto: 'Impiden que el agua salga por el eje. Se gastan con la arena fina.', en: [0.6, 3.6, 0.7] },
      { nombre: 'Válvula de descarga', texto: 'Aísla la bomba para poder intervenirla.', en: [4.6, 8.4, -3] },
    ],
  }
}

export function barcaza(codigo: string): Modelo {
  const o = new Obra()
  // los flotadores y la cubierta
  for (const z of [-5.2, 0, 5.2]) o.cil('naranja', 1.5, 26, 0, 0.5, z, { eje: 'x', lados: 22 }).cil('naranja', 1.5, 0.9, 13.4, 0.5, z, { eje: 'x', lados: 22, r2: 0.7 }).cil('naranja', 0.7, 0.9, -13.4, 0.5, z, { eje: 'x', lados: 22, r2: 1.5 })
  o.plataforma(0, 2.4, 0, 27, 14.6)
  for (const x of [-9, 0, 9]) o.viga('acero', [x, 2.1, -7], [x, 2.1, 7], 0.4)
  for (let k = 0; k < 3; k++) {
    const x = -7 + k * 7
    o.cil('azulMaquina', 0.95, 2.8, x, 4.2, 2.4, { lados: 22 }).cil('aceroOscuro', 1, 0.3, x, 7, 2.4, { lados: 22 }).cil('grisMaquina', 0.8, 1.8, x, 2.4, 2.4, { lados: 18 }).cil('grisMaquina', 0.5, 5, x, -2.6, 2.4, { lados: 14 })
    o.cano('aguaMaquina', [[x, 3, 2.4], [x, 3, -3.6]], 0.42).caja('rojoMaquina', 0.8, 0.9, 0.8, x, 2.7, -1)
  }
  o.cano('aguaMaquina', [[-10, 3, -3.6], [14, 3, -3.6], [18, 0.9, -3.6], [24, 0.6, -3.6]], 0.7)
  o.caja('blanco', 4, 2.8, 3.4, -10.4, 2.45, 4).caja('vidrio', 2.6, 1.1, 3.46, -10.4, 3.7, 4).caja('techoCeleste', 4.6, 0.2, 4, -10.4, 5.3, 4)
  // la grúa pórtico para sacar una bomba
  for (const x of [-11, 11]) for (const z of [0.6, 4.4]) o.barra('amarilloMaquina', [x, 2.4, z], [x, 9.6, 2.5], 0.36)
  o.caja('amarilloMaquina', 23, 0.7, 0.5, 0, 9.4, 2.5).caja('rojoMaquina', 1, 0.8, 0.8, 0, 8.6, 2.5)
  o.letrero(codigo, 1.5, 3, 4.2, 7.4).persona(3.4, 2.4, 5.4, 200).persona(-4, 2.4, -5.6, 20, 'balizaVerde')
  o.cil('acero', 0.08, 4, 12.6, 2.4, 6.4, { lados: 6 }).bola('luz', 0.24, 12.6, 6.6, 6.4)
  const grupo = new THREE.Group()
  const barca = o.listo(codigo)
  // el ducto flotante hasta la orilla, con sus boyas
  const d = new Obra()
  const ruta = (k: number): V3 => [24 + k * 5, 0.6, -3.6 + Math.sin(k * 0.32) * 7]
  d.cano('aguaMaquina', Array.from({ length: 18 }, (_, k) => ruta(k)), 0.62, false)
  const boya = new Obra().cil('naranja', 1.1, 2.6, 0, 0.5, 0, { eje: 'x', lados: 16 }).listo()
  grupo.add(barca, d.listo(), repetir(boya, Array.from({ length: 9 }, (_, k) => lugar(...ruta(k * 2)))))
  return {
    grupo,
    animar: (t) => {
      barca.position.y = 0.09 * Math.sin(t * 0.9)
      barca.rotation.set(0.006 * Math.sin(t * 0.7), 0, 0.005 * Math.sin(t * 0.55 + 1))
    },
    caja: { w: 34, h: 11, d: 18, y: 3 },
    vista: { azimut: 30, altura: 24, distancia: 58 },
    partes: [
      { nombre: 'Bombas verticales', texto: 'Toman el agua clara de la superficie de la laguna.', en: [0, 7.2, 2.4] },
      { nombre: 'Flotadores', texto: 'La barcaza sube y baja con la laguna.', en: [6, 1.4, 6.6] },
      { nombre: 'Ducto flotante', texto: 'Lleva el agua a la estación de bombas de la orilla.', en: [27, 1.6, -2.6] },
    ],
  }
}

export function ciclonesDeArena(codigo: string): Modelo {
  const o = new Obra()
  o.caja('ripio', 60, 8, 30, 0, -7.9, 0)
  for (const x of [-7, 7]) for (const z of [-5, 5]) o.viga('acero', [x, 0, z], [x, 15, z], 0.5).caja('hormigon', 1.6, 0.8, 1.6, x, 0, z)
  for (const y of [7.4, 15]) for (const z of [-5, 5]) o.viga('acero', [-7, y, z], [7, y, z], 0.42)
  for (const y of [7.4, 15]) for (const x of [-7, 7]) o.viga('acero', [x, y, -5], [x, y, 5], 0.42)
  for (const s of [-1, 1]) o.barra('acero', [-7, 0.4, s * 5], [7, 7.4, s * 5], 0.2)
  o.plataforma(0, 11.4, 0, 14.6, 10.8).escala([14.6, 0.2, 4], [7.6, 11.4, 4], 1)
  o.cano('grisMaquina', [[-30, 1, -8], [-9, 1, -8], [-9, 14.6, -8], [-9, 14.6, 0], [6, 14.6, 0]], 0.62)
  for (let k = 0; k < 6; k++) {
    const x = -5.6 + k * 2.3
    for (const s of [-1, 1]) {
      o.cano('grisMaquina', [[x, 14.6, 0], [x, 14.4, s * 2.2]], 0.24, false)
      o.cil('rojoMaquina', 0.6, 1, x, 13.3, s * 2.8, { lados: 18 }).cil('rojoMaquina', 0.24, 2, x, 11.3, s * 2.8, { r2: 0.58, lados: 18 }).cil('goma', 0.16, 0.8, x, 10.5, s * 2.8, { r2: 0.24, lados: 12 })
    }
  }
  // abajo cae la arena, que forma el muro; el agua con lo fino sigue a la cubeta
  o.torno('grisMaquina', [[5.4, 10.6], [1.4, 7.8], [1.2, 7.8], [5.2, 10.7]], 0, 0, 0, { lados: 30 }).cano('naranja', [[0, 7.8, 0], [0, 5.4, 2], [0, 3.6, 9], [0, 3.2, 14]], 0.5)
  o.cano('azulMaquina', [[-6, 14.9, 4], [8.6, 14.9, 4], [8.6, 1.4, 6], [26, 1, 10]], 0.5)
  for (let k = 0; k < 5; k++) o.monton('arena', 7 - k * 0.5, 3.4 - k * 0.3, -14 + k * 9, -0.2, 17 + (k % 2) * 3, 22)
  o.letrero(codigo, 1.6, 0, 8.2, 5.3).persona(3, 11.4, 4, 200).persona(-10, 0.1, 9, 120, 'balizaVerde')
  return {
    grupo: o.listo(codigo),
    caja: { w: 26, h: 17, d: 20, y: 7 },
    vista: { azimut: 28, altura: 24, distancia: 58 },
    partes: [
      { nombre: 'Ciclones de arena', texto: 'Separan la arena gruesa del relave.', en: [1.4, 13.6, 3.5] },
      { nombre: 'Arena para el muro', texto: 'Con ella se levanta el muro del tranque, compactada por capas.', en: [0, 3.4, 16] },
      { nombre: 'Lamas', texto: 'Lo fino y el agua van a la cubeta.', en: [17, 1.9, 8] },
    ],
  }
}
