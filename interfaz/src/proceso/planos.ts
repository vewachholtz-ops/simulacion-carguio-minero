// Los planos detallados de cada área: qué equipos hay, dónde va cada uno en el dibujo y qué corre entre ellos. Son planos
// conceptuales, para entender el proceso; los códigos son los mismos del 3D y de la mantención.
import type { Area, Corriente } from './datos'

export type Pieza =
  | 'pala' | 'camion' | 'perforadora' | 'cargador' | 'bulldozer' | 'motoniveladora' | 'torre' | 'chancador' | 'correa' | 'acopio'
  | 'sag' | 'harnero' | 'cajon' | 'bomba' | 'bateria' | 'bolas' | 'banco' | 'columnas' | 'espesador' | 'ducto'
  | 'arenas' | 'tranque' | 'barcaza' | 'piscina' | 'pila' | 'apilador' | 'riego' | 'sx' | 'ew' | 'catodos' | 'rectificador'
  | 'filtro' | 'bodega' | 'cargadorBarcos' | 'barco' | 'osmosis' | 'estanque' | 'mar' | 'impulsion' | 'puerta'

/** Medio ancho y medio alto de cada pieza dibujada: de ahí salen y ahí llegan los flujos. */
export const MEDIDA: Record<Pieza, [mx: number, my: number]> = {
  pala: [27, 19], camion: [30, 17], perforadora: [18, 22], cargador: [24, 14], bulldozer: [24, 13], motoniveladora: [28, 12], torre: [15, 26],
  chancador: [34, 34], correa: [58, 13], acopio: [48, 28], sag: [50, 34], harnero: [30, 18], cajon: [18, 20], bomba: [18, 16], bateria: [42, 32], bolas: [46, 20],
  banco: [82, 28], columnas: [42, 38], espesador: [56, 26], ducto: [60, 22], arenas: [34, 28], tranque: [130, 62], barcaza: [26, 13], piscina: [66, 18],
  pila: [104, 34], apilador: [60, 26], riego: [26, 14], sx: [62, 26], ew: [70, 30], catodos: [24, 24], rectificador: [38, 22], filtro: [36, 28], bodega: [72, 32],
  cargadorBarcos: [44, 40], barco: [82, 30], osmosis: [58, 28], estanque: [34, 26], mar: [54, 18], impulsion: [58, 20], puerta: [0, 0],
}

/** Las que por arriba terminan más abajo que su medio alto: el agua del tranque. */
const BORDE_ALTO: Partial<Record<Pieza, number>> = { tranque: 10 }

export interface NodoPlano {
  id: string
  pieza: Pieza
  x: number
  y: number
  /** El equipo que representa; si no tiene, es una parte del camino. */
  codigo?: string
  texto?: string
  escala?: number
  /** Su nombre va arriba, porque por abajo sale una cañería. */
  arriba?: boolean
  /** La variable que se lee junto a él: la etapa y cuál. */
  lee?: [etapa: string, cual: number]
}

export type Punto = [x: number, y: number]
export type Lado = 'i' | 'd' | 'a' | 'b'
export interface FlujoPlano {
  de: string
  a: string
  c: Corriente
  /** Por qué lado sale y por cuál entra: izquierda, derecha, arriba o abajo. */
  lados?: [Lado, Lado]
  /** Corrimiento de la salida y la llegada a lo largo del lado, para que dos flujos no se monten. */
  corre?: [number, number]
  por?: Punto[]
  /** Si no sale de la pieza, sino de una cañería que ya pasa por ahí, el punto donde se separa. */
  desde?: Punto
  /** Si no llega a la pieza, sino que se suma a una cañería que ya va hacia ella, el punto donde se junta. */
  hasta?: Punto
  texto?: string
  /** Dónde va el texto, si no es al medio del tramo más largo. */
  en?: Punto
}

export interface Plano {
  area: Area
  titulo: string
  cuenta: string
  alto: number
  zonas: { x: number; y: number; w: number; h: number; texto: string }[]
  nodos: NodoPlano[]
  flujos: FlujoPlano[]
}

