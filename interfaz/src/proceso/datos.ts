// El proceso del distrito, del rajo al puerto: las etapas del diagrama, los flujos que las unen y las variables DEMO de
// cada una (el valor al corte, su rango y la serie hora a hora de los últimos 7 días). Los equipos son los mismos, con
// los mismos códigos y estados, que en el distrito 3D: se leen de DISTRITO. Cuando algo se sale de rango es por una novedad
// de un equipo, y parte a la hora en que empezó esa novedad: así la línea de tiempo cuenta una sola historia.
import { CORTE, DISTRITO, type Equipo, type EstadoEquipo, NOVEDADES } from '../distrito/demo'
import { pegar } from '../lib/formato'
import { Flujo } from '../modelo/azar'

export type Area = 'mina' | 'molienda' | 'flotacion' | 'relaves' | 'oxidos' | 'puerto'

export const AREAS_PROCESO: { id: Area | 'todo'; nombre: string }[] = [
  { id: 'todo', nombre: 'Completo' },
  { id: 'mina', nombre: 'Mina y chancado' },
  { id: 'molienda', nombre: 'Molienda' },
  { id: 'flotacion', nombre: 'Flotación' },
  { id: 'relaves', nombre: 'Relaves y agua' },
  { id: 'oxidos', nombre: 'Óxidos' },
  { id: 'puerto', nombre: 'Puerto' },
]

export type Simbolo =
  | 'rajo'
  | 'chancador'
  | 'acopio'
  | 'sag'
  | 'ciclones'
  | 'celdas'
  | 'columnas'
  | 'espesador'
  | 'ducto'
  | 'puerto'
  | 'tranque'
  | 'agua'
  | 'pila'
  | 'sx'
  | 'ew'

export type Corriente = 'mineral' | 'pulpa' | 'concentrado' | 'relave' | 'agua' | 'solucion'

export const CORRIENTES: Record<Corriente, string> = {
  mineral: 'Mineral',
  pulpa: 'Pulpa',
  concentrado: 'Concentrado',
  relave: 'Relave',
  agua: 'Agua',
  solucion: 'Solución',
}

export interface Variable {
  nombre: string
  unidad: string
  decimales: number
  rango: [number, number]
  valor: number
  /** 168 lecturas, una por hora, de la más antigua a la del corte. */
  serie: number[]
  estado: 'en-rango' | 'fuera'
  /** El equipo cuya novedad la mueve, si hay uno. */
  causa?: string
}

export interface Etapa {
  id: string
  nombre: string
  /** El nombre que cabe en el diagrama. */
  corto: string
  area: Area
  simbolo: Simbolo
  /** Dónde va en el diagrama (centro), en unidades del lienzo de 1240 x 700. */
  x: number
  y: number
  descripcion: string
  /** El sector del distrito 3D donde está. */
  sector: string
  equipos: Equipo[]
  variables: Variable[]
}

export interface Tramo {
  desde: string
  hasta: string
  corriente: Corriente
  /** Puntos intermedios del trazado, si no va derecho. */
  por?: [number, number][]
  rotulo?: string
}

interface DefVariable {
  nombre: string
  unidad: string
  decimales: number
  rango: [number, number]
  /** El valor normal (al centro de su variación). */
  base: number
  /** Al corte: cuánto se aleja del base (en fracción), y el equipo que lo causa. */
  corte?: number
  causa?: string
  /** Es una cuenta de cosas: salta de un número a otro, sin ruido. */
  entera?: boolean
  /** Cuántas horas tarda en sentirse desde que empieza la novedad, y cuántas en llegar a su valor del corte. */
  demora?: [parte: number, llega: number]
}

interface DefEtapa extends Omit<Etapa, 'equipos' | 'variables'> {
  codigos: string[]
  variables: DefVariable[]
}

const EQUIPO = new Map(DISTRITO.sectores.flatMap((s) => s.equipos.map((e) => [e.codigo, e] as const)))
/** Los códigos con esos prefijos; los del puerto van aparte, que algunos se repiten. */
const pref = (...prefijos: string[]) => [...EQUIPO.values()].filter((e) => e.sector !== 'puerto-coloso' && prefijos.some((p) => e.codigo.startsWith(p))).map((e) => e.codigo)

