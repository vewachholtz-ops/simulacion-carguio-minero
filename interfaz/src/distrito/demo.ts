// Los datos DEMO del distrito: un solo modelo del que leen el relieve 3D, las fichas y los gráficos. Cada equipo tiene un
// código que se repite igual en todas las vistas. Todo sale de una semilla fija: la página muestra siempre lo mismo y
// las pruebas lo pueden revisar. Las cifras son ilustrativas, del orden de una operación como Escondida, no reales.
import { pegar } from '../lib/formato'
import { Flujo } from '../modelo/azar'
import { type DefKpi, type DefSector, SECTORES } from './sectores'

/** El momento de la foto: los meses cerrados de 2026 y diciembre hasta el día 20. */
export const CORTE = { anio: 2026, dia: 20, diasMes: 31, hora: '20:00', turno: 'B', texto: '20 dic 2026 · 20:00' }

export const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'] as const
const DIAS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
/** El plan de cada mes respecto del base: menos en invierno (nieve y viento en la cordillera) y en la parada de abril. */
const FACTOR_PLAN = [1, 1, 1.01, 0.96, 1, 0.99, 0.97, 0.97, 1, 1.01, 1.01, 1.02]

export type Estado = 'en-plan' | 'atencion' | 'bajo-plan'
export const ESTADOS: Record<Estado, { texto: string; umbral: string }> = {
  'en-plan': { texto: 'En plan', umbral: '98 % del plan o más' },
  atencion: { texto: 'Atención', umbral: 'entre 95 % y 98 %' },
  'bajo-plan': { texto: 'Bajo plan', umbral: 'menos de 95 %' },
}

export function estadoDe(cumplimiento: number): Estado {
  if (cumplimiento >= 0.98) return 'en-plan'
  if (cumplimiento >= 0.95) return 'atencion'
  return 'bajo-plan'
}

export interface Mes {
  mes: (typeof MESES)[number]
  plan: number
  real: number
  /** Diciembre va hasta el corte. */
  parcial: boolean
}

export interface Kpi extends DefKpi {
  meses: Mes[]
  /** El mes en curso hasta el corte. */
  planMes: number
  realMes: number
  cumplimiento: number
  estado: Estado
  /** El año hasta el corte. */
  planAnio: number
  realAnio: number
}

export type EstadoEquipo = 'operativo' | 'mantencion' | 'detenido' | 'falla'
export const ESTADOS_EQUIPO: Record<EstadoEquipo, string> = {
  operativo: 'Operativo',
  mantencion: 'En mantención',
  detenido: 'Detenido',
  falla: 'Falla',
}

export interface Equipo {
  codigo: string
  nombre: string
  /** Cómo se le dice: «Pala 3», «Espesador de relaves 2». */
  corto: string
  sector: string
  estado: EstadoEquipo
  criticidad: 'alta' | 'media' | 'baja'
  /** Disponibilidad del mes hasta el corte (0 a 1). */
  disponibilidad: number
  nota?: string
  /** Desde cuándo está así, en horas antes del corte. */
  desde?: number
  /** Una flota se muestra como un solo renglón. */
  flota?: { total: number; operativos: number }
}

export interface Alerta {
  sector: string
  gravedad: 'atencion' | 'falla'
  texto: string
  equipo?: string
}

export interface SectorDemo {
  def: DefSector
  kpi: Kpi
  equipos: Equipo[]
  alertas: Alerta[]
}

export interface Distrito {
  sectores: SectorDemo[]
  cobreFino: Kpi
}