/** El punto de una pieza donde se conecta una cañería. */
function lado(n: NodoPlano, l: Lado, corre: number): Punto {
  const e = n.escala ?? 1
  const [mx, my] = MEDIDA[n.pieza].map((v) => (v ? v * e + 4 : 0))
  if (l === 'i') return [n.x - mx, n.y + corre]
  if (l === 'd') return [n.x + mx, n.y + corre]
  return [n.x + corre, n.y + (l === 'a' ? -(BORDE_ALTO[n.pieza] ?? my) : my)]
}

/** Por dónde pasa un flujo, de punta a punta. */
export function camino(f: FlujoPlano, de: NodoPlano, a: NodoPlano): Punto[] {
  const [s, e] = f.lados ?? ['d', 'i']
  const ini = f.desde ?? lado(de, s, f.corre?.[0] ?? 0)
  const fin = f.hasta ?? lado(a, e, f.corre?.[1] ?? 0)
  if (f.por) return [ini, ...f.por, fin]
  if (Math.abs(ini[0] - fin[0]) < 1 || Math.abs(ini[1] - fin[1]) < 1) return [ini, fin]
  const mx = (ini[0] + fin[0]) / 2
  return [ini, [mx, ini[1]], [mx, fin[1]], fin]
}

const eq = (pieza: Pieza, codigo: string, x: number, y: number, resto: Partial<NodoPlano> = {}): NodoPlano => ({ id: codigo, codigo, pieza, x, y, ...resto })
const cosa = (pieza: Pieza, id: string, x: number, y: number, texto?: string, resto: Partial<NodoPlano> = {}): NodoPlano => ({ id, pieza, x, y, texto, ...resto })

/** Una línea de molienda: el SAG, el harnero, el cajón con su bomba, los ciclones y sus dos molinos de bolas. */
function linea(y: number, n: { nombre: string; sag: string; ci: string; mb: [string, string]; leeSag?: [string, number]; leeCi?: [string, number]; leeFino?: [string, number] }): { nodos: NodoPlano[]; flujos: FlujoPlano[] } {
  const k = n.sag
  return {
    nodos: [
      cosa('acopio', `ac-${k}`, 78, y, 'Acopio'),
      eq('sag', n.sag, 262, y, { lee: n.leeSag }),
      cosa('harnero', `ha-${k}`, 392, y, 'Harnero'),
      cosa('cajon', `ca-${k}`, 496, y + 6, 'Cajón', { arriba: true }),
      cosa('bomba', `bo-${k}`, 586, y + 10, 'Bomba'),
      eq('bateria', n.ci, 716, y - 40, { lee: n.leeCi }),
      eq('bolas', n.mb[0], 900, y - 14),
      eq('bolas', n.mb[1], 900, y + 52),
      cosa('puerta', `sa-${k}`, 1090, y - 72, 'A flotación', { lee: n.leeFino }),
    ],
    flujos: [
      { de: `ac-${k}`, a: n.sag, c: 'mineral' },
      { de: n.sag, a: `ha-${k}`, c: 'pulpa' },
      { de: `ha-${k}`, a: n.sag, c: 'mineral', lados: ['a', 'a'], por: [[392, y - 62], [262, y - 62]], texto: 'pebbles', en: [327, y - 68] },
      { de: `ha-${k}`, a: `ca-${k}`, c: 'pulpa' },
      { de: `ca-${k}`, a: `bo-${k}`, c: 'pulpa' },
      { de: `bo-${k}`, a: n.ci, c: 'pulpa', lados: ['d', 'i'], por: [[634, y + 10], [634, y - 40]] },
      { de: n.ci, a: `sa-${k}`, c: 'pulpa', lados: ['a', 'i'], por: [[716, y - 86], [1000, y - 86], [1000, y - 72]], texto: 'fino', en: [880, y - 92] },
      // lo grueso cae a la canaleta de los ciclones, que reparte a los dos molinos
      { de: n.ci, a: n.mb[1], c: 'pulpa', corre: [26, 0], por: [[804, y - 14], [804, y + 52]], texto: 'grueso', en: [806, y - 21] },
      { de: n.ci, a: n.mb[0], c: 'pulpa', desde: [790, y - 14] },
      { de: n.mb[1], a: `ca-${k}`, c: 'pulpa', lados: ['d', 'b'], por: [[1000, y + 52], [1000, y + 98], [496, y + 98]] },
      { de: n.mb[0], a: `ca-${k}`, c: 'pulpa', por: [[1000, y - 14]], hasta: [1000, y + 64] },
    ],
  }
}

