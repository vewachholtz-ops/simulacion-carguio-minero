// Dónde está cada equipo. Una unidad es un lugar con uno o varios equipos (una nave de molienda tiene cuatro): de lejos se
// dibuja tosca, como se ve en la foto; de cerca, montaje.ts la cambia por los equipos detallados. Las posiciones de las
// plantas van en píxeles de la foto (10 m cada uno); las de la mina salen de lugares.json. Qué hay adentro de cada edificio
// es ilustrativo.
import * as THREE from 'three'
import type { Pedido } from './equipos'
import { CORREA } from './equipos/correa'
import type { DefInterior } from './equipos/nave'
import lugares from './lugares.json'
import type { NombreMaterial } from './materiales'
import { aEscena, type Relieve, yEn } from './relieve'

type Px = [x: number, y: number]

export interface EnUnidad extends Pick<Pedido, 'celdas' | 'tramo' | 'radio'> {
  codigo: string
  /** El tipo, si no se deduce del código (los que no tienen uno). */
  tipo?: string
  /** Su lugar dentro de la unidad, en metros, y su giro, en grados. */
  x?: number
  z?: number
  giro?: number
}

export interface Unidad {
  sector: string
  /** El centro en la escena y el giro, en radianes. */
  x: number
  z: number
  giro: number
  escala: number
  /** El largo y el ancho del suelo que ocupa. */
  suelo: [number, number]
  /** La altura de su piso, si no es la del terreno (sobre el muelle). */
  y?: number
  /** El edificio que los contiene, si están bajo techo. */
  nave?: DefInterior & { techo: NombreMaterial; aguas: number }
  equipos: EnUnidad[]
}

/** Los equipos de la mina van algo más grandes que en la realidad, para que se distingan sin salirse de su lugar. */
export const ESCALA_MINA = 1.4

/** El tamaño aproximado de cada tipo (largo, alto, ancho): para tocarlo antes de que se arme el detalle, y para su suelo. */
export const TAMANO: Record<string, [w: number, h: number, d: number]> = {
  CH: [66, 40, 60], CV: [CORREA.largo, 14, 9], MS: [36, 20, 22], MB: [30, 13, 18], CI: [28, 24, 17], FL: [132, 14, 40], CO: [52, 17, 14],
  ES: [126, 14, 126], ER: [126, 14, 126], PA: [34, 21, 20], PE: [18, 22, 10], CF: [20, 9, 9], BU: [16, 6, 8], MO: [18, 6, 7],
  BR: [24, 10, 17], BA: [34, 11, 18], CR: [26, 17, 20], RI: [94, 6, 84], AP: [132, 20, 24], PS: [98, 8, 98], SX: [134, 10, 29],
  EW: [430, 15, 46], RC: [92, 13, 60], GE: [32, 10, 18], PT: [44, 10, 20], CA: [15, 8, 10],
  FI: [16, 13, 13], BC: [166, 20, 44], CB: [26, 34, 56], DS: [60, 10, 34], BI: [46, 9, 20],
}
export const tipoDe = (e: { codigo: string; tipo?: string }) => e.tipo ?? e.codigo.split('-')[0]
export function tamanoDe(e: { codigo: string; tipo?: string; radio?: number }): [w: number, h: number, d: number] {
  return e.radio ? [e.radio * 2 + 4, 14, e.radio * 2 + 4] : TAMANO[tipoDe(e)]
}

type DefUnidad = [sector: string, centro: Px, giro: number, equipos: EnUnidad[], nave?: Unidad['nave']]