/** El nombre corto de cada tipo; los que tienen varios llevan su número. */
const CORTOS: Record<string, string> = {
  PA: 'Pala #', CF: 'Cargador #', PE: 'Perforadora #', BU: 'Bulldozer #', MO: 'Motoniveladora #', CH: 'Chancador #', CV: 'Correa #',
  MS: 'Molino SAG #', MB: 'Molino de bolas #', CI: 'Ciclones #', FL: 'Flotación #', CO: 'Columnas', ES: 'Espesador de concentrado #', ER: 'Espesador de relaves #',
  BR: 'Bomba de agua #', BA: 'Barcaza', CR: 'Ciclones de arena', RI: 'Riego #', AP: 'Apilador', PS: 'Piscina de solución',
  SX: 'Tren SX #', EW: 'Electroobtención', RC: 'Rectificadores', GE: 'Grupo electrógeno', PT: 'Agua potable',
  FI: 'Filtro #', BC: 'Bodega de concentrado', CB: 'Cargador de barcos', DS: 'Desaladora #', BI: 'Bombas de impulsión',
}
const corto = (codigo: string) => {
  const [tipo, n] = codigo.split('-')
  return CORTOS[tipo].replace('#', String(Number(n)))
}

type Base = [codigo: string, nombre: string, criticidad: Equipo['criticidad']]

const EQUIPOS: Record<string, Base[]> = {
  'rajo-escondida': [
    ...[1, 2, 3, 4, 5, 6, 7].map((i): Base => [`PA-0${i}`, 'Pala eléctrica', 'alta']),
    ['CF-01', 'Cargador frontal', 'media'],
    ['CF-02', 'Cargador frontal', 'media'],
    ...[1, 2, 3, 4, 5].map((i): Base => [`PE-0${i}`, 'Perforadora', 'media']),
  ],
  'rajo-norte': [
    ...[1, 2, 3, 4].map((i): Base => [`PA-1${i}`, 'Pala eléctrica', 'alta']),
    ...[1, 2, 3].map((i): Base => [`PE-1${i}`, 'Perforadora', 'media']),
  ],
  botaderos: [
    ...[1, 2, 3, 4].map((i): Base => [`BU-0${i}`, 'Bulldozer', 'media']),
    ['MO-01', 'Motoniveladora', 'baja'],
    ['MO-02', 'Motoniveladora', 'baja'],
  ],
  chancado: [
    ...[1, 2, 3].map((i): Base => [`CH-0${i}`, 'Chancador giratorio', 'alta']),
    ...[1, 2, 3, 4, 5].map((i): Base => [`CV-0${i}`, 'Correa transportadora', 'alta']),
  ],
  'los-colorados': [
    ['MS-01', 'Molino SAG', 'alta'],
    ['MB-11', 'Molino de bolas', 'alta'],
    ['MB-12', 'Molino de bolas', 'alta'],
    ['CI-01', 'Batería de ciclones', 'media'],
    ['FL-01', 'Flotación primaria', 'alta'],
    ['CO-01', 'Columnas de limpieza', 'media'],
    ['ES-01', 'Espesador de concentrado', 'alta'],
    ['ER-01', 'Espesador de relaves', 'media'],
  ],
  'laguna-seca': [
    ['MS-02', 'Molino SAG línea 1', 'alta'],
    ['MS-03', 'Molino SAG OGP1', 'alta'],
    ...[1, 2, 3, 4].map((i): Base => [`MB-2${i}`, 'Molino de bolas', 'alta']),
    ['CI-02', 'Batería de ciclones línea 1', 'media'],
    ['CI-03', 'Batería de ciclones línea 2', 'media'],
    ['FL-02', 'Flotación primaria', 'alta'],
    ['FL-03', 'Flotación primaria OGP1', 'alta'],
    ['ES-02', 'Espesador de concentrado', 'alta'],
    ['ER-02', 'Espesador de relaves', 'media'],
    ['ER-03', 'Espesador de relaves', 'media'],
  ],
  relaves: [
    ...[1, 2, 3, 4].map((i): Base => [`BR-0${i}`, 'Bomba de agua recuperada', 'alta']),
    ['BA-01', 'Barcaza de recuperación', 'media'],
    ['CR-01', 'Cicloneo de arenas del muro', 'media'],
  ],
  lixiviacion: [
    ...[1, 2, 3].map((i): Base => [`RI-0${i}`, 'Sistema de riego', 'media']),
    ['AP-01', 'Apilador de la pila dinámica', 'alta'],
    ['PS-01', 'Piscina de solución rica', 'media'],
  ],
  sxew: [
    ['SX-01', 'Tren de extracción por solventes', 'alta'],
    ['SX-02', 'Tren de extracción por solventes', 'alta'],
    ['EW-01', 'Nave de electroobtención', 'alta'],
    ['RC-01', 'Rectificador', 'alta'],
  ],
  'puerto-coloso': [
    ['ES-03', 'Espesador de concentrado del puerto', 'alta'],
    ...[1, 2, 3].map((i): Base => [`FI-0${i}`, 'Filtro de concentrado', 'alta']),
    ['BC-01', 'Bodega de concentrado', 'media'],
    ['CV-06', 'Correa de embarque', 'alta'],
    ['CB-01', 'Cargador de barcos', 'alta'],
    ['DS-01', 'Tren de ósmosis inversa', 'alta'],
    ['DS-02', 'Tren de ósmosis inversa', 'alta'],
    ['BI-01', 'Bombas de impulsión de agua a la mina', 'alta'],
  ],
  campamento: [
    ['GE-01', 'Grupo electrógeno de respaldo', 'media'],
    ['PT-01', 'Planta de agua potable', 'media'],
  ],
}