const ETAPAS: DefEtapa[] = [
  {
    id: 'rajos',
    nombre: 'Rajos',
    corto: 'Rajos',
    area: 'mina',
    simbolo: 'rajo',
    x: 75,
    y: 150,
    sector: 'rajo-escondida',
    descripcion: 'Escondida y Escondida Norte. Las palas cargan los camiones: el sulfuro va al chancado, el óxido y la baja ley a las pilas.',
    codigos: ['CA', 'CA-A', ...pref('PA-', 'CF-', 'PE-', 'BU-', 'MO-')],
    variables: [
      { nombre: 'Movimiento del día', unidad: 'kt', decimales: 0, rango: [1000, 1300], base: 1175, corte: -0.16, causa: 'PA-03', demora: [0, 5] },
      { nombre: 'Palas operativas', unidad: 'de 11', decimales: 0, rango: [10, 11], base: 11, corte: -1 / 11, entera: true, causa: 'PA-03', demora: [0, 1] },
    ],
  },
  {
    id: 'chancado',
    nombre: 'Chancado primario',
    corto: 'Chancado',
    area: 'mina',
    simbolo: 'chancador',
    x: 230,
    y: 150,
    sector: 'chancado',
    descripcion: 'Tres chancadores giratorios reciben a los camiones y dejan el mineral bajo 20 cm.',
    codigos: pref('CH-'),
    variables: [
      { nombre: 'Mineral chancado', unidad: 't/h', decimales: 0, rango: [17_000, 19_500], base: 18_300, corte: -0.04, causa: 'CV-03', demora: [1, 4] },
      { nombre: 'Nivel del buzón CH-02', unidad: '%', decimales: 0, rango: [30, 85], base: 62 },
    ],
  },
  {
    id: 'acopios',
    nombre: 'Correas y acopios',
    corto: 'Correas y acopios',
    area: 'mina',
    simbolo: 'acopio',
    x: 385,
    y: 150,
    sector: 'chancado',
    descripcion: 'Las correas llevan el mineral chancado a los acopios de gruesos, uno por concentradora.',
    codigos: pref('CV-'),
    variables: [
      { nombre: 'Velocidad de CV-03', unidad: '%', decimales: 0, rango: [95, 100], base: 97.8, corte: -0.08, causa: 'CV-03', demora: [0, 1] },
      { nombre: 'Nivel de los acopios', unidad: '%', decimales: 0, rango: [35, 90], base: 66 },
    ],
  },
  {
    id: 'sag',
    nombre: 'Molienda SAG',
    corto: 'Molienda SAG',
    area: 'molienda',
    simbolo: 'sag',
    x: 540,
    y: 150,
    sector: 'laguna-seca',
    descripcion: 'Tres molinos SAG muelen el mineral con bolas de acero y el mismo mineral; lo grueso vuelve como pebbles.',
    codigos: pref('MS-'),
    variables: [
      { nombre: 'Alimentación fresca', unidad: 't/h', decimales: 0, rango: [17_500, 19_500], base: 18_600, corte: -0.055, causa: 'CV-03', demora: [4, 8] },
      { nombre: 'Potencia de MS-03', unidad: 'MW', decimales: 1, rango: [21, 26], base: 24 },
    ],
  },
  {
    id: 'ciclones',
    nombre: 'Bolas y ciclones',
    corto: 'Bolas y ciclones',
    area: 'molienda',
    simbolo: 'ciclones',
    x: 695,
    y: 150,
    sector: 'laguna-seca',
    descripcion: 'Los molinos de bolas terminan la molienda; los hidrociclones devuelven lo grueso y dejan pasar lo fino a flotación.',
    codigos: pref('MB-', 'CI-'),
    variables: [
      { nombre: 'Presión en CI-03', unidad: 'kPa', decimales: 0, rango: [70, 95], base: 84, corte: 0.24, causa: 'CI-03', demora: [0, 5] },
      { nombre: 'Tamaño del producto (P80)', unidad: 'µm', decimales: 0, rango: [150, 210], base: 185, corte: 0.2, causa: 'CI-03', demora: [1, 7] },
    ],
  },
  {
    id: 'flotacion',
    nombre: 'Flotación primaria',
    corto: 'Flotación',
    area: 'flotacion',
    simbolo: 'celdas',
    x: 850,
    y: 150,
    sector: 'laguna-seca',
    descripcion: 'En las celdas, el sulfuro de cobre se pega a las burbujas y sale con la espuma; lo demás es relave.',
    codigos: pref('FL-'),
    variables: [
      { nombre: 'Recuperación de cobre', unidad: '%', decimales: 1, rango: [84, 90], base: 87.5, corte: -0.045, causa: 'CI-03', demora: [3, 9] },
      { nombre: 'Ley del concentrado primario', unidad: '% Cu', decimales: 1, rango: [10, 16], base: 13 },
    ],
  },
  {
    id: 'limpieza',
    nombre: 'Remolienda y columnas',
    corto: 'Columnas',
    area: 'flotacion',
    simbolo: 'columnas',
    x: 1005,
    y: 150,
    sector: 'los-colorados',
    descripcion: 'El concentrado primario se vuelve a moler y se limpia en columnas hasta la ley de venta.',
    codigos: pref('CO-'),
    variables: [{ nombre: 'Ley del concentrado final', unidad: '% Cu', decimales: 1, rango: [36, 41], base: 38.6 }],
  },
  {
    id: 'espesador-conc',
    nombre: 'Espesador de concentrado',
    corto: 'Espesador Cu',
    area: 'flotacion',
    simbolo: 'espesador',
    x: 1160,
    y: 150,
    sector: 'laguna-seca',
    descripcion: 'Saca agua al concentrado para mandarlo por el ducto con la densidad justa.',
    codigos: pref('ES-'),
    variables: [{ nombre: 'Sólidos en la descarga', unidad: '%', decimales: 1, rango: [58, 66], base: 62.5 }],
  },
  {
    id: 'ducto',
    nombre: 'Concentraducto',
    corto: 'Concentraducto',
    area: 'puerto',
    simbolo: 'ducto',
    x: 1160,
    y: 360,
    sector: 'puerto-coloso',
    descripcion: 'El concentrado baja por gravedad unos 170 km, desde 3.100 m de altura hasta el puerto Coloso.',
    codigos: [],
    variables: [{ nombre: 'Caudal', unidad: 'm³/h', decimales: 0, rango: [380, 470], base: 430 }],
  },
  {
    id: 'puerto',
    nombre: 'Puerto Coloso',
    corto: 'Puerto Coloso',
    area: 'puerto',
    simbolo: 'puerto',
    x: 1160,
    y: 575,
    sector: 'puerto-coloso',
    descripcion: 'Los filtros dejan el concentrado casi seco, la bodega lo guarda bajo techo y el cargador lo pone en el barco.',
    codigos: ['ES-03', 'FI-01', 'FI-02', 'FI-03', 'BC-01', 'CV-06', 'CB-01'],
    variables: [
      { nombre: 'Humedad del concentrado', unidad: '%', decimales: 1, rango: [8, 9.5], base: 8.8 },
      { nombre: 'Concentrado filtrado', unidad: 't/h', decimales: 0, rango: [260, 350], base: 305, corte: -0.17, causa: 'FI-02', demora: [0, 2] },
    ],
  },
  {
    id: 'espesador-rel',
    nombre: 'Espesadores de relaves',
    corto: 'Espesador relaves',
    area: 'relaves',
    simbolo: 'espesador',
    x: 850,
    y: 360,
    sector: 'laguna-seca',
    descripcion: 'Recuperan agua del relave antes de mandarlo al tranque.',
    codigos: pref('ER-'),
    variables: [{ nombre: 'Torque de la rastra ER-02', unidad: '%', decimales: 0, rango: [20, 65], base: 44 }],
  },
  {
    id: 'tranque',
    nombre: 'Tranque Laguna Seca',
    corto: 'Tranque',
    area: 'relaves',
    simbolo: 'tranque',
    x: 650,
    y: 360,
    sector: 'relaves',
    descripcion: 'El relave se deposita en el tranque; las bombas devuelven el agua clara de la laguna a la planta.',
    codigos: pref('BR-', 'BA-', 'CR-'),
    variables: [
      { nombre: 'Agua recuperada', unidad: 'l/s', decimales: 0, rango: [1750, 2050], base: 1900, corte: -0.065, causa: 'BR-02', demora: [0, 3] },
      { nombre: 'Revancha del muro', unidad: 'm', decimales: 1, rango: [3, 6], base: 4.6 },
    ],
  },
  {
    id: 'agua',
    nombre: 'Agua desalada',
    corto: 'Agua desalada',
    area: 'puerto',
    simbolo: 'agua',
    x: 990,
    y: 575,
    sector: 'puerto-coloso',
    descripcion: 'La desaladora de Coloso le quita la sal al agua de mar, y las bombas la suben unos 170 km hasta la mina.',
    codigos: ['DS-01', 'DS-02', 'BI-01'],
    variables: [{ nombre: 'Agua desalada enviada', unidad: 'l/s', decimales: 0, rango: [2900, 3500], base: 3220 }],
  },
  {
    id: 'pilas',
    nombre: 'Pilas de lixiviación',
    corto: 'Lixiviación',
    area: 'oxidos',
    simbolo: 'pila',
    x: 230,
    y: 575,
    sector: 'lixiviacion',
    descripcion: 'El óxido y el sulfuro de baja ley se apilan y se riegan con solución ácida, que sale cargada de cobre.',
    codigos: pref('RI-', 'AP-', 'PS-'),
    variables: [
      { nombre: 'Cobre en la solución rica', unidad: 'g/L', decimales: 2, rango: [1.4, 1.8], base: 1.56 },
      { nombre: 'Tasa de riego', unidad: 'l/h/m²', decimales: 1, rango: [8, 11], base: 9.6 },
    ],
  },
  {
    id: 'sx',
    nombre: 'Extracción por solventes',
    corto: 'SX',
    area: 'oxidos',
    simbolo: 'sx',
    x: 420,
    y: 575,
    sector: 'sxew',
    descripcion: 'Un solvente orgánico toma el cobre de la solución rica y lo entrega a un electrolito limpio.',
    codigos: pref('SX-'),
    variables: [{ nombre: 'Transferencia de cobre', unidad: '%', decimales: 1, rango: [88, 95], base: 91.8 }],
  },
  {
    id: 'ew',
    nombre: 'Electroobtención',
    corto: 'EW',
    area: 'oxidos',
    simbolo: 'ew',
    x: 610,
    y: 575,
    sector: 'sxew',
    descripcion: 'La corriente deposita el cobre del electrolito en cátodos de 99,99 % de pureza.',
    codigos: pref('EW-', 'RC-'),
    variables: [
      { nombre: 'Corriente', unidad: 'kA', decimales: 1, rango: [42, 48], base: 45.5 },
      { nombre: 'Cátodos cosechados hoy', unidad: 't', decimales: 0, rango: [420, 520], base: 478 },
    ],
  },
]

