// Las plantas, levantadas sobre su huella: cada edificio, estanque y piscina está donde la foto satelital lo muestra, con
// su tamaño y el color de su techo. Lo que la foto no dice (las alturas, qué hay adentro, cuál molino es cuál) es
// ilustrativo. Las posiciones van en píxeles de la foto: 10 m cada uno, desde la esquina noroeste del encuadre.
import * as THREE from 'three'
import { acopio, caja, celdas, cilindro, correaAerea, type DefNave, espesador, MAT, molino, nave, naveAbierta, type NombreMaterial, parron } from './piezas'
import { type Relieve, yEn } from './relieve'

type Px = [x: number, y: number]
/** Dónde va el centro, hacia dónde apunta el largo (grados desde el este hacia el norte) y cómo es. */
type EnPlanta<T> = [centro: Px, giro: number, def: T]

export interface Planta {
  naves?: EnPlanta<DefNave>[]
  /** Naves de molienda sin muros: el molino SAG y los de bolas, a la vista. */
  molienda?: EnPlanta<{ w: number; d: number; h: number; techo: NombreMaterial; bolas: number }>[]
  celdas?: EnPlanta<{ filas: number; cuantas: number; r: number }>[]
  estanques?: [centro: Px, r: number, alto: number, material: NombreMaterial][]
  columnas?: Px[]
  espesadores?: Px[]
  /** Radio de los espesadores, en metros. */
  radioEspesador?: number
  acopios?: [centro: Px, r: number][]
  /** Piscinas y patios planos: largo, ancho y material. */
  planos?: EnPlanta<{ w: number; d: number; material: NombreMaterial }>[]
  subestaciones?: EnPlanta<{ w: number; d: number }>[]
  correas?: [desde: Px, alto: number, hasta: Px, alto: number][]
  parrones?: [Px, Px][]
  /** Pabellones en filas: cuántas columnas y filas, con techos crema y rojos alternados. */
  pabellones?: EnPlanta<{ columnas: number; filas: number; largo: number }>[]
  /** Dónde va la etiqueta de cada equipo, y a qué altura. */
  equipos: Record<string, [centro: Px, alto: number]>
}

