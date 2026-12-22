// Los sectores del distrito Escondida: dónde están (lugares.json y puerto.json, los mismos archivos con que los scripts del
// relieve recortan el terreno y arman las miniaturas) y qué se mide en cada uno. Las ubicaciones salen de la foto
// satelital; las cifras de la app son DEMO.
import { pegar } from '../lib/formato'
import lugares from './lugares.json'
import puerto from './puerto.json'

export type Area = 'mina' | 'concentradoras' | 'oxidos' | 'puerto' | 'servicios'

export const AREAS: { id: Area; nombre: string }[] = [
  { id: 'mina', nombre: 'Mina' },
  { id: 'concentradoras', nombre: 'Concentradoras' },
  { id: 'oxidos', nombre: 'Óxidos y lixiviación' },
  { id: 'puerto', nombre: 'Puerto' },
  { id: 'servicios', nombre: 'Servicios' },
]

export interface DefKpi {
  nombre: string
  unidad: string
  /** El plan de un mes: el total si el indicador se acumula, el promedio diario si no. */
  plan: number
  decimales: number
  forma: 'acumulado' | 'promedio'
}

export interface DefSector {
  id: string
  nombre: string
  /** El nombre corto, para la etiqueta sobre el relieve. */
  corto: string
  area: Area
  descripcion: string
  kpi: DefKpi
  /** Cuánto del plan lleva el mes al corte (DEMO): fija el estado con que abre la app. */
  cumplimientoCorte: number
  lat: number
  lon: number
  /** Radio aproximado del sector, en metros: encuadre de la cámara y anillo de selección. */
  radioM: number
  /** En qué relieve está: el de la mina o el del puerto, 170 km más abajo. */
  lugar: 'mina' | 'puerto'
}

type Ubicacion = { id: string; lat: number; lon: number; radioM: number }
const UBICACION = new Map<string, Ubicacion & Pick<DefSector, 'lugar'>>([
  ...(lugares.sectores as Ubicacion[]).map((s) => [s.id, { ...s, lugar: 'mina' }] as const),
  ...(puerto.sectores as Ubicacion[]).map((s) => [s.id, { ...s, lugar: 'puerto' }] as const),
])

function sector(d: Omit<DefSector, 'lat' | 'lon' | 'radioM' | 'lugar'>): DefSector {
  const u = UBICACION.get(d.id)
  if (!u) throw new Error(`Falta la ubicación de ${d.id}`)
  return { ...d, descripcion: pegar(d.descripcion), lat: u.lat, lon: u.lon, radioM: u.radioM, lugar: u.lugar }
}