export const TRAMOS: Tramo[] = [
  { desde: 'rajos', hasta: 'chancado', corriente: 'mineral' },
  { desde: 'chancado', hasta: 'acopios', corriente: 'mineral' },
  { desde: 'acopios', hasta: 'sag', corriente: 'mineral' },
  { desde: 'sag', hasta: 'ciclones', corriente: 'pulpa' },
  { desde: 'ciclones', hasta: 'flotacion', corriente: 'pulpa' },
  { desde: 'flotacion', hasta: 'limpieza', corriente: 'concentrado' },
  { desde: 'limpieza', hasta: 'espesador-conc', corriente: 'concentrado' },
  { desde: 'espesador-conc', hasta: 'ducto', corriente: 'concentrado' },
  { desde: 'ducto', hasta: 'puerto', corriente: 'concentrado', rotulo: '170 km' },
  { desde: 'flotacion', hasta: 'espesador-rel', corriente: 'relave' },
  { desde: 'espesador-rel', hasta: 'tranque', corriente: 'relave' },
  { desde: 'tranque', hasta: 'sag', corriente: 'agua', por: [[540, 360]], rotulo: 'agua recuperada' },
  { desde: 'agua', hasta: 'ciclones', corriente: 'agua', por: [[990, 464], [750, 464], [750, 272], [695, 272]] },
  { desde: 'rajos', hasta: 'pilas', corriente: 'mineral', por: [[75, 575]], rotulo: 'óxido y baja ley' },
  { desde: 'pilas', hasta: 'sx', corriente: 'solucion' },
  { desde: 'sx', hasta: 'ew', corriente: 'solucion' },
]