export const PLANTAS: Record<string, Planta> = {
  'los-colorados': {
    naves: [
      [[1208, 800.5], -70, { w: 150, d: 110, h: 38, techo: 'techoAzul', muro: 'muroAzul', aguas: 3 }],
      [[1216, 795], -70, { w: 205, d: 46, h: 46, techo: 'techoAzul', muro: 'muroAzul' }],
      [[1226.8, 804.5], -70, { w: 42, d: 140, h: 20, techo: 'techoAzul', muro: 'muroAzul', aguas: 4 }],
      [[1242.5, 833.5], -108, { w: 120, d: 18, h: 9, techo: 'techoAzul' }],
      [[1238.5, 830], -108, { w: 42, d: 40, h: 10, techo: 'techoAzul' }],
      [[1255.4, 850], -90, { w: 160, d: 58, h: 24, techo: 'techoAzul', muro: 'muroAzul', aguas: 2 }],
      [[1260.8, 850], -90, { w: 158, d: 36, h: 13, techo: 'techoBlanco' }],
      [[1244.6, 856.5], -108, { w: 34, d: 14, h: 7, techo: 'techoBlanco' }],
    ],
    molienda: [[[1226.6, 795.5], -70, { w: 100, d: 92, h: 40, techo: 'techoAzul', bolas: 2 }]],
    celdas: [[[1223.5, 814.5], 20, { filas: 2, cuantas: 8, r: 6.2 }]],
    columnas: [[1233.5, 805.5], [1234, 807], [1234.5, 808.5], [1235, 810]],
    estanques: [
      [[1224, 775.5], 25, 12, 'tanqueOscuro'],
      [[1230.5, 770], 17, 11, 'tanqueOscuro'],
      [[1222, 788], 23, 12, 'tanqueOscuro'],
      [[1229.5, 788], 21, 12, 'tanqueOscuro'],
      [[1227.5, 781.5], 15, 14, 'tanque'],
      [[1231.5, 781], 9, 12, 'tanque'],
    ],
    espesadores: [[1238.5, 809], [1245.5, 797], [1246, 783.5], [1252, 771.5], [1265.5, 766]],
    radioEspesador: 61,
    acopios: [[[1212, 826], 34]],
    subestaciones: [[[1258, 812], 0, { w: 80, d: 60 }]],
    correas: [
      [[1217, 836], 5, [1212, 826], 27],
      [[1211, 822], 6, [1214, 807], 40],
    ],
    parrones: [[[1236, 790], [1229, 800]], [[1226, 777], [1240, 790]], [[1231, 812], [1238, 803]]],
    equipos: {
      'MS-01': [[1224, 793], 62],
      'MB-11': [[1229, 796], 56],
      'MB-12': [[1226, 801], 50],
      'CI-01': [[1219, 806], 58],
      'FL-01': [[1223.5, 814.5], 20],
      'CO-01': [[1234.3, 807.8], 34],
      'ES-01': [[1238.5, 809], 16],
      'ER-01': [[1246, 783.5], 16],
    },
  },
  'laguna-seca': {
    naves: [
      [[1190.3, 1674], 58, { w: 112, d: 128, h: 40, techo: 'techoCrema', aguas: 5 }],
      [[1191.6, 1692], 58, { w: 150, d: 92, h: 24, techo: 'techoAmarillo', aguas: 4 }],
      [[1217.6, 1707.5], 58, { w: 98, d: 140, h: 28, techo: 'techoAmarillo', aguas: 6 }],
      [[1195.6, 1657.2], 58, { w: 40, d: 28, h: 9, techo: 'techoCrema' }],
      [[1201.8, 1659.5], 58, { w: 52, d: 16, h: 8, techo: 'techoCrema' }],
      [[1205.4, 1660.2], 58, { w: 52, d: 16, h: 8, techo: 'techoCrema' }],
      [[1197.6, 1665.3], 58, { w: 34, d: 24, h: 10, techo: 'techoAmarillo' }],
      [[1172.6, 1705.6], 58, { w: 30, d: 54, h: 11, techo: 'techoAmarillo' }],
      [[1181.6, 1707], 58, { w: 52, d: 24, h: 12, techo: 'techoAmarillo' }],
      [[1177.6, 1644], 58, { w: 34, d: 30, h: 12, techo: 'techoAmarillo' }],
      [[1171, 1725.5], 58, { w: 60, d: 26, h: 8, techo: 'techoBlanco' }],
    ],
    molienda: [
      [[1198.8, 1680], 58, { w: 128, d: 88, h: 46, techo: 'techoCrema', bolas: 2 }],
      [[1220, 1691.5], 58, { w: 176, d: 58, h: 42, techo: 'techoCrema', bolas: 2 }],
    ],
    celdas: [[[1183.2, 1688.6], 58, { filas: 4, cuantas: 8, r: 7.2 }]],
    columnas: [[1205, 1709], [1206.4, 1711.2], [1207.8, 1713.4], [1203.6, 1706.8]],
    estanques: [
      [[1189, 1634.5], 20, 14, 'tanqueOscuro'],
      [[1197.3, 1636.2], 20, 14, 'tanqueOscuro'],
      [[1194.6, 1640.8], 20, 14, 'tanqueOscuro'],
      [[1191, 1647], 21, 14, 'tanqueOscuro'],
      [[1188.3, 1651.7], 20, 14, 'tanqueOscuro'],
      [[1183, 1645.5], 24, 13, 'tanqueOscuro'],
      [[1171.5, 1639], 13, 16, 'tanque'],
      [[1174, 1634], 10, 12, 'tanque'],
      [[1209, 1682.5], 10, 13, 'tanque'],
      [[1211.5, 1686], 8, 11, 'tanque'],
    ],
    espesadores: [[1165.5, 1679.5], [1176.5, 1660], [1151, 1688], [1163.5, 1665], [1143.5, 1701], [1156.5, 1708.5]],
    radioEspesador: 61,
    acopios: [[[1204.6, 1697], 30], [[1248, 1664], 55]],
    planos: [
      [[1183, 1638.5], 58, { w: 235, d: 215, material: 'patio' }],
      [[1245.5, 1672.6], 58, { w: 84, d: 80, material: 'solucion' }],
      [[1239.8, 1684], 58, { w: 92, d: 84, material: 'solucion' }],
      [[1254, 1697.8], 58, { w: 145, d: 52, material: 'solucion' }],
    ],
    subestaciones: [[[1217, 1657.5], -32, { w: 130, d: 100 }]],
    correas: [
      [[1240, 1654], 6, [1248, 1664], 44],
      [[1246, 1668], 6, [1224.5, 1683.5], 36],
      [[1213, 1676], 6, [1202.5, 1674], 40],
      [[1209, 1704], 14, [1204.6, 1697], 24],
    ],
    parrones: [[[1169, 1673], [1182, 1681]], [[1157, 1697], [1178, 1697]], [[1188, 1655], [1193, 1665]], [[1196, 1699], [1210, 1704]]],
    equipos: {
      'MS-02': [[1202.5, 1674.5], 66],
      'MB-21': [[1197.5, 1682], 58],
      'MB-22': [[1194.6, 1677], 64],
      'CI-02': [[1190, 1672], 56],
      'FL-02': [[1183, 1688.6], 22],
      'ES-02': [[1165.5, 1679.5], 16],
      'ER-02': [[1176.5, 1660], 16],
      'MS-03': [[1224, 1685], 58],
      'MB-23': [[1220, 1691.5], 58],
      'MB-24': [[1216.5, 1697], 58],
      'CI-03': [[1211, 1702], 46],
      'FL-03': [[1217.6, 1707.5], 46],
      'ER-03': [[1151, 1688], 16],
    },
  },
  sxew: {
    naves: [
      [[788.5, 683.7], -1.5, { w: 430, d: 46, h: 15, techo: 'techoArena' }],
      [[825, 684.6], -1.5, { w: 268, d: 84, h: 13, techo: 'techoGris', aguas: 2 }],
      [[824.5, 696], 0, { w: 74, d: 24, h: 9, techo: 'techoArena' }],
      [[824, 701], 0, { w: 40, d: 18, h: 7, techo: 'techoBlanco' }],
      [[800, 702], 0, { w: 26, d: 18, h: 8, techo: 'techoGris' }],
    ],
    planos: [
      [[778, 704.5], 90, { w: 145, d: 21, material: 'verde' }],
      [[781.2, 704.5], 90, { w: 145, d: 21, material: 'solucion' }],
      [[784.4, 704.5], 90, { w: 145, d: 21, material: 'verde' }],
      [[788.4, 704.5], 90, { w: 145, d: 21, material: 'solucion' }],
      [[791.6, 704.5], 90, { w: 145, d: 21, material: 'verde' }],
      [[787, 694.3], -4, { w: 225, d: 17, material: 'solucion' }],
      [[803, 710], 0, { w: 60, d: 58, material: 'solucion' }],
      [[770, 729], 0, { w: 122, d: 56, material: 'solucion' }],
    ],
    estanques: [
      [[764, 711.5], 17, 11, 'tanque'],
      [[768.6, 711.5], 17, 11, 'tanque'],
      [[773.2, 711.5], 17, 11, 'tanque'],
      [[764, 704.5], 12, 9, 'tanque'],
      [[768, 704.5], 12, 9, 'tanque'],
    ],
    parrones: [[[775, 696.5], [812, 696.5]], [[774.5, 698], [774.5, 711]]],
    equipos: {
      'EW-01': [[782, 683.7], 28],
      'RC-01': [[815, 684.6], 26],
      'SX-01': [[781.2, 701], 12],
      'SX-02': [[788.4, 708], 12],
    },
  },
  campamento: {
    naves: [
      [[611.6, 659], 73, { w: 92, d: 42, h: 10, techo: 'techoRojo' }],
      [[611, 683.5], 73, { w: 60, d: 28, h: 8, techo: 'techoRojo' }],
      [[607.6, 706], 80, { w: 140, d: 36, h: 10, techo: 'techoBlanco', aguas: 2 }],
      [[593.7, 714.5], 90, { w: 38, d: 22, h: 8, techo: 'techoBlanco' }],
    ],
    pabellones: [
      [[622.6, 661], 73, { columnas: 3, filas: 1, largo: 88 }],
      [[633.8, 664], 73, { columnas: 2, filas: 1, largo: 88 }],
      [[615.6, 672], 73, { columnas: 10, filas: 1, largo: 82 }],
      [[604, 682.8], 73, { columnas: 3, filas: 1, largo: 68 }],
      [[621.8, 684], 73, { columnas: 3, filas: 1, largo: 82 }],
      [[602.8, 691.4], 73, { columnas: 3, filas: 1, largo: 66 }],
      [[619, 692], 73, { columnas: 3, filas: 1, largo: 72 }],
      [[600.6, 704.6], 80, { columnas: 3, filas: 2, largo: 66 }],
      [[616.2, 706], 80, { columnas: 3, filas: 2, largo: 66 }],
      [[614.8, 722.4], 82, { columnas: 4, filas: 1, largo: 76 }],
    ],
    estanques: [[[596, 727], 9, 9, 'tanque'], [[598.6, 727.6], 9, 9, 'tanque']],
    equipos: { 'PT-01': [[597.3, 727.3], 20], 'GE-01': [[593.7, 714.5], 20] },
  },
}