/** Las de las plantas. */
const EN_PLANTA: DefUnidad[] = [
  [
    'los-colorados', [1208, 800.5], -70,
    [{ codigo: 'MS-01', x: 27, z: -22 }, { codigo: 'MB-11', x: -46, z: -24 }, { codigo: 'MB-12', x: -46, z: 8 }, { codigo: 'CI-01', x: 34, z: 24 }],
    { w: 150, d: 110, h: 38, techo: 'techoAzul', muro: 'muroAzul', aguas: 3, grua: '80 t', puente: 0.66 },
  ],
  ['los-colorados', [1223.5, 814.5], 20, [{ codigo: 'FL-01', celdas: [2, 8, 6.2] }]],
  ['los-colorados', [1240, 821], 5, [{ codigo: 'CO-01' }]],
  ['los-colorados', [1238.5, 809], -25, [{ codigo: 'ES-01' }]],
  ['los-colorados', [1246, 783.5], 0, [{ codigo: 'ER-01' }]],
  ...([[1245.5, 797], [1252, 771.5], [1265.5, 766]] as Px[]).map((c, i): DefUnidad => ['los-colorados', c, i * 24 - 20, [{ codigo: '', tipo: 'ER' }]]),
  [
    'laguna-seca', [1198.8, 1680], 58,
    [{ codigo: 'MS-02', x: 22, z: -20 }, { codigo: 'MB-21', x: -42, z: -24 }, { codigo: 'MB-22', x: -42, z: 7 }, { codigo: 'CI-02', x: 28, z: 19 }],
    { w: 128, d: 88, h: 40, techo: 'techoCrema', aguas: 3, grua: '80 t', puente: 0.7 },
  ],
  [
    'laguna-seca', [1220, 1691.5], 58,
    [{ codigo: 'MS-03', x: 62, z: -8 }, { codigo: 'MB-23', x: 0, z: -8 }, { codigo: 'MB-24', x: -37, z: -8 }, { codigo: 'CI-03', x: -66, z: 6 }],
    { w: 176, d: 58, h: 38, techo: 'techoCrema', aguas: 1, grua: '80 t', puente: 0.42 },
  ],
  ['laguna-seca', [1183.2, 1688.6], 58, [{ codigo: 'FL-02', celdas: [5, 5, 6.6] }]],
  ['laguna-seca', [1217.6, 1707.5], 58, [{ codigo: 'FL-03', celdas: [6, 4, 6.2] }], { w: 98, d: 140, h: 24, techo: 'techoAmarillo', aguas: 6 }],
  ['laguna-seca', [1165.5, 1679.5], 100, [{ codigo: 'ES-02' }]],
  ['laguna-seca', [1176.5, 1660], 60, [{ codigo: 'ER-02' }]],
  ['laguna-seca', [1151, 1688], 150, [{ codigo: 'ER-03' }]],
  ...([[1163.5, 1665], [1143.5, 1701], [1156.5, 1708.5]] as Px[]).map((c, i): DefUnidad => ['laguna-seca', c, 130 + i * 60, [{ codigo: '', tipo: 'ER' }]]),
  ['sxew', [788.5, 683.7], -1.5, [{ codigo: 'EW-01' }]],
  ['sxew', [816.4, 684.3], -1.5, [{ codigo: 'RC-01' }]],
  ['sxew', [781.2, 704.5], 90, [{ codigo: 'SX-01' }]],
  ['sxew', [788.4, 704.5], 90, [{ codigo: 'SX-02' }]],
  ['campamento', [597.3, 727.3], 0, [{ codigo: 'PT-01' }]],
  ['campamento', [593.7, 714.5], 0, [{ codigo: 'GE-01' }]],
]

type LonLat = [number, number]
interface DefLugar {
  tipo: string
  sector: string
  codigo?: string
  lat?: number
  lon?: number
  /** Hacia dónde mira un equipo, en grados desde el este hacia el norte. */
  giro?: number
  /** El azimut del frente de un chancador: por donde sale la correa. */
  frente?: number
  puntos?: LonLat[]
}
export const LUGARES = lugares.instalaciones as unknown as DefLugar[]