/** Lo que pasa al corte, igual en todas las vistas: estado, nota y alerta de cada equipo con novedad, y desde cuándo (en
 * horas antes del corte): el proceso lo usa para mostrar cómo era antes. */
export const NOVEDADES: { codigo: string; estado: EstadoEquipo; nota: string; alerta?: Alerta['gravedad']; desde: number }[] = [
  { codigo: 'PA-03', estado: 'falla', nota: 'Falla del sistema de levante desde las 14:20.', alerta: 'falla', desde: 5.7 },
  { codigo: 'PE-04', estado: 'mantencion', nota: 'Mantención preventiva de 500 horas.', desde: 9 },
  { codigo: 'BU-02', estado: 'mantencion', nota: 'Cambio de cuchilla; el botadero sur trabaja con un bulldozer menos.', desde: 4 },
  {
    codigo: 'CV-03',
    estado: 'operativo',
    nota: pegar('Desalineamiento: trabaja al 90 % de su velocidad hasta el cambio de polines del turno A.'),
    alerta: 'atencion',
    desde: 26,
  },
  { codigo: 'MB-23', estado: 'mantencion', nota: 'Cambio programado de revestimientos.', desde: 12 },
  {
    codigo: 'CI-03',
    estado: 'operativo',
    nota: 'Presión alta en la batería: el producto sale más grueso y baja la recuperación.',
    alerta: 'atencion',
    desde: 17,
  },
  { codigo: 'BR-02', estado: 'mantencion', nota: 'Cambio de sellos: se recupera menos agua de la laguna.', alerta: 'atencion', desde: 10 },
  { codigo: 'RI-02', estado: 'detenido', nota: 'Detenido mientras se arma el nuevo módulo de la pila.', desde: 62 },
  { codigo: 'FI-02', estado: 'mantencion', nota: 'Cambio de telas. Los otros dos filtros alcanzan para lo que llega hoy.', desde: 7 },
]

const FLOTAS: Record<string, Equipo> = {
  'rajo-escondida': {
    codigo: 'CA',
    nombre: 'Camiones de extracción',
    corto: 'Camiones',
    sector: 'rajo-escondida',
    estado: 'operativo',
    criticidad: 'alta',
    disponibilidad: 0.88,
    flota: { total: 96, operativos: 87 },
  },
  'rajo-norte': {
    codigo: 'CA-A',
    nombre: 'Camiones autónomos',
    corto: 'Camiones autónomos',
    sector: 'rajo-norte',
    estado: 'operativo',
    criticidad: 'alta',
    disponibilidad: 0.92,
    flota: { total: 42, operativos: 39 },
  },
}

