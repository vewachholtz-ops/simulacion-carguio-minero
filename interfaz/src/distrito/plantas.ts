// Las plantas, levantadas sobre su huella: cada edificio, estanque y piscina está donde la foto satelital lo muestra, con
// su tamaño y el color de su techo. Lo que la foto no dice (las alturas, qué hay adentro, cuál molino es cuál) es
// ilustrativo. Las posiciones van en píxeles de la foto: 10 m cada uno, desde la esquina noroeste del encuadre.
import * as THREE from 'three'
import { acopio, caja, celdas, cilindro, cordon, correaAerea, type DefNave, embalse, espesador, MAT, molino, nave, naveAbierta, type NombreMaterial, parron } from './piezas'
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
  /** Pabellones en filas: cuántas columnas y filas, y los colores de sus techos (crema y rojo si no se dice). */
  pabellones?: EnPlanta<{ columnas: number; filas: number; largo: number; ancho?: number; paso?: number; techos?: NombreMaterial[] }>[]
  /** Módulos de pabellones en círculo. */
  rosetas?: [centro: Px, techo: NombreMaterial][]
  /** Embalses y piscinas: su borde, el color del agua y cuánto sobresale el pretil, en metros. */
  embalses?: [borde: Px[], agua: NombreMaterial, alto: number][]
  /** Lomas largas de material acopiado: de dónde a dónde, ancho y alto en metros. */
  cordones?: [desde: Px, hasta: Px, ancho: number, alto: number, material: NombreMaterial][]
  domos?: [centro: Px, r: number][]
  /** Patios de contratistas: galpones chicos y contenedores en hileras, tantos por hectárea como se vean. */
  patios?: { borde: Px[]; giro: number; cada: number }[]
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
    acopios: [[[1204.6, 1697], 30], [[1256.5, 1667], 48], [[1274, 1675], 40]],
    planos: [
      [[1183, 1638.5], 58, { w: 235, d: 215, material: 'patio' }],
    ],
    embalses: [
      [[[1245, 1667], [1251, 1671], [1246.5, 1678.6], [1240.2, 1675]], 'solucion', 4],
      [[[1238.8, 1678.2], [1245, 1682], [1240.3, 1690.4], [1233.8, 1686]], 'solucion', 4],
      [[[1263.8, 1674.8], [1268.4, 1678], [1261.8, 1690.2], [1257.2, 1687.4]], 'aguaTurquesa', 4],
      [[[1255.8, 1690.2], [1260, 1692.2], [1253.4, 1705.2], [1248.8, 1702]], 'aguaTurquesa', 4],
    ],
    subestaciones: [[[1217, 1657.5], -32, { w: 130, d: 100 }]],
    correas: [
      [[1268, 1656], 10, [1256.5, 1667], 38],
      [[1256, 1670], 6, [1224.5, 1683.5], 36],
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
    ],
    embalses: [
      [[[776, 692.6], [798, 694], [798, 696.2], [776, 694.8]], 'solucion', 2.5],
      [[[800.3, 707.2], [806.2, 707.2], [806.2, 713], [800.3, 713]], 'solucion', 3.5],
      [[[763.6, 726.2], [776, 726.2], [776, 732], [763.6, 732]], 'solucion', 3.5],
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

/** Lo demás que se ve en la foto y no es de un sector: embalses, patios de contratistas, otros campamentos y el vecino. */
export const ALREDEDORES: Planta = {
  naves: [
    // junto a la chancadora de óxidos
    [[812.4, 971], 0, { w: 138, d: 56, h: 22, techo: 'techoAzul', muro: 'muroAzul' }],
    // patios al norte de Los Colorados
    [[1210, 598], 63, { w: 92, d: 22, h: 10, techo: 'techoAzul' }],
    [[1229.8, 720], 82, { w: 128, d: 13, h: 9, techo: 'techoAzul' }],
    [[1217.6, 720.5], 85, { w: 90, d: 11, h: 7, techo: 'techoCeleste' }],
    [[1233.4, 728], 80, { w: 64, d: 18, h: 9, techo: 'techoCeleste' }],
    [[1259, 731.5], 0, { w: 46, d: 16, h: 8, techo: 'techoAmarillo' }],
    [[1225, 733.5], 5, { w: 70, d: 14, h: 7, techo: 'techoBlanco' }],
    [[1286.6, 617.5], 90, { w: 34, d: 18, h: 8, techo: 'techoCrema' }],
    [[1293.4, 618], 90, { w: 38, d: 20, h: 8, techo: 'techoBlanco' }],
    [[1286.8, 624.5], 0, { w: 40, d: 36, h: 9, techo: 'techoCrema', aguas: 2 }],
    [[1293.2, 624.2], 0, { w: 44, d: 28, h: 9, techo: 'techoCrema' }],
    [[1299.2, 624.2], 0, { w: 26, d: 26, h: 8, techo: 'techoCrema' }],
    [[1305.6, 623.6], 0, { w: 46, d: 24, h: 8, techo: 'techoCrema' }],
    [[1248.4, 645.6], 60, { w: 36, d: 26, h: 10, techo: 'techoBlanco' }],
    [[1252, 646.6], 60, { w: 40, d: 16, h: 9, techo: 'techoBlanco' }],
    [[1271.6, 701.6], 30, { w: 30, d: 26, h: 9, techo: 'techoCrema' }],
    [[1222, 650.8], 0, { w: 62, d: 12, h: 5, techo: 'techoBlanco' }],
    [[1231, 650.6], 0, { w: 40, d: 12, h: 5, techo: 'techoBlanco' }],
    // planta del este
    [[1649, 847.6], 48, { w: 122, d: 16, h: 9, techo: 'techoGris', muro: 'muroOscuro' }],
    [[1657, 838.4], 48, { w: 40, d: 24, h: 9, techo: 'techoAzul' }],
    [[1666.4, 837], 48, { w: 26, d: 20, h: 8, techo: 'techoCrema' }],
    [[1677, 837], 48, { w: 34, d: 26, h: 9, techo: 'techoCeleste' }],
    [[1671.4, 895.6], 40, { w: 32, d: 22, h: 8, techo: 'techoCeleste' }],
    // campamento junto al camino, camino a Laguna Seca
    [[928, 1600.4], 8, { w: 142, d: 48, h: 11, techo: 'techoAmarillo', aguas: 2 }],
    [[938.6, 1607], 8, { w: 46, d: 38, h: 9, techo: 'techoCrema' }],
    [[894, 1592], 60, { w: 26, d: 18, h: 6, techo: 'techoCrema' }],
    [[896.6, 1588.4], 60, { w: 26, d: 18, h: 6, techo: 'techoCrema' }],
    [[887, 1551], 80, { w: 70, d: 26, h: 8, techo: 'techoCrema' }],
    // alrededor de Laguna Seca
    [[1114.4, 1696], 30, { w: 34, d: 28, h: 12, techo: 'techoAzul', muro: 'muroOscuro' }],
    [[1116, 1686], 0, { w: 34, d: 28, h: 9, techo: 'techoCrema' }],
    [[1133.6, 1713.6], 10, { w: 58, d: 34, h: 10, techo: 'techoBlanco' }],
    [[1135.8, 1730], 82, { w: 88, d: 40, h: 11, techo: 'techoBlanco' }],
    [[1166, 1722], 58, { w: 40, d: 24, h: 9, techo: 'techoBlanco' }],
    [[1174, 1729], 58, { w: 46, d: 26, h: 9, techo: 'techoBlanco' }],
    [[1077, 1763], 60, { w: 58, d: 54, h: 9, techo: 'techoBlanco', aguas: 2 }],
    [[1114.6, 1532], 75, { w: 40, d: 22, h: 8, techo: 'techoBlanco' }],
    [[963, 1840.5], 80, { w: 62, d: 74, h: 12, techo: 'techoBlanco', aguas: 3 }],
    [[960, 1852], 82, { w: 130, d: 48, h: 12, techo: 'techoBlanco', aguas: 2 }],
    [[947.6, 1846.6], 68, { w: 200, d: 38, h: 11, techo: 'techoBlanco' }],
    ...([[964, 1803], [971.4, 1806], [961.4, 1810], [968.6, 1813.6], [957.4, 1817], [966, 1820.4], [954.6, 1824.6], [962.6, 1828]] as Px[]).map(
      (c): EnPlanta<DefNave> => [c, 72, { w: 42, d: 42, h: 7, techo: 'techoBlanco' }],
    ),
    [[1462, 1420], 15, { w: 62, d: 22, h: 9, techo: 'techoAzul' }],
    // al noreste
    [[1535.4, 497.6], 0, { w: 196, d: 28, h: 9, techo: 'techoArena', muro: 'muroOscuro' }],
    [[1554.6, 497.6], 0, { w: 106, d: 28, h: 9, techo: 'techoArena', muro: 'muroOscuro' }],
    [[423.4, 584.4], 90, { w: 28, d: 24, h: 9, techo: 'techoAmarillo' }],
    [[516.6, 481], 60, { w: 36, d: 20, h: 9, techo: 'techoBlanco' }],
    [[427, 449.5], 90, { w: 54, d: 18, h: 7, techo: 'techoBlanco' }],
    // norte de SX-EW
    [[767, 674.4], 0, { w: 100, d: 22, h: 6, techo: 'techoArena' }],
    [[788, 676], 0, { w: 170, d: 34, h: 6, techo: 'techoGris' }],
    [[833, 655], 80, { w: 60, d: 22, h: 8, techo: 'techoBlanco' }],
    // el campamento de arriba
    [[778.6, 320], -45, { w: 40, d: 22, h: 8, techo: 'techoBlanco' }],
    // la planta de Zaldívar
    [[1094.6, 127.4], 25, { w: 84, d: 34, h: 18, techo: 'techoBlanco' }],
    [[1097, 135], 25, { w: 62, d: 26, h: 14, techo: 'techoBlanco' }],
    [[1108, 109.6], 28, { w: 108, d: 52, h: 14, techo: 'techoGris', aguas: 2 }],
    [[1118, 134.6], 28, { w: 76, d: 34, h: 13, techo: 'techoGris', muro: 'muroOscuro' }],
    [[1126.6, 103.4], -25, { w: 44, d: 24, h: 9, techo: 'techoBlanco' }],
    [[1070, 123.4], 0, { w: 42, d: 22, h: 8, techo: 'techoCeleste' }],
    [[1181.4, 98.4], 75, { w: 62, d: 20, h: 9, techo: 'techoBlanco' }],
    ...[99, 104, 108.5, 113, 117.5].map((y): EnPlanta<DefNave> => [[1072, y], 0, { w: 74, d: 24, h: 5, techo: 'techoArena' }]),
    // San Lorenzo: la columna del medio y las canchas techadas
    [[518, 846], 90, { w: 330, d: 24, h: 9, techo: 'techoCeleste' }],
    [[509.8, 824.4], 0, { w: 46, d: 18, h: 8, techo: 'techoCeleste' }],
    [[518.6, 824.4], 0, { w: 78, d: 18, h: 8, techo: 'techoBlanco' }],
    [[535.6, 831.2], 0, { w: 20, d: 20, h: 9, techo: 'techoBlanco' }],
    [[535.4, 835.4], 90, { w: 44, d: 20, h: 9, techo: 'techoRojo' }],
    [[536.8, 841.6], 0, { w: 46, d: 26, h: 12, techo: 'techoAmarillo' }],
    [[536.8, 845.2], 0, { w: 46, d: 24, h: 12, techo: 'techoRojo' }],
    [[536.8, 848.8], 0, { w: 46, d: 24, h: 12, techo: 'techoAzul' }],
    [[536.8, 852.2], 0, { w: 46, d: 24, h: 12, techo: 'techoVerde' }],
    [[541.4, 862], 90, { w: 76, d: 22, h: 10, techo: 'techoBlanco' }],
    [[518.6, 875], 0, { w: 62, d: 36, h: 10, techo: 'techoCeleste', aguas: 2 }],
    [[510.4, 875.4], 0, { w: 30, d: 26, h: 8, techo: 'techoGris' }],
    // la orilla del tranque
    [[485.6, 2089.6], 45, { w: 46, d: 20, h: 7, techo: 'techoGris' }],
    [[479, 2093], 45, { w: 30, d: 18, h: 6, techo: 'techoBlanco' }],
    [[489.6, 2124], 70, { w: 40, d: 24, h: 7, techo: 'techoBlanco' }],
    [[526.4, 2151], 75, { w: 60, d: 34, h: 8, techo: 'techoCrema' }],
  ],
  pabellones: [
    [[937.6, 1575.6], 86, { columnas: 7, filas: 1, largo: 86, ancho: 13, paso: 29 }],
    [[935.6, 1588], 84, { columnas: 7, filas: 1, largo: 76, ancho: 13, paso: 29 }],
    [[927.6, 1614.6], -62, { columnas: 8, filas: 1, largo: 84, ancho: 12, paso: 26 }],
    [[926.4, 1628], -66, { columnas: 9, filas: 1, largo: 98, ancho: 12, paso: 26 }],
    [[884, 1511], 84, { columnas: 3, filas: 1, largo: 74, ancho: 13, paso: 30 }],
    [[884, 1532], 84, { columnas: 4, filas: 2, largo: 62, ancho: 12, paso: 24 }],
    [[1634, 486], 0, { columnas: 5, filas: 5, largo: 38, ancho: 14, paso: 32, techos: ['techoCrema', 'techoBlanco'] }],
    [[795.6, 325], 45, { columnas: 6, filas: 1, largo: 74, ancho: 13, paso: 25, techos: ['techoBlanco'] }],
    [[788.6, 333.6], 55, { columnas: 1, filas: 1, largo: 60, ancho: 12, techos: ['techoCeleste'] }],
    [[788, 335.4], 45, { columnas: 5, filas: 1, largo: 64, ancho: 12, paso: 24, techos: ['techoCeleste'] }],
    [[753.6, 336.4], -65, { columnas: 3, filas: 1, largo: 102, ancho: 12, paso: 20, techos: ['techoBlanco'] }],
    [[777.6, 335], 28, { columnas: 5, filas: 1, largo: 42, ancho: 12, paso: 19, techos: ['techoBlanco', 'techoCeleste'] }],
    [[776.2, 347.6], 28, { columnas: 6, filas: 1, largo: 58, ancho: 12, paso: 19, techos: ['techoBlanco'] }],
    [[764.6, 346.6], -28, { columnas: 3, filas: 1, largo: 74, ancho: 12, paso: 24, techos: ['techoBlanco'] }],
    [[765, 353], -8, { columnas: 1, filas: 2, largo: 80, ancho: 12, techos: ['techoCeleste'] }],
    [[768.6, 337], -20, { columnas: 3, filas: 1, largo: 66, ancho: 12, paso: 18, techos: ['techoCeleste', 'techoBlanco'] }],
    [[508.6, 860.4], 90, { columnas: 2, filas: 2, largo: 32, ancho: 12, paso: 28, techos: ['techoAzul'] }],
    [[532.6, 860.4], 90, { columnas: 2, filas: 2, largo: 32, ancho: 12, paso: 28, techos: ['techoAzul'] }],
    // hileras de contenedores al noreste
    [[1459, 512], 20, { columnas: 1, filas: 14, largo: 7, ancho: 34, techos: ['techoGris'] }],
    [[1460, 521.4], 15, { columnas: 1, filas: 14, largo: 7, ancho: 30, techos: ['techoGris'] }],
  ],
  rosetas: [
    ...([831, 840.4, 850] as const).map((y): [Px, NombreMaterial] => [[500.4, y], 'techoVerde']),
    ...([831, 840.4, 850] as const).map((y): [Px, NombreMaterial] => [[510.4, y], 'techoAzul']),
    ...([831, 840.4, 850, 860.4] as const).map((y): [Px, NombreMaterial] => [[525, y], 'techoVerde']),
  ],
  estanques: [
    // los estanques de la planta del este, en dos grupos
    ...[0, 1, 2, 3].flatMap((i) =>
      [0, 1].map((j): [Px, number, number, NombreMaterial] => [[1658.4 + i * 3 + j * 3.4, 847.4 + i * 3 - j * 3], 13, 10, 'tanque']),
    ),
    ...[0, 1, 2, 3].flatMap((i) =>
      [0, 1].map((j): [Px, number, number, NombreMaterial] => [[1652 + i * 2.9 + j * 3.2, 855 + i * 2.7 - j * 2.8], 12, 10, 'tanque']),
    ),
    [[1735.6, 924.4], 12, 9, 'tanque'],
    [[1127, 109], 24, 9, 'tanqueOscuro'],
    [[1102, 132], 11, 9, 'tanque'],
    [[1107.6, 136.4], 10, 9, 'tanqueOscuro'],
    [[1087, 65.4], 10, 8, 'tanqueOscuro'],
    [[420, 583], 14, 9, 'tanqueOscuro'],
    [[772.6, 302.8], 11, 8, 'tanqueOscuro'],
  ],
  domos: [[[1105, 146], 46]],
  embalses: [
    // el embalse grande, al sur del rajo
    [[[1090.2, 1193.2], [1111, 1225.6], [1109, 1231], [1098, 1237.4], [1083, 1248.4], [1079, 1248.2], [1060.4, 1221], [1059.4, 1212]], 'aguaVerde', 7],
    // el grupo del este
    [[[1611.4, 883.4], [1629.8, 883.4], [1629.8, 904.6], [1611.4, 904.6]], 'aguaVerde', 6],
    [[[1639.6, 896], [1655.8, 896], [1656, 929], [1639.4, 929]], 'solucion', 6],
    [[[1672, 877.6], [1677, 881.6], [1671.6, 888], [1666.6, 884]], 'solucion', 4],
    [[[1680, 884.4], [1685.4, 888.2], [1680.2, 894.6], [1675, 890.6]], 'solucion', 4],
    [[[1684, 862.6], [1688, 866], [1684.6, 870.2], [1681, 867]], 'solucion', 3],
    [[[1680.4, 867.6], [1684, 870.8], [1680, 876.6], [1675.6, 873]], 'geomembrana', 3],
    [[[1693.6, 867.8], [1698.4, 871], [1690.6, 883], [1685.4, 879.4]], 'aguaOliva', 3.5],
    [[[1722.6, 863.6], [1727, 867.4], [1724.6, 869.4], [1720.4, 865.6]], 'solucion', 3],
    [[[1591.6, 852.4], [1594.8, 852.4], [1594.8, 855.6], [1591.6, 855.6]], 'aguaVerde', 2.5],
    [[[1594, 856.2], [1596.4, 856.2], [1596.4, 858.6], [1594, 858.6]], 'aguaVerde', 2.5],
    // las de lixiviación
    [[[849.8, 918.4], [856.4, 924.6], [850, 931.4], [843.8, 925]], 'solucion', 4],
    [[[842, 927.8], [847.8, 933.4], [842.8, 938.4], [836.8, 933]], 'solucion', 4],
    [[[834, 919.4], [840.6, 925.6], [835.4, 931], [828.8, 925]], 'geomembrana', 3],
    [[[821.4, 913.8], [829, 918.8], [824.8, 922.6], [820.4, 916.6]], 'solucion', 3],
    // las de Zaldívar
    [[[159, 503.4], [168.6, 503.4], [168.6, 513], [159, 513]], 'solucion', 4],
    [[[170.6, 503.4], [181, 503.8], [181, 513.6], [170.6, 513.2]], 'solucion', 4],
    [[[136.4, 518], [146, 518], [146, 527], [136.4, 527]], 'solucion', 4],
    [[[148.6, 518.4], [158, 518.4], [158, 527.4], [148.6, 527.4]], 'solucion', 4],
    [[[159.4, 488], [167.6, 488], [167.6, 500.4], [159.4, 500.4]], 'aguaOliva', 3.5],
    [[[169.8, 488.4], [178, 488.4], [178, 500.6], [169.8, 500.6]], 'aguaOliva', 3.5],
    [[[292.4, 297.2], [302, 299.6], [297.8, 309.6], [288.6, 306.8]], 'aguaClara', 4],
    [[[285, 308.6], [294, 311.4], [290, 320.4], [281.6, 317.6]], 'aguaVerde', 4],
    [[[519.6, 533.4], [525.4, 539], [519.4, 544.8], [514, 539.2]], 'solucion', 4],
    [[[1287.4, 16], [1294, 14.4], [1297.8, 26], [1290.6, 27.6]], 'solucion', 4],
    [[[1155.8, 133], [1160.4, 138], [1144.8, 151.6], [1140.2, 146.4]], 'solucion', 5],
    [[[1096, 5.6], [1100, 5], [1101, 14.2], [1097.2, 14.6]], 'solucion', 3],
    [[[1088, 49.8], [1091, 49.8], [1091, 54.2], [1088, 54.2]], 'solucion', 2.5],
    [[[1066, 178.4], [1070, 178.4], [1070, 181.2], [1066, 181.2]], 'solucion', 2.5],
    [[[1105, 127], [1117.4, 122.2], [1119.4, 126.6], [1107, 132]], 'aguaTurquesa', 3],
    [[[777.4, 303.4], [781.8, 303.4], [781.8, 308.4], [777.4, 308.4]], 'solucion', 3],
    [[[755, 317], [759.8, 317], [759.8, 323.4], [755, 323.4]], 'aguaVerde', 3],
    [[[771.6, 311.8], [774.8, 311.8], [774.8, 314.6], [771.6, 314.6]], 'solucion', 2.5],
    [[[1447, 176.4], [1450.6, 174.6], [1453.4, 179.2], [1449.6, 181.4]], 'aguaOliva', 2.5],
    [[[1471, 314.6], [1474, 314.6], [1474, 317.6], [1471, 317.6]], 'aguaVerde', 2.5],
    [[[1469.4, 320.4], [1472, 320.4], [1472, 323.2], [1469.4, 323.2]], 'aguaVerde', 2.5],
    [[[1622.4, 1007], [1626, 1005.4], [1628, 1009.6], [1624.4, 1011.4]], 'aguaVerde', 2.5],
    // las del tranque: revestidas con lámina negra
    [[[379, 2160], [400.4, 2164.4], [403.4, 2177.4], [408.6, 2181], [408.6, 2191.4], [371, 2186]], 'geomembrana', 5],
    [[[446.6, 2166.4], [473.6, 2162.4], [476.4, 2199.6], [452, 2197.6], [445.4, 2186]], 'geomembrana', 5],
    [[[479.4, 2162], [486.6, 2161.4], [486.6, 2196.6], [479.4, 2198.4]], 'geomembrana', 5],
    [[[490.4, 2160.8], [598, 2151.4], [598.4, 2188.6], [490.4, 2197.6]], 'geomembrana', 5],
    [[[137.4, 2212.8], [141, 2216.4], [136.6, 2220.4], [133.2, 2217]], 'aguaVerde', 3],
  ],
  cordones: [
    // hileras de material al sur de los botaderos
    ...[876, 879, 881.4, 885.6, 887.4, 890].map((x, i): [Px, Px, number, number, NombreMaterial] => [[x + 2, 1274.4], [x, 1274.4 + [16, 14, 5, 15, 13, 8][i]], 9, 3.4, 'goma']),
    ...[878, 882, 884.4, 888.8, 891.4, 894, 896.6, 899.8, 902.8, 905.4, 908.4, 915, 918.4, 922.6].map((x): [Px, Px, number, number, NombreMaterial] => [
      [x, 1291.6],
      [x + 2, 1302],
      9,
      3.4,
      'goma',
    ]),
    ...[974, 976.6, 979.4, 982.4, 985, 991.6, 995.6, 998, 1000.6, 1003].map((x, i): [Px, Px, number, number, NombreMaterial] => [
      [x, 1318.6 - i * 0.6],
      [x + 1.6, 1328 - i * 0.6],
      9,
      3.4,
      'goma',
    ]),
    // la correa y los pretiles del noreste
    [[1556, 524], [1615, 505], 12, 5, 'oxido'],
    // el parapeto poniente del tranque
    [[112, 2321], [110.6, 2505], 26, 7, 'tierra'],
  ],
  patios: [
    { borde: [[1262, 588], [1298, 578], [1312, 600], [1312, 662], [1288, 690], [1252, 690], [1250, 640], [1282, 636], [1282, 612], [1262, 612]], giro: 62, cada: 5.2 },
    { borde: [[1214, 712], [1262, 714], [1262, 736], [1212, 736]], giro: 84, cada: 5.6 },
    { borde: [[1252, 692], [1284, 692], [1278, 710], [1262, 712], [1250, 704]], giro: 30, cada: 5.4 },
    { borde: [[1106, 1528], [1140, 1538], [1180, 1560], [1178, 1598], [1136, 1586], [1098, 1572]], giro: 62, cada: 5.6 },
    { borde: [[1018, 1510], [1058, 1512], [1048, 1540], [1014, 1526]], giro: 66, cada: 6 },
    { borde: [[1112, 1722], [1150, 1722], [1148, 1744], [1110, 1742]], giro: 72, cada: 6 },
    { borde: [[898, 1548], [956, 1552], [952, 1566], [900, 1568]], giro: 8, cada: 6.4 },
    { borde: [[1690, 818], [1726, 822], [1734, 840], [1712, 846]], giro: 40, cada: 6.4 },
    { borde: [[786, 642], [862, 646], [846, 664], [786, 662]], giro: 4, cada: 6 },
    { borde: [[1064, 1700], [1086, 1704], [1082, 1716], [1056, 1722]], giro: 30, cada: 5.6 },
    { borde: [[1084, 92], [1112, 80], [1116, 112], [1090, 118]], giro: 25, cada: 6 },
    { borde: [[1140, 122], [1156, 118], [1160, 130], [1142, 138]], giro: 35, cada: 5.6 },
  ],
  correas: [],
  parrones: [
    [[1665, 864], [1673.4, 855]],
    [[1172, 1600], [1186, 1612]],
  ],
  equipos: {},
}

function adentro(poligono: Px[], [x, y]: Px) {
  let si = false
  for (let a = 0, b = poligono.length - 1; a < poligono.length; b = a++) {
    const [ax, ay] = poligono[a]
    const [bx, by] = poligono[b]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) si = !si
  }
  return si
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
        const v = (i - (d.columnas - 1) / 2) * (d.paso ?? 22)
        const px = x + u * Math.cos(g) + v * Math.sin(g)
        const pz = z - u * Math.sin(g) + v * Math.cos(g)
        const techos = d.techos ?? (['techoCrema', 'techoRojo'] as const)
        const o = nave({ w: d.largo, d: d.ancho ?? 13, h: 6.5, techo: techos[(i + j) % techos.length], muro: 'techoBlanco' })
        o.position.set(px, suelo(px, pz), pz)
        o.rotation.y = g
        grupo.add(o)
        if (i % 2 === 0) luz(o, 0, 8, 9)
      }
  }
  for (const [c, techo] of p.rosetas ?? [])
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3
      const { x, z } = lugar([c[0] + Math.cos(a) * 3.3, c[1] + Math.sin(a) * 3.3])
      const o = nave({ w: 13, d: 11, h: 6, techo: i % 3 ? techo : 'techoBlanco', muro: 'techoBlanco' })
      o.position.set(x, suelo(x, z), z)
      o.rotation.y = -a
      grupo.add(o)
      if (i % 5 === 0) luz(o, 0, 8, 0)
    }
  for (const [borde, agua, alto] of p.embalses ?? []) {
    const pts = borde.map((c) => {
      const { x, z } = lugar(c)
      return new THREE.Vector2(x, z)
    })
    grupo.add(embalse(pts, suelo, agua, alto))
  }
  for (const [desde, hasta, ancho, alto, material] of p.cordones ?? []) {
    // por tramos, para que siga el suelo
    const a = lugar(desde)
    const b = lugar(hasta)
    const largo = Math.hypot(b.x - a.x, b.z - a.z)
    const n = Math.max(1, Math.round(largo / 90))
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n
      const o = cordon(largo / n + 1, ancho, alto, material)
      const x = a.x + (b.x - a.x) * t
      const z = a.z + (b.z - a.z) * t
      o.position.set(x, suelo(x, z), z)
      o.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x)
      grupo.add(o)
    }
  }
  for (const [c, radio] of p.domos ?? []) {
    const o = new THREE.Group()
    const domo = new THREE.Mesh(new THREE.SphereGeometry(radio, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2), MAT.blanco)
    domo.scale.y = 0.72
    o.add(domo, cilindro(radio + 1, 9, MAT.hormigon, 0, -8, 0, 40))
    poner(o, c)
  }
  for (const { borde, giro, cada } of p.patios ?? []) {
    const g = (giro * Math.PI) / 180
    const [ux, uz] = [Math.cos(g), -Math.sin(g)]
    const [cx, cy] = [borde.reduce((s, q) => s + q[0], 0) / borde.length, borde.reduce((s, q) => s + q[1], 0) / borde.length]
    for (let i = -14; i <= 14; i++)
      for (let j = -14; j <= 14; j++) {
        // hileras a lo largo del patio, con huecos y tamaños distintos, siempre los mismos
        const azar = Math.abs(Math.sin(i * 127.1 + j * 311.7 + cx) * 43758.5453) % 1
        if (azar < 0.3) continue
        const c: Px = [cx + (i * ux - j * uz) * cada, cy + (i * uz + j * ux) * cada]
        if (!adentro(borde, c)) continue
        const o =
          azar < 0.62
            ? nave({ w: 14 + azar * 22, d: 11 + azar * 8, h: 5 + azar * 3, techo: (['techoArena', 'techoGris', 'techoCrema', 'techoBlanco'] as const)[Math.floor(azar * 97) % 4] })
            : new THREE.Group().add(
                ...[0, 1, 2].map((k) => caja(12, azar > 0.8 && k ? 5.6 : 2.8, 2.6, MAT[(['oxido', 'techoGris', 'azul', 'techoArena', 'blanco'] as const)[Math.floor(azar * 53 + k) % 5]], 0, 0, (k - 1) * 5)),
              )
        poner(o, c, giro)
      }
  }
  // contenedores y camionetas repartidos entre los edificios de las concentradoras: dan la escala
  const centros = p.molienda ? [...(p.naves ?? []), ...p.molienda].map((n) => n[0]) : []
  const colores: NombreMaterial[] = ['techoRojo', 'azul', 'blanco', 'techoGris', 'naranja', 'blanco']
  centros.forEach(([cx, cy], k) => {
    for (let i = 0; i < 4; i++) {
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