export const CORTE_PROCESO = CORTE.texto
/** La última de las 168 horas: la del corte. */
export const HORA_CORTE = 167

/** A qué hora de la serie empezó la novedad de un equipo; Infinity si no tiene. */
export const desdeHora = (codigo: string) => {
  const n = NOVEDADES.find((x) => x.codigo === codigo)
  return n ? HORA_CORTE - n.desde : Infinity
}

function variable(d: DefVariable, azar: Flujo): Variable {
  const serie: number[] = []
  const amplitud = (d.rango[1] - d.rango[0]) * 0.14
  const inicio = d.causa ? desdeHora(d.causa) + (d.demora?.[0] ?? 0) : 150
  const tarda = Math.max(0.5, Math.min(d.demora ? d.demora[1] - d.demora[0] : 17, HORA_CORTE - inicio))
  let ruido = 0
  for (let h = 0; h <= HORA_CORTE; h++) {
    ruido = ruido * 0.82 + azar.normal(0, amplitud * 0.5)
    const diario = Math.sin(((h % 24) / 24) * Math.PI * 2) * amplitud * 0.35
    // desde que empieza la novedad que la mueve, se va desviando hasta su valor del corte
    const llega = Math.min(1, Math.max(0, (h - inicio) / tarda))
    const deriva = d.corte ? d.base * d.corte * llega : 0
    if (d.entera) serie.push(Math.round(d.base + (llega > 0 ? d.base * d.corte! : 0)))
    else serie.push(d.base + (ruido + diario) * (1 - 0.55 * (d.corte ? llega : 0)) + deriva)
  }
  if (d.corte) serie[HORA_CORTE] = d.base * (1 + d.corte)
  return { nombre: d.nombre, unidad: d.unidad, decimales: d.decimales, rango: d.rango, valor: serie[HORA_CORTE], serie, estado: estadoDe(serie[HORA_CORTE], d.rango), causa: d.causa }
}