const L1 = linea(118, { nombre: 'Los Colorados', sag: 'MS-01', ci: 'CI-01', mb: ['MB-11', 'MB-12'] })
const L2 = linea(338, { nombre: 'Laguna Seca', sag: 'MS-02', ci: 'CI-02', mb: ['MB-21', 'MB-22'], leeSag: ['sag', 0] })
const L3 = linea(558, { nombre: 'OGP1', sag: 'MS-03', ci: 'CI-03', mb: ['MB-23', 'MB-24'], leeSag: ['sag', 1], leeCi: ['ciclones', 0], leeFino: ['ciclones', 1] })

export const PLANOS: Plano[] = [
  {
    area: 'mina',
    titulo: 'Mina y chancado',
    cuenta: 'Las palas cargan, los camiones llevan y los chancadores rompen. Desde ahí el mineral sigue solo, por correa, a cada planta.',
    alto: 668,
    zonas: [
      { x: 14, y: 14, w: 346, h: 300, texto: 'Rajo Escondida' },
      { x: 14, y: 332, w: 346, h: 206, texto: 'Rajo Escondida Norte' },
      { x: 404, y: 556, w: 822, h: 98, texto: 'Botaderos' },
    ],
    nodos: [
      ...[1, 2, 3, 4].map((n, i) => eq('pala', `PA-0${n}`, 60 + i * 84, 74)),
      ...[5, 6, 7].map((n, i) => eq('pala', `PA-0${n}`, 60 + i * 84, 156)),
      eq('cargador', 'CF-01', 312, 160),
      ...[1, 2, 3, 4, 5].map((n, i) => eq('perforadora', `PE-0${n}`, 50 + i * 68, 242)),
      ...[1, 2, 3, 4].map((n, i) => eq('pala', `PA-1${n}`, 60 + i * 84, 392)),
      ...[1, 2, 3].map((n, i) => eq('perforadora', `PE-1${n}`, 60 + i * 84, 472)),
      eq('camion', 'CA', 450, 110, { lee: ['rajos', 0] }),
      eq('camion', 'CA-A', 450, 410),
      eq('chancador', 'CH-01', 590, 110),
      eq('chancador', 'CH-02', 590, 296),
      eq('chancador', 'CH-03', 590, 446),
      cosa('torre', 'torre', 694, 110),
      eq('correa', 'CV-01', 836, 52),
      eq('correa', 'CV-02', 836, 134),
      eq('correa', 'CV-05', 836, 216),
      eq('correa', 'CV-04', 836, 296),
      eq('correa', 'CV-03', 836, 446, { lee: ['acopios', 0] }),
      cosa('acopio', 'ac-lc', 1010, 52, 'Acopio Los Colorados', { escala: 0.8 }),
      cosa('acopio', 'ac-ls', 1010, 134, 'Acopio Laguna Seca', { escala: 0.8, lee: ['acopios', 1] }),
      cosa('acopio', 'ac-bl', 1010, 216, 'Acopio de baja ley', { escala: 0.8 }),
      cosa('puerta', 's-mol', 1122, 93, 'A molienda'),
      cosa('puerta', 's-ox', 960, 296, 'A las pilas de óxido'),
      ...[1, 2, 3, 4].map((n, i) => eq('bulldozer', `BU-0${n}`, 560 + i * 112, 606)),
      ...[1, 2].map((n, i) => eq('motoniveladora', `MO-0${n}`, 1016 + i * 118, 606)),
      eq('cargador', 'CF-02', 450, 296),
    ],
    flujos: [
      { de: 'CA', a: 'CH-01', c: 'mineral' },
      { de: 'CF-02', a: 'CH-02', c: 'mineral', texto: 'óxido', en: [514, 288] },
      { de: 'CA-A', a: 'CH-03', c: 'mineral', lados: ['d', 'i'], por: [[522, 410], [522, 446]] },
      { de: 'CH-01', a: 'torre', c: 'mineral' },
      { de: 'torre', a: 'CV-01', c: 'mineral', lados: ['a', 'i'], por: [[694, 52]] },
      { de: 'torre', a: 'CV-02', c: 'mineral', corre: [-6, 0], por: [[746, 104], [746, 134]] },
      { de: 'torre', a: 'CV-05', c: 'mineral', corre: [14, 0], por: [[726, 124], [726, 216]] },
      { de: 'CV-01', a: 'ac-lc', c: 'mineral' },
      { de: 'CV-02', a: 'ac-ls', c: 'mineral' },
      { de: 'CV-05', a: 'ac-bl', c: 'mineral' },
      { de: 'ac-lc', a: 's-mol', c: 'mineral', por: [[1092, 52], [1092, 93]] },
      { de: 'ac-ls', a: 's-mol', c: 'mineral', por: [[1092, 134], [1092, 93]], hasta: [1103, 93] },
      { de: 'CH-02', a: 'CV-04', c: 'mineral' },
      { de: 'CV-04', a: 's-ox', c: 'mineral' },
      { de: 'CH-03', a: 'CV-03', c: 'mineral' },
      { de: 'CV-03', a: 'torre', c: 'mineral', lados: ['a', 'b'], por: [[836, 378], [694, 378]], texto: 'unos 6 km', en: [765, 370] },
      { de: 'CA', a: 'BU-01', c: 'relave', lados: ['i', 'i'], por: [[377, 110], [377, 606]], texto: 'lastre', en: [402, 520] },
      { de: 'CA-A', a: 'BU-01', c: 'relave', lados: ['i', 'i'], por: [[377, 410]], hasta: [377, 424] },
    ],
  },
  {
    area: 'molienda',
    titulo: 'Molienda',
    cuenta: 'Tres líneas iguales. El molino SAG rompe lo grueso; los ciclones separan lo fino, que va a flotación, y devuelven lo grueso a los molinos de bolas.',
    alto: 684,
    zonas: [
      { x: 14, y: 14, w: 1212, h: 212, texto: 'Los Colorados' },
      { x: 14, y: 234, w: 1212, h: 212, texto: 'Laguna Seca' },
      { x: 14, y: 454, w: 1212, h: 216, texto: 'OGP1' },
    ],
    nodos: [...L1.nodos, ...L2.nodos, ...L3.nodos],
    flujos: [...L1.flujos, ...L2.flujos, ...L3.flujos],
  },
  {
    area: 'flotacion',
    titulo: 'Flotación y concentrado',
    cuenta: 'El cobre sube pegado a las burbujas. Ese concentrado se vuelve a moler, se limpia en columnas y se espesa antes de bajar por el ducto. Lo que no flota es relave.',
    alto: 560,
    zonas: [
      { x: 150, y: 14, w: 270, h: 470, texto: 'Flotación primaria' },
      { x: 470, y: 14, w: 330, h: 330, texto: 'Limpieza' },
      { x: 838, y: 14, w: 388, h: 330, texto: 'Concentrado final' },
    ],
    nodos: [
      cosa('puerta', 'e1', 46, 100, 'De Los Colorados'),
      cosa('puerta', 'e2', 46, 240, 'De Laguna Seca'),
      cosa('puerta', 'e3', 46, 380, 'De OGP1'),
      eq('banco', 'FL-01', 284, 100),
      eq('banco', 'FL-02', 284, 240, { lee: ['flotacion', 0] }),
      eq('banco', 'FL-03', 284, 380, { lee: ['flotacion', 1] }),
      cosa('bolas', 'remol', 560, 150, 'Remolienda'),
      eq('columnas', 'CO-01', 716, 150, { lee: ['limpieza', 0] }),
      eq('espesador', 'ES-01', 936, 82),
      eq('espesador', 'ES-02', 936, 232, { lee: ['espesador-conc', 0] }),
      cosa('ducto', 'ducto', 1132, 157, 'Concentraducto', { lee: ['ducto', 0] }),
      cosa('puerta', 's-rel', 620, 520, 'A los espesadores de relaves'),
    ],
    flujos: [
      { de: 'e1', a: 'FL-01', c: 'pulpa' },
      { de: 'e2', a: 'FL-02', c: 'pulpa' },
      { de: 'e3', a: 'FL-03', c: 'pulpa' },
      { de: 'FL-03', a: 'remol', c: 'concentrado', por: [[454, 380], [454, 150]], texto: 'concentrado primario', en: [540, 112] },
      { de: 'FL-02', a: 'remol', c: 'concentrado', por: [[454, 240]], hasta: [454, 226] },
      { de: 'FL-01', a: 'remol', c: 'concentrado', por: [[454, 100], [454, 150]], hasta: [468, 150] },
      { de: 'remol', a: 'CO-01', c: 'concentrado' },
      { de: 'CO-01', a: 'ES-01', c: 'concentrado', lados: ['a', 'i'], por: [[716, 82]] },
      { de: 'CO-01', a: 'ES-02', c: 'concentrado', lados: ['d', 'i'], por: [[824, 150], [824, 232]] },
      { de: 'ES-01', a: 'ducto', c: 'concentrado', por: [[1040, 82], [1040, 157]] },
      { de: 'ES-02', a: 'ducto', c: 'concentrado', por: [[1040, 232], [1040, 157]], hasta: [1052, 157] },
      { de: 'CO-01', a: 'FL-01', c: 'pulpa', lados: ['b', 'a'], corre: [38, 0], por: [[754, 300], [434, 300], [434, 44], [284, 44]], texto: 'lo que no se limpió vuelve', en: [590, 316] },
      { de: 'FL-01', a: 's-rel', c: 'relave', lados: ['i', 'i'], corre: [22, 0], por: [[174, 122], [174, 520]], texto: 'relave', en: [400, 512] },
      { de: 'FL-02', a: 's-rel', c: 'relave', lados: ['i', 'i'], corre: [22, 0], por: [[174, 262]], hasta: [174, 276] },
      { de: 'FL-03', a: 's-rel', c: 'relave', lados: ['i', 'i'], corre: [22, 0], por: [[174, 402]], hasta: [174, 416] },
    ],
  },
  {
    area: 'relaves',
    titulo: 'Relaves y agua',
    cuenta: 'El relave se espesa, forma el muro con su arena y queda en el tranque. El agua se junta y vuelve: por cada litro nuevo se usan varios que ya pasaron por la planta.',
    alto: 600,
    zonas: [
      { x: 150, y: 14, w: 250, h: 440, texto: 'Espesadores' },
      { x: 446, y: 14, w: 490, h: 330, texto: 'Tranque Laguna Seca' },
      { x: 980, y: 14, w: 246, h: 440, texto: 'Bombas de agua recuperada' },
    ],
    nodos: [
      cosa('puerta', 'e-cola', 46, 232, 'Colas de flotación'),
      eq('espesador', 'ER-01', 276, 92),
      eq('espesador', 'ER-02', 276, 232, { lee: ['espesador-rel', 0] }),
      eq('espesador', 'ER-03', 276, 372),
      eq('arenas', 'CR-01', 514, 92),
      cosa('tranque', 'tranque', 742, 226, 'Tranque', { lee: ['tranque', 1] }),
      eq('barcaza', 'BA-01', 806, 98, { arriba: true }),
      ...[1, 2, 3, 4].map((n, i) => eq('bomba', `BR-0${n}`, 1090, 98 + i * 92)),
      cosa('piscina', 'proceso', 620, 510, 'Agua de proceso', { lee: ['tranque', 0] }),
      cosa('puerta', 's-pl', 300, 510, 'A molienda y flotación'),
      cosa('puerta', 'e-des', 1010, 510, 'Agua desalada del puerto', { lee: ['agua', 0] }),
    ],
    flujos: [
      { de: 'e-cola', a: 'ER-02', c: 'relave' },
      { de: 'e-cola', a: 'ER-01', c: 'relave', desde: [124, 232], por: [[138, 232], [138, 92]] },
      { de: 'e-cola', a: 'ER-03', c: 'relave', desde: [124, 232], por: [[138, 232], [138, 372]] },
      { de: 'ER-01', a: 'CR-01', c: 'relave' },
      { de: 'ER-02', a: 'tranque', c: 'relave', corre: [0, 6] },
      { de: 'ER-03', a: 'tranque', c: 'relave', corre: [0, 30], por: [[424, 372], [424, 256]] },
      { de: 'CR-01', a: 'tranque', c: 'relave', corre: [20, -14], por: [[584, 112], [584, 212]], texto: 'arena para el muro', en: [648, 168] },
      { de: 'tranque', a: 'BA-01', c: 'agua', lados: ['a', 'b'], corre: [64, 0], por: [] },
      { de: 'BA-01', a: 'BR-01', c: 'agua' },
      { de: 'BA-01', a: 'BR-04', c: 'agua', desde: [942, 98], por: [[956, 98], [956, 374]] },
      ...[2, 3].map((n): FlujoPlano => ({ de: 'BA-01', a: `BR-0${n}`, c: 'agua', desde: [956, 78 + (n - 1) * 92], por: [[956, 98 + (n - 1) * 92]] })),
      { de: 'BR-01', a: 'proceso', c: 'agua', lados: ['d', 'a'], corre: [0, 30], por: [[1200, 98], [1200, 470], [650, 470]] },
      ...[2, 3, 4].map((n): FlujoPlano => ({ de: `BR-0${n}`, a: 'proceso', c: 'agua', por: [[1200, 98 + (n - 1) * 92]], hasta: [1200, 112 + (n - 1) * 92] })),
      // el agua clara rebalsa por el borde del espesador; el relave espeso sale por abajo
      { de: 'ER-03', a: 'proceso', c: 'agua', lados: ['d', 'a'], corre: [-16, -30], por: [[380, 356], [380, 470], [590, 470]], texto: 'agua clara', en: [486, 462] },
      { de: 'e-des', a: 'proceso', c: 'agua', lados: ['i', 'd'] },
      { de: 'proceso', a: 's-pl', c: 'agua', lados: ['i', 'd'] },
    ],
  },
  {
    area: 'oxidos',
    titulo: 'Óxidos: de la pila al cátodo',
    cuenta: 'Los óxidos no flotan. Se riegan con ácido, la solución se lleva el cobre y la corriente lo deposita en placas de metal puro. La solución usada vuelve a la pila.',
    alto: 560,
    zonas: [
      { x: 140, y: 14, w: 460, h: 330, texto: 'Pilas de lixiviación' },
      { x: 720, y: 14, w: 506, h: 440, texto: 'Planta SX-EW' },
    ],
    nodos: [
      cosa('puerta', 'e-ox', 40, 236, 'Óxido chancado'),
      eq('apilador', 'AP-01', 226, 236),
      eq('riego', 'RI-01', 380, 84, { arriba: true }),
      eq('riego', 'RI-02', 460, 84, { arriba: true }),
      eq('riego', 'RI-03', 540, 84, { arriba: true }),
      cosa('pila', 'pila', 460, 236, 'Pila', { lee: ['pilas', 1] }),
      eq('piscina', 'PS-01', 624, 404, { lee: ['pilas', 0] }),
      eq('sx', 'SX-01', 826, 120, { lee: ['sx', 0] }),
      eq('sx', 'SX-02', 826, 268),
      eq('ew', 'EW-01', 1032, 194, { lee: ['ew', 0] }),
      eq('rectificador', 'RC-01', 1032, 84, { arriba: true }),
      cosa('catodos', 'cat', 1172, 194, 'Cátodos', { lee: ['ew', 1] }),
    ],
    flujos: [
      { de: 'e-ox', a: 'AP-01', c: 'mineral' },
      { de: 'AP-01', a: 'pila', c: 'mineral' },
      { de: 'RI-01', a: 'pila', c: 'solucion', lados: ['b', 'a'], corre: [0, -80], por: [] },
      { de: 'RI-02', a: 'pila', c: 'solucion', lados: ['b', 'a'], por: [] },
      { de: 'RI-03', a: 'pila', c: 'solucion', lados: ['b', 'a'], corre: [0, 80], por: [] },
      { de: 'pila', a: 'PS-01', c: 'solucion', lados: ['b', 'i'], corre: [60, 0], por: [[520, 404]], texto: 'solución con cobre', en: [456, 392] },
      { de: 'PS-01', a: 'SX-01', c: 'solucion', lados: ['a', 'i'], por: [[624, 120]] },
      { de: 'PS-01', a: 'SX-02', c: 'solucion', desde: [624, 282], por: [[624, 268]] },
      { de: 'SX-01', a: 'EW-01', c: 'solucion', por: [[924, 120], [924, 194]] },
      { de: 'SX-02', a: 'EW-01', c: 'solucion', por: [[924, 268], [924, 194]], hasta: [937, 194] },
      { de: 'RC-01', a: 'EW-01', c: 'agua', lados: ['b', 'a'], texto: 'corriente', en: [1072, 134] },
      { de: 'EW-01', a: 'cat', c: 'concentrado' },
      { de: 'SX-02', a: 'RI-03', c: 'solucion', lados: ['b', 'd'], corre: [50, 0], por: [[876, 494], [706, 494], [706, 84]], texto: 'la solución usada vuelve a la pila', en: [838, 512] },
    ],
  },
  {
    area: 'puerto',
    titulo: 'Puerto Coloso',
    cuenta: 'Arriba, el concentrado se filtra, se guarda bajo techo y se embarca. Abajo, el agua hace el camino contrario: sale del mar, pierde la sal y sube a la mina.',
    alto: 580,
    zonas: [
      { x: 14, y: 14, w: 1212, h: 316, texto: 'Del ducto al barco' },
      { x: 14, y: 350, w: 1212, h: 216, texto: 'Del mar a la mina' },
    ],
    nodos: [
      cosa('ducto', 'ducto', 92, 160, 'Ducto de 170 km', { lee: ['ducto', 0] }),
      eq('espesador', 'ES-03', 260, 160),
      ...[1, 2, 3].map((n, i) => eq('filtro', `FI-0${n}`, 430, 68 + i * 92, { escala: 0.86 })),
      eq('bodega', 'BC-01', 616, 160, { lee: ['puerto', 0] }),
      eq('correa', 'CV-06', 790, 160),
      eq('cargadorBarcos', 'CB-01', 930, 150),
      cosa('barco', 'barco', 1110, 206, 'Al mundo'),
      cosa('mar', 'mar', 92, 456, 'Agua de mar'),
      eq('osmosis', 'DS-01', 330, 408),
      eq('osmosis', 'DS-02', 330, 502),
      cosa('estanque', 'est', 560, 456, 'Agua desalada', { lee: ['agua', 0] }),
      eq('impulsion', 'BI-01', 760, 456),
      cosa('puerta', 's-mina', 950, 456, 'A la mina, 3.100 m más arriba'),
    ],
    flujos: [
      { de: 'ducto', a: 'ES-03', c: 'concentrado' },
      { de: 'ES-03', a: 'FI-01', c: 'concentrado', por: [[362, 160], [362, 68]] },
      { de: 'ES-03', a: 'FI-02', c: 'concentrado', desde: [348, 160] },
      { de: 'ES-03', a: 'FI-03', c: 'concentrado', desde: [348, 160], por: [[362, 160], [362, 252]] },
      { de: 'FI-01', a: 'BC-01', c: 'concentrado', por: [[510, 68], [510, 160]] },
      { de: 'FI-02', a: 'BC-01', c: 'concentrado', hasta: [524, 160] },
      { de: 'FI-03', a: 'BC-01', c: 'concentrado', por: [[510, 252], [510, 160]], hasta: [524, 160] },
      { de: 'BC-01', a: 'CV-06', c: 'concentrado' },
      { de: 'CV-06', a: 'CB-01', c: 'concentrado', corre: [0, 10] },
      { de: 'CB-01', a: 'barco', c: 'concentrado', lados: ['d', 'a'], corre: [-24, -30], por: [[1080, 126]] },
      { de: 'mar', a: 'DS-01', c: 'agua', por: [[200, 456], [200, 408]] },
      { de: 'mar', a: 'DS-02', c: 'agua', desde: [186, 456], por: [[200, 456], [200, 502]] },
      { de: 'DS-01', a: 'est', c: 'agua', por: [[450, 408], [450, 456]] },
      { de: 'DS-02', a: 'est', c: 'agua', por: [[450, 502], [450, 456]], hasta: [464, 456] },
      { de: 'DS-02', a: 'mar', c: 'solucion', lados: ['b', 'b'], corre: [-52, -46], por: [[278, 550], [46, 550]], texto: 'salmuera', en: [170, 544] },
      { de: 'est', a: 'BI-01', c: 'agua' },
      { de: 'BI-01', a: 's-mina', c: 'agua' },
    ],
  },
]

export const PLANO = new Map(PLANOS.map((p) => [p.area, p]))
/** En qué plano sale cada equipo. */
export const PLANO_DE = new Map(PLANOS.flatMap((p) => p.nodos.filter((n) => n.codigo).map((n) => [n.codigo!, p.area] as const)))