function kpi(def: DefKpi, cumplimientoCorte: number, azar: Flujo): Kpi {
  // el sector arrastra su tendencia: el que va bajo el plan suele haber venido un poco bajo
  const tendencia = (cumplimientoCorte - 1) * 0.45
  const meses: Mes[] = MESES.map((mes, i) => {
    const parcial = i === 11
    const dias = parcial ? CORTE.dia : DIAS[i]
    const plan = def.forma === 'acumulado' ? (def.plan * FACTOR_PLAN[i] * dias) / 30.4 : def.plan * FACTOR_PLAN[i]
    const f = parcial ? cumplimientoCorte : Math.min(1.07, Math.max(0.88, azar.normal(1 + tendencia, 0.022)))
    return { mes, plan, real: plan * f, parcial }
  })
  const dic = meses[11]
  const diasAnio = DIAS.slice(0, 11).reduce((a, b) => a + b, 0) + CORTE.dia
  const sumar = (k: 'plan' | 'real') =>
    def.forma === 'acumulado'
      ? meses.reduce((a, m) => a + m[k], 0)
      : meses.reduce((a, m, i) => a + m[k] * (i === 11 ? CORTE.dia : DIAS[i]), 0) / diasAnio
  return {
    ...def,
    meses,
    planMes: dic.plan,
    realMes: dic.real,
    cumplimiento: dic.real / dic.plan,
    estado: estadoDe(dic.real / dic.plan),
    planAnio: sumar('plan'),
    realAnio: sumar('real'),
  }
}

function equipos(sector: string, azar: Flujo): Equipo[] {
  const lista: Equipo[] = (EQUIPOS[sector] ?? []).map(([codigo, nombre, criticidad]) => {
    const n = NOVEDADES.find((x) => x.codigo === codigo)
    const estado = n?.estado ?? 'operativo'
    const base = estado === 'operativo' ? azar.normal(0.93, 0.02) : azar.normal(0.8, 0.04)
    return {
      codigo,
      nombre,
      corto: corto(codigo),
      sector,
      estado,
      criticidad,
      disponibilidad: Math.min(0.99, Math.max(0.6, base)),
      nota: n?.nota,
      desde: n?.desde,
    }
  })
  const flota = FLOTAS[sector]
  return flota ? [flota, ...lista] : lista
}

export function generarDistrito(semilla = 2026): Distrito {
  const sectores = SECTORES.map((def): SectorDemo => {
    const azar = new Flujo(semilla, def.id)
    const eq = equipos(def.id, azar)
    const alertas: Alerta[] = NOVEDADES.filter((n) => n.alerta && eq.some((e) => e.codigo === n.codigo)).map((n) => ({
      sector: def.id,
      gravedad: n.alerta!,
      texto: n.nota,
      equipo: n.codigo,
    }))
    return { def, kpi: kpi(def.kpi, def.cumplimientoCorte, azar), equipos: eq, alertas }
  })

  // El cobre fino del distrito: el concentrado de las dos plantas (según el mineral que tratan) y los cátodos.
  const por = (id: string) => sectores.find((s) => s.def.id === id)!.kpi
  const lc = por('los-colorados')
  const ls = por('laguna-seca')
  const sx = por('sxew')
  const base: DefKpi = { nombre: 'Cobre fino', unidad: 'kt', plan: 98, decimales: 1, forma: 'acumulado' }
  const cobre = kpi(base, 1, new Flujo(semilla, 'cobre'))
  cobre.meses = cobre.meses.map((m, i) => {
    const f = (k: Kpi) => k.meses[i].real / k.meses[i].plan
    const planta = (lc.plan * f(lc) + ls.plan * f(ls)) / (lc.plan + ls.plan)
    return { ...m, real: m.plan * (0.86 * planta + 0.14 * f(sx)) }
  })
  const dic = cobre.meses[11]
  Object.assign(cobre, {
    realMes: dic.real,
    cumplimiento: dic.real / dic.plan,
    estado: estadoDe(dic.real / dic.plan),
    realAnio: cobre.meses.reduce((a, m) => a + m.real, 0),
  })
  return { sectores, cobreFino: cobre }
}

export const DISTRITO = generarDistrito()

/** Todos los equipos, por su código. */
export const EQUIPO = new Map(DISTRITO.sectores.flatMap((s) => s.equipos.map((e) => [e.codigo, e] as const)))