function estadoDe(valor: number, [lo, hi]: [number, number]): Variable['estado'] {
  return valor < lo || valor > hi ? 'fuera' : 'en-rango'
}

/** Una variable a cierta hora de los 7 días. */
export function lectura(v: Variable, h: number) {
  const valor = v.serie[h]
  return { valor, estado: estadoDe(valor, v.rango) }
}

/** Cómo estaba un equipo a cierta hora: antes de su novedad, operando y sin nota. */
export function equipoEn(e: Equipo, h: number): { estado: EstadoEquipo; nota?: string } {
  return h >= desdeHora(e.codigo) ? { estado: e.estado, nota: e.nota } : { estado: 'operativo' }
}

/** Cuándo fue una hora de la serie: el día del mes, el de la semana y la hora. La del corte es el domingo 20 a las 20:00. */
export function momento(h: number) {
  const horas = HORA_CORTE - h
  const total = CORTE.dia * 24 + Number(CORTE.hora.slice(0, 2)) - horas
  const dia = Math.floor(total / 24)
  // el 20 de diciembre de 2026 fue domingo
  const semana = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][(((dia - 20) % 7) + 7) % 7]
  return { dia, semana, hora: `${String(total % 24).padStart(2, '0')}:00` }
}

/** Lo que mueve el proceso: la novedad de un equipo y lo que se siente aguas abajo, de lo más cercano a lo más lejano. */
export interface Causa {
  codigo: string
  titulo: string
  porque: string
  efectos: [etapa: string, cual: number][]
}

export const CAUSAS: Causa[] = [
  {
    codigo: 'CI-03',
    titulo: 'Presión alta en los ciclones de OGP1',
    porque: 'Con más presión, el producto sale más grueso. Lo grueso no flota bien, y ese cobre se va en el relave.',
    efectos: [['ciclones', 0], ['ciclones', 1], ['flotacion', 0]],
  },
  {
    codigo: 'PA-03',
    titulo: 'La Pala 3 está detenida',
    porque: 'Hay un frente menos cargando camiones, y el rajo mueve menos roca.',
    efectos: [['rajos', 1], ['rajos', 0]],
  },
  {
    codigo: 'CV-03',
    titulo: 'La Correa 3 va más lento',
    porque: 'Está desalineada y trabaja al 90 %. Llega menos mineral del rajo Norte, y a los molinos les entra menos.',
    efectos: [['acopios', 0], ['chancado', 0], ['sag', 0]],
  },
  {
    codigo: 'FI-02',
    titulo: 'Un filtro menos en el puerto',
    porque: 'Se le cambian las telas. Mientras tanto, los otros dos filtran todo lo que llega.',
    efectos: [['puerto', 1]],
  },
  {
    codigo: 'BR-02',
    titulo: 'Una bomba de agua menos en el tranque',
    porque: 'Se le cambian los sellos. Vuelve menos agua a la planta, y hay que pedir más desalada.',
    efectos: [['tranque', 0]],
  },
]

export const ETAPAS_PROCESO: Etapa[] = ETAPAS.map(({ codigos, variables, ...e }) => {
  const azar = new Flujo(2026, `proceso-${e.id}`)
  return {
    ...e,
    descripcion: pegar(e.descripcion),
    equipos: codigos.map((c) => EQUIPO.get(c)).filter((x): x is Equipo => !!x),
    variables: variables.map((v) => variable(v, azar)),
  }
})

export const ETAPA = new Map(ETAPAS_PROCESO.map((e) => [e.id, e]))
/** La etapa de cada equipo. */
export const ETAPA_DE = new Map(ETAPAS_PROCESO.flatMap((e) => e.equipos.map((q) => [q.codigo, e] as const)))