/** Dónde va el tramo detallado de una correa: al medio de su tramo recto más cercano a la mitad del recorrido. */
export function tramoDeCorrea(r: Relieve, puntos: LonLat[]) {
  const p = puntos.map(([lon, lat]) => aEscena(r, lon, lat))
  const largos = p.slice(1).map((b, i) => Math.hypot(b.x - p[i].x, b.z - p[i].z))
  const mitad = largos.reduce((a, b) => a + b, 0) / 2
  let andado = 0
  let mejor = { i: 0, lejos: Infinity }
  largos.forEach((l, i) => {
    const lejos = l < CORREA.largo + 40 ? Infinity : Math.max(0, Math.abs(andado + l / 2 - mitad) - l / 2)
    if (lejos < mejor.lejos) mejor = { i, lejos }
    andado += l
  })
  const [a, b] = [p[mejor.i], p[mejor.i + 1]]
  const l = largos[mejor.i]
  const [ux, uz] = [(b.x - a.x) / l, (b.z - a.z) / l]
  const x = (a.x + b.x) / 2
  const z = (a.z + b.z) / 2
  const en = (s: number) => ({ x: x + ux * s, z: z + uz * s })
  return { tramo: mejor.i, x, z, giro: -Math.atan2(uz, ux), desde: en(-CORREA.largo / 2), hasta: en(CORREA.largo / 2) }
}

export function unidades(r: Relieve): Unidad[] {
  const rad = (g: number) => (g * Math.PI) / 180
  const lista = EN_PLANTA.map(([sector, [px, py], giro, equipos, nave]): Unidad => {
    const [w, , d] = TAMANO[tipoDe(equipos[0])]
    return { sector, x: px * 10 - r.ladoX / 2, z: py * 10 - r.ladoZ / 2, giro: rad(giro), escala: 1, suelo: nave ? [nave.w, nave.d] : [w, d], nave, equipos }
  })
  for (const l of LUGARES) {
    const codigo = l.codigo
    if (!codigo) continue
    if (l.tipo === 'correa' && l.puntos) {
      const t = tramoDeCorrea(r, l.puntos)
      const sube = yEn(r, t.hasta.x, t.hasta.z) - yEn(r, t.desde.x, t.desde.z)
      lista.push({ sector: l.sector, x: t.x, z: t.z, giro: t.giro, escala: 1, suelo: [CORREA.largo, 6], equipos: [{ codigo, tramo: [CORREA.largo, sube] }] })
    } else if (l.lat !== undefined && l.lon !== undefined) {
      const { x, z } = aEscena(r, l.lon, l.lat)
      const tipo = codigo.split('-')[0]
      const [w, , d] = TAMANO[tipo]
      const deMina = ['PA', 'PE', 'CF', 'BU', 'MO'].includes(tipo)
      lista.push({
        sector: l.sector,
        x,
        z,
        giro: l.frente === undefined ? rad(l.giro ?? 0) : Math.PI - rad(l.frente),
        escala: deMina ? ESCALA_MINA : 1,
        suelo: [w, d],
        equipos: [{ codigo }],
      })
    }
  }
  return lista
}

/** El plano de una unidad (o de un equipo adentro) en la escena. */
export function matrizDe(u: Unidad, y: number, e?: EnUnidad) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(u.x, y, u.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), u.giro), new THREE.Vector3(u.escala, u.escala, u.escala))
  if (e && (e.x || e.z || e.giro))
    m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(e.x ?? 0, 0, e.z ?? 0), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ((e.giro ?? 0) * Math.PI) / 180), new THREE.Vector3(1, 1, 1)))
  return m
}

/** La altura del piso de una unidad: la del punto más alto de su suelo, para que el terreno no asome. */
export function pisoDe(r: Relieve, u: Unidad) {
  if (tipoDe(u.equipos[0]) === 'CV') {
    const c = Math.cos(u.giro) * (CORREA.largo / 2)
    const s = -Math.sin(u.giro) * (CORREA.largo / 2)
    return (yEn(r, u.x - c, u.z - s) + yEn(r, u.x + c, u.z + s)) / 2
  }
  let y = -Infinity
  const [w, d] = [u.suelo[0] * u.escala, u.suelo[1] * u.escala]
  const [c, s] = [Math.cos(u.giro), Math.sin(u.giro)]
  for (let i = -4; i <= 4; i++)
    for (let j = -4; j <= 4; j++) {
      const [x, z] = [(i * w) / 8, (j * d) / 8]
      y = Math.max(y, yEn(r, u.x + x * c + z * s, u.z - x * s + z * c))
    }
  return y
}