export interface PlantasListas {
  grupo: THREE.Group
  equipos: { codigo: string; x: number; y: number; z: number }[]
  /** Puntos de luz para la noche: x, y, z de cada uno. */
  luces: number[]
}

/** Levanta una planta sobre el relieve: cada pieza se apoya en el suelo que tiene debajo. */
export function construirPlanta(r: Relieve, p: Planta): PlantasListas {
  const grupo = new THREE.Group()
  const luces: number[] = []
  const lugar = ([x, y]: Px) => ({ x: x * 10 - r.ladoX / 2, z: y * 10 - r.ladoZ / 2 })
  const suelo = (x: number, z: number) => yEn(r, x, z)
  const poner = (o: THREE.Object3D, centro: Px, giro = 0, sobre = 0) => {
    const { x, z } = lugar(centro)
    o.position.set(x, suelo(x, z) + sobre, z)
    o.rotation.y = (giro * Math.PI) / 180
    grupo.add(o)
    return o
  }
  const luz = (o: THREE.Object3D, x: number, y: number, z: number) => {
    o.updateMatrixWorld(true)
    const v = new THREE.Vector3(x, y, z).applyMatrix4(o.matrixWorld)
    luces.push(v.x, v.y, v.z)
  }

  for (const [c, giro, d] of p.naves ?? []) {
    const o = poner(nave(d), c, giro)
    const n = Math.max(1, Math.round(d.w / 70))
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) luz(o, ((i + 0.5) / n - 0.5) * d.w, Math.min(d.h * 0.8, 16), s * (d.d / 2 + 4))
  }
  for (const [c, giro, d] of p.molienda ?? []) {
    const o = poner(naveAbierta(d.w, d.d, d.h, d.techo), c, giro)
    o.add(caja(d.w + 6, 14, d.d + 6, MAT.hormigon, 0, -12.8, 0))
    const sag = molino(8.6, 12, 'tanque')
    sag.position.set(d.w * 0.3, 1.2, d.d * 0.16)
    sag.rotation.y = Math.PI / 2
    o.add(sag)
    for (let i = 0; i < d.bolas; i++) {
      const m = molino(5.8, 17, 'tanque')
      m.position.set(d.w * (0.02 - i * 0.24), 1.2, d.d * 0.2)
      m.rotation.y = Math.PI / 2
      o.add(m)
    }
    // las baterías de ciclones, arriba, al otro extremo
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      o.add(cilindro(1.3, 6, MAT.verde, -d.w * 0.42 + Math.cos(a) * 6, d.h * 0.52, d.d * 0.22 + Math.sin(a) * 6, 10))
    }
    for (const x of [-0.35, 0, 0.35]) luz(o, d.w * x, d.h * 0.6, d.d * 0.3)
  }
  for (const [c, giro, d] of p.celdas ?? []) {
    const o = new THREE.Group()
    const paso = d.r * 2 + 2.4
    for (let f = 0; f < d.filas; f++) {
      const fila = celdas(d.cuantas, d.r, paso)
      fila.position.z = (f - (d.filas - 1) / 2) * (d.r * 2 + 7)
      o.add(fila)
    }
    const ancho = d.cuantas * paso + 8
    const fondo = d.filas * (d.r * 2 + 7) + 4
    o.add(caja(ancho, 13, fondo, MAT.patio, 0, -12.4, 0))
    poner(o, c, giro)
    for (const x of [-0.35, 0.35]) luz(o, ancho * x, 16, 0)
  }
  for (const [c, radio, alto, mat] of p.estanques ?? []) {
    const o = new THREE.Group()
    o.add(cilindro(radio, alto + 10, MAT[mat], 0, -10, 0, 32), cilindro(radio * 0.98, 0.6, MAT.aceroOscuro, 0, alto, 0, 32), caja(1, alto, 0.6, MAT.amarillo, radio + 0.4, 0, 0))
    poner(o, c)
  }
  for (const c of p.columnas ?? []) {
    const o = new THREE.Group()
    o.add(cilindro(4.4, 40, MAT.tanque, 0, -12, 0, 18), cilindro(5.2, 1, MAT.amarillo, 0, 24, 0, 18))
    poner(o, c)
  }
  ;(p.espesadores ?? []).forEach((c, i) => luz(poner(espesador(p.radioEspesador ?? 60, 0.7 + i * 1.3), c, 0, 2), 0, 14, 0))
  for (const [c, radio] of p.acopios ?? []) poner(acopio(radio), c)
  for (const [c, giro, d] of p.planos ?? []) {
    const o = new THREE.Group()
    // el borde de tierra y, adentro, el patio o el líquido
    const patio = d.material === 'patio'
    if (!patio) o.add(caja(d.w + 6, 12, d.d + 6, MAT.hormigon, 0, -10.6, 0))
    o.add(caja(d.w, 12, d.d, MAT[d.material], 0, patio ? -10.8 : -10.3, 0))
    poner(o, c, giro)
  }
  for (const [c, giro, d] of p.subestaciones ?? []) {
    const o = new THREE.Group()
    o.add(caja(d.w, 12, d.d, MAT.hormigon, 0, -11.4, 0))
    const nx = Math.round(d.w / 22)
    const nz = Math.round(d.d / 26)
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const x = (i - (nx - 1) / 2) * 22
        const z = (j - (nz - 1) / 2) * 26
        o.add(caja(0.8, 13, 0.8, MAT.acero, x - 7, 0, z), caja(0.8, 13, 0.8, MAT.acero, x + 7, 0, z), caja(16, 0.8, 0.8, MAT.acero, x, 12.6, z))
        o.add(caja(5.5, 4.6, 4, (i + j) % 3 ? MAT.techoGris : MAT.blanco, x, 0.4, z + 7), cilindro(0.5, 3, MAT.oxido, x - 1.4, 5, z + 7, 8), cilindro(0.5, 3, MAT.oxido, x + 1.4, 5, z + 7, 8))
      }
    poner(o, c, giro)
    luz(o, 0, 14, 0)
  }
  for (const [a, ya, b, yb] of p.correas ?? []) {
    const pa = lugar(a)
    const pb = lugar(b)
    grupo.add(correaAerea(new THREE.Vector3(pa.x, suelo(pa.x, pa.z) + ya, pa.z), new THREE.Vector3(pb.x, suelo(pb.x, pb.z) + yb, pb.z), suelo))
  }
  for (const [a, b] of p.parrones ?? []) {
    const pa = lugar(a)
    const pb = lugar(b)
    const y = Math.max(suelo(pa.x, pa.z), suelo(pb.x, pb.z))
    grupo.add(parron(new THREE.Vector3(pa.x, y, pa.z), new THREE.Vector3(pb.x, y, pb.z)))
  }
  for (const [c, giro, d] of p.pabellones ?? []) {
    const { x, z } = lugar(c)
    const g = (giro * Math.PI) / 180
    for (let i = 0; i < d.columnas; i++)
      for (let j = 0; j < d.filas; j++) {
        const u = (j - (d.filas - 1) / 2) * (d.largo + 10)
        const v = (i - (d.columnas - 1) / 2) * 22
        const px = x + u * Math.cos(g) + v * Math.sin(g)
        const pz = z - u * Math.sin(g) + v * Math.cos(g)
        const o = nave({ w: d.largo, d: 13, h: 6.5, techo: i % 2 ? 'techoRojo' : 'techoCrema', muro: 'techoBlanco' })
        o.position.set(px, suelo(px, pz), pz)
        o.rotation.y = g
        grupo.add(o)
        if (i % 2 === 0) luz(o, 0, 8, 9)
      }
  }
  // contenedores y camionetas repartidos entre los edificios: dan la escala
  const centros = [...(p.naves ?? []).map((n) => n[0]), ...(p.molienda ?? []).map((n) => n[0])]
  const colores: NombreMaterial[] = ['techoRojo', 'azul', 'blanco', 'techoGris', 'naranja', 'blanco']
  centros.forEach(([cx, cy], k) => {
    for (let i = 0; i < 5; i++) {
      const a = k * 2.4 + i * 1.7
      const c: Px = [cx + Math.cos(a) * (9.5 + ((k + i * 3) % 4)), cy + Math.sin(a) * (9.5 + ((k * 3 + i) % 4))]
      const o = new THREE.Group()
      if (i % 2) o.add(caja(12, 2.8, 2.6, MAT[colores[(k + i) % 6]], 0, 0, 0))
      else o.add(caja(5.4, 1.1, 2, MAT[colores[(k * 2 + i) % 6]], 0, 0.5, 0), caja(2.4, 1, 1.8, MAT.vidrio, -0.2, 1.6, 0))
      poner(o, c, (a * 57) % 180, 0.3)
    }
  })

  const equipos = Object.entries(p.equipos).map(([codigo, [c, alto]]) => {
    const { x, z } = lugar(c)
    return { codigo, x, y: suelo(x, z) + alto, z }
  })
  return { grupo, equipos, luces }
}