export const SECTORES: DefSector[] = [
  sector({
    id: 'rajo-escondida',
    nombre: 'Rajo Escondida',
    corto: 'Rajo Escondida',
    area: 'mina',
    descripcion:
      'El rajo principal. Palas eléctricas cargan camiones de alto tonelaje que llevan el mineral a los chancadores y el lastre a los botaderos.',
    kpi: { nombre: 'Movimiento mina', unidad: 'Mt', plan: 24, decimales: 1, forma: 'acumulado' },
    cumplimientoCorte: 0.941,
  }),
  sector({
    id: 'rajo-norte',
    nombre: 'Rajo Escondida Norte',
    corto: 'Rajo Norte',
    area: 'mina',
    descripcion: 'El segundo rajo, unos cinco kilómetros al norte. Desde julio de 2025 opera solo con camiones autónomos.',
    kpi: { nombre: 'Movimiento mina', unidad: 'Mt', plan: 12.5, decimales: 1, forma: 'acumulado' },
    cumplimientoCorte: 1.012,
  }),
  sector({
    id: 'botaderos',
    nombre: 'Botaderos',
    corto: 'Botaderos',
    area: 'mina',
    descripcion: 'Donde se deja el lastre: la roca que no tiene cobre suficiente para procesarla.',
    kpi: { nombre: 'Lastre depositado', unidad: 'Mt', plan: 21.5, decimales: 1, forma: 'acumulado' },
    cumplimientoCorte: 0.966,
  }),
  sector({
    id: 'chancado',
    nombre: 'Chancado primario y correas',
    corto: 'Chancado',
    area: 'mina',
    descripcion:
      'Los chancadores giratorios reducen el mineral a trozos de menos de 20 cm y las correas lo llevan a los acopios de las concentradoras.',
    kpi: { nombre: 'Mineral chancado', unidad: 'kt/d', plan: 440, decimales: 0, forma: 'promedio' },
    cumplimientoCorte: 0.962,
  }),
  sector({
    id: 'los-colorados',
    nombre: 'Concentradora Los Colorados',
    corto: 'Los Colorados',
    area: 'concentradoras',
    descripcion:
      'La concentradora con que partió Escondida en 1990. Muele el mineral en molinos SAG y de bolas y lo flota para separar el concentrado de cobre.',
    kpi: { nombre: 'Mineral tratado', unidad: 'kt/d', plan: 165, decimales: 0, forma: 'promedio' },
    cumplimientoCorte: 0.992,
  }),
  sector({
    id: 'laguna-seca',
    nombre: 'Concentradoras Laguna Seca y OGP1',
    corto: 'Laguna Seca',
    area: 'concentradoras',
    descripcion:
      'Laguna Seca (2002) y OGP1 (2015), una al lado de la otra. Su concentrado baja por ducto unos 170 km hasta el puerto Coloso.',
    kpi: { nombre: 'Mineral tratado', unidad: 'kt/d', plan: 285, decimales: 0, forma: 'promedio' },
    cumplimientoCorte: 0.937,
  }),
  sector({
    id: 'relaves',
    nombre: 'Tranque de relaves Laguna Seca',
    corto: 'Relaves',
    area: 'concentradoras',
    descripcion: 'Recibe los relaves de las concentradoras. El agua que se recupera de su laguna vuelve a la planta.',
    kpi: { nombre: 'Agua recuperada', unidad: 'l/s', plan: 1850, decimales: 0, forma: 'promedio' },
    cumplimientoCorte: 0.972,
  }),
  sector({
    id: 'lixiviacion',
    nombre: 'Pilas de lixiviación',
    corto: 'Lixiviación',
    area: 'oxidos',
    descripcion:
      'Óxidos y sulfuros de baja ley se apilan y se riegan con solución ácida; la solución que sale cargada de cobre va a la planta SX-EW.',
    kpi: { nombre: 'Cobre en la solución rica', unidad: 'g/L', plan: 1.55, decimales: 2, forma: 'promedio' },
    cumplimientoCorte: 1.004,
  }),
  sector({
    id: 'sxew',
    nombre: 'Planta SX-EW',
    corto: 'SX-EW',
    area: 'oxidos',
    descripcion: 'Extracción por solventes y electroobtención: de la solución rica salen cátodos de cobre de alta pureza.',
    kpi: { nombre: 'Cátodos', unidad: 'kt', plan: 14.5, decimales: 1, forma: 'acumulado' },
    cumplimientoCorte: 0.985,
  }),
  sector({
    id: 'puerto-coloso',
    nombre: 'Puerto Coloso',
    corto: 'Puerto Coloso',
    area: 'puerto',
    descripcion:
      'En la costa, al sur de Antofagasta y a unos 170 km de la mina. El concentrado llega por ducto, se filtra, se guarda bajo techo y se carga en los barcos. Al lado, la desaladora manda agua de vuelta a la mina.',
    kpi: { nombre: 'Concentrado embarcado', unidad: 'kt', plan: 215, decimales: 0, forma: 'acumulado' },
    cumplimientoCorte: 0.989,
  }),
  sector({
    id: 'campamento',
    nombre: 'Campamento y servicios',
    corto: 'Campamento',
    area: 'servicios',
    descripcion: 'Alojamiento, alimentación y servicios de apoyo para los turnos.',
    kpi: { nombre: 'Servicios disponibles', unidad: '%', plan: 99.5, decimales: 1, forma: 'promedio' },
    cumplimientoCorte: 1.001,
  }),
]
