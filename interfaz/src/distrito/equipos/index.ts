// Todos los equipos detallados, por el prefijo de su código.
import type { EstadoEquipo } from '../demo'
import { barcaza, bombaDeAgua, ciclonesDeArena } from './agua'
import { chancador } from './chancador'
import { correa } from './correa'
import { espesadorDetallado } from './espesador'
import { columnas, flotacion } from './flotacion'
import { bulldozer, camionArmado, cargador, motoniveladora, pala, perforadora } from './mina'
import type { Modelo } from './modelo'
import { ciclones, molinoBolas, molinoSag } from './molienda'
import { apilador, electroobtencion, piscina, rectificador, riego, solventes } from './oxidos'
import { bodega, cargadorDeBarcos, desaladora, filtro, impulsion } from './puerto'
import { aguaPotable, electrogeno } from './servicios'

export { BAHIAS, EXCAVACION, LARGO_ZANJA } from './chancador'
export { barco } from './puerto'
export type { Modelo, Parte } from './modelo'

export interface Pedido {
  codigo: string
  /** El tipo, si no se deduce del código. */
  tipo?: string
  estado: EstadoEquipo
  /** Tiene un aviso, aunque siga operando. */
  aviso?: boolean
  /** Las celdas de una flotación: filas, cuántas por fila y su radio. */
  celdas?: [number, number, number]
  /** El radio de un espesador, si no es el de la mina. */
  radio?: number
  /** Un tramo de correa: su largo y cuánto sube. */
  tramo?: [number, number]
  /** La pala con un camión propio al lado (si no la visitan los de la ruta). */
  conCamion?: boolean
}

const HACER: Record<string, (p: Pedido) => Modelo> = {
  CH: (p) => chancador(p.codigo),
  CV: (p) => correa(p.codigo, p.estado, p.aviso, ...(p.tramo ?? [])),
  MS: (p) => molinoSag(p.codigo),
  MB: (p) => molinoBolas(p.codigo, p.estado),
  CI: (p) => ciclones(p.codigo),
  FL: (p) => flotacion(p.codigo, ...(p.celdas ?? [])),
  CO: (p) => columnas(p.codigo),
  ES: (p) => espesadorDetallado(p.codigo, true, p.radio),
  ER: (p) => espesadorDetallado(p.codigo, false),
  PA: (p) => pala(p.codigo, p.estado, p.conCamion ?? true),
  PE: (p) => perforadora(p.codigo, p.estado),
  CF: (p) => cargador(p.codigo, p.estado),
  BU: (p) => bulldozer(p.codigo, p.estado),
  MO: (p) => motoniveladora(p.codigo, p.estado),
  BR: (p) => bombaDeAgua(p.codigo, p.estado),
  BA: (p) => barcaza(p.codigo),
  CR: (p) => ciclonesDeArena(p.codigo),
  RI: (p) => riego(p.codigo, p.estado),
  AP: (p) => apilador(p.codigo),
  PS: (p) => piscina(p.codigo),
  SX: (p) => solventes(p.codigo),
  EW: (p) => electroobtencion(p.codigo),
  RC: (p) => rectificador(p.codigo),
  GE: (p) => electrogeno(p.codigo),
  PT: (p) => aguaPotable(p.codigo),
  FI: (p) => filtro(p.codigo, p.estado),
  BC: (p) => bodega(p.codigo),
  CB: (p) => cargadorDeBarcos(p.codigo, p.estado),
  DS: (p) => desaladora(p.codigo, p.estado),
  BI: (p) => impulsion(p.codigo, p.estado),
  CA: () => ({ grupo: camionArmado().grupo, partes: [], caja: { w: 15, h: 8, d: 10, y: 4 }, vista: { azimut: 35, altura: 18, distancia: 32 } }),
}

export function construirEquipo(p: Pedido): Modelo {
  return HACER[p.tipo ?? p.codigo.split('-')[0]](p)
}
