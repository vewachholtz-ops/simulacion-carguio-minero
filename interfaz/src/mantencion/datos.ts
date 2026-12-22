// La mantención DEMO del distrito: las órdenes de trabajo (OT) de 2026 de cada equipo, las personas que las ejecutan
// con sus competencias, y el costo contra el presupuesto. Los equipos, sus códigos y sus novedades son los de DISTRITO:
// la falla de PA-03 o el cambio de revestimientos de MB-23 aparecen igual en el 3D, en el proceso y aquí.
import { CORTE, DISTRITO, type Equipo } from '../distrito/demo'
import { AREAS, type Area } from '../distrito/sectores'
import { Flujo } from '../modelo/azar'

export type TipoOt = 'preventiva' | 'correctiva' | 'inspeccion'
export type EstadoOt = 'cerrada' | 'en-ejecucion' | 'por-validar' | 'programada' | 'vencida'

export const TIPOS_OT: Record<TipoOt, string> = { preventiva: 'Preventiva', correctiva: 'Correctiva', inspeccion: 'Inspección' }
export const ESTADOS_OT: Record<EstadoOt, string> = {
  cerrada: 'Cerrada',
  'en-ejecucion': 'En ejecución',
  'por-validar': 'Por validar',
  programada: 'Programada',
  vencida: 'Vencida sin ejecutar',
}

export interface Ot {
  codigo: string
  equipo: string
  sector: string
  area: Area
  tipo: TipoOt
  estado: EstadoOt
  /** Día del año (1 = 1 de enero de 2026). */
  dia: number
  horas: number
  criticidad: 'alta' | 'media' | 'baja'
  descripcion: string
  /** La persona responsable (código). */
  responsable: string
  /** Quienes la acompañan en la cuadrilla. */
  apoyo: string[]
  /** Las OT de las novedades del corte: su cuadrilla no se reparte. */
  fija?: boolean
  /** En millones de pesos. */
  costo: number
}

export interface Competencia {
  nombre: string
  /** Día del año en que vence (puede ser después del corte). */
  vence: number
}

export interface Persona {
  codigo: string
  nombre: string
  cargo: string
  area: Area
  turno: 'A' | 'B' | 'C'
  jefe?: string
  competencias: Competencia[]
  /** Horas de OT asignadas en la semana del corte, y las que tiene disponibles. */
  carga: { asignadas: number; disponibles: number }
}

const DIAS_MES = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

export function diaDelAnio(mes: number, dia: number) {
  return DIAS_MES.slice(0, mes - 1).reduce((a, b) => a + b, 0) + dia
}

export const DIA_CORTE = diaDelAnio(12, CORTE.dia)

export function fechaDe(dia: number): { mes: number; dia: number } {
  let d = dia
  for (let m = 0; m < 12; m++) {
    if (d <= DIAS_MES[m]) return { mes: m + 1, dia: d }
    d -= DIAS_MES[m]
  }
  return { mes: 12, dia: 31 }
}

/** 0 = lunes. El 1 de enero de 2026 fue jueves. */
export const diaSemana = (dia: number) => (dia - 1 + 3) % 7

const TAREAS: Record<string, { preventiva: string[]; correctiva: string[]; inspeccion: string[] }> = {
  PA: {
    preventiva: ['Cambio de dientes del balde', 'Lubricación del círculo de giro', 'Mantención de 500 horas'],
    correctiva: ['Cambio de cable de levante', 'Reparación de motor de empuje'],
    inspeccion: ['Inspección estructural de la pluma'],
  },
  CF: { preventiva: ['Mantención de 250 horas'], correctiva: ['Cambio de neumático'], inspeccion: ['Inspección del sistema hidráulico'] },
  PE: { preventiva: ['Cambio de barras y tricono', 'Mantención de 500 horas'], correctiva: ['Reparación del compresor'], inspeccion: ['Inspección del mástil'] },
  BU: { preventiva: ['Cambio de cuchilla', 'Mantención de 250 horas'], correctiva: ['Reparación del tren de rodaje'], inspeccion: ['Inspección de orugas'] },
  MO: { preventiva: ['Cambio de cuchillas de hoja'], correctiva: ['Reparación del sistema de dirección'], inspeccion: ['Inspección general'] },
  CH: { preventiva: ['Cambio de corazas del manto', 'Lubricación del excéntrico'], correctiva: ['Reparación del sistema hidráulico'], inspeccion: ['Medición de abertura de descarga'] },
  CV: {
    preventiva: ['Cambio de polines de carga', 'Ajuste de tensión de la correa'],
    correctiva: ['Reparación de empalme', 'Alineamiento de la correa'],
    inspeccion: ['Inspección de rodillos y alineación', 'Termografía de motores'],
  },
  MS: { preventiva: ['Cambio de revestimientos', 'Cambio de aceite de descansos'], correctiva: ['Reparación del sistema de lubricación'], inspeccion: ['Inspección de pernos de revestimiento'] },
  MB: { preventiva: ['Cambio de revestimientos', 'Recarga de bolas'], correctiva: ['Cambio de piñón'], inspeccion: ['Análisis de vibraciones'] },
  CI: { preventiva: ['Cambio de ápex y vortex'], correctiva: ['Cambio de válvula de alimentación'], inspeccion: ['Medición de presión por ciclón'] },
  FL: { preventiva: ['Cambio de rotor y estator', 'Mantención de sopladores'], correctiva: ['Reparación de válvula de dardo'], inspeccion: ['Inspección de mecanismos'] },
  CO: { preventiva: ['Cambio de spargers'], correctiva: ['Reparación de válvula de cola'], inspeccion: ['Calibración de instrumentos'] },
  ES: { preventiva: ['Mantención del mecanismo de rastra'], correctiva: ['Reparación de bomba de descarga'], inspeccion: ['Medición de torque'] },
  ER: { preventiva: ['Mantención del mecanismo de rastra'], correctiva: ['Reparación de bomba de descarga'], inspeccion: ['Medición de torque'] },
  BR: { preventiva: ['Cambio de sellos', 'Mantención de motor'], correctiva: ['Cambio de impulsor'], inspeccion: ['Análisis de vibraciones'] },
  BA: { preventiva: ['Mantención de bombas de la barcaza'], correctiva: ['Reparación del anclaje'], inspeccion: ['Inspección de flotadores'] },
  CR: { preventiva: ['Cambio de ápex'], correctiva: ['Reparación de cañería de arenas'], inspeccion: ['Inspección del muro'] },
  RI: { preventiva: ['Cambio de goteros', 'Limpieza de filtros'], correctiva: ['Reparación de matriz de riego'], inspeccion: ['Medición de tasa de riego'] },
  AP: { preventiva: ['Mantención del apilador'], correctiva: ['Reparación del carro de traslación'], inspeccion: ['Inspección estructural'] },
  PS: { preventiva: ['Limpieza de la piscina'], correctiva: ['Reparación de geomembrana'], inspeccion: ['Detección de filtraciones'] },
  SX: { preventiva: ['Limpieza de decantadores'], correctiva: ['Reparación de agitador'], inspeccion: ['Control de arrastre orgánico'] },
  EW: { preventiva: ['Limpieza de celdas', 'Cambio de ánodos'], correctiva: ['Reparación de puente grúa'], inspeccion: ['Termografía de barras'] },
  RC: { preventiva: ['Mantención del rectificador'], correctiva: ['Cambio de tiristor'], inspeccion: ['Termografía'] },
  FI: { preventiva: ['Cambio de telas', 'Mantención de la unidad hidráulica'], correctiva: ['Cambio de cilindro de cierre'], inspeccion: ['Inspección de placas'] },
  BC: { preventiva: ['Mantención del carro repartidor', 'Limpieza de extractores'], correctiva: ['Reparación del portón'], inspeccion: ['Medición de polvo'] },
  CB: { preventiva: ['Lubricación de la corona de giro', 'Cambio de cables de la pluma'], correctiva: ['Reparación del tubo telescópico'], inspeccion: ['Inspección estructural de la pluma', 'Prueba de frenos'] },
  DS: { preventiva: ['Lavado de membranas', 'Cambio de filtros de cartucho'], correctiva: ['Cambio de bomba de alta presión'], inspeccion: ['Análisis de conductividad'] },
  BI: { preventiva: ['Cambio de sellos', 'Alineamiento de motores'], correctiva: ['Cambio de rodamientos'], inspeccion: ['Análisis de vibraciones'] },
  GE: { preventiva: ['Prueba de partida en carga'], correctiva: ['Reparación del alternador'], inspeccion: ['Inspección general'] },
  PT: { preventiva: ['Cambio de membranas'], correctiva: ['Reparación de bomba dosificadora'], inspeccion: ['Análisis de agua'] },
}

const NOMBRES = ['Camila', 'Javiera', 'Matías', 'Sebastián', 'Constanza', 'Diego', 'Fernanda', 'Benjamín', 'Catalina', 'Ignacio', 'Valentina', 'Tomás', 'Francisca', 'Nicolás', 'Daniela', 'Felipe', 'Antonia', 'Cristóbal', 'Josefa', 'Vicente', 'Martina', 'Joaquín', 'Isidora', 'Gonzalo', 'Paula', 'Rodrigo', 'Carolina', 'Andrés', 'Macarena', 'Pablo']
const APELLIDOS = ['Araya', 'Rojas', 'Muñoz', 'Contreras', 'Torres', 'Castillo', 'Pizarro', 'Tapia', 'Cortés', 'Flores', 'Alvarado', 'Vega', 'Zamora', 'Carrasco', 'Ossandón', 'Aguilera', 'Valdés', 'Herrera', 'Sepúlveda', 'Lagos', 'Olivares', 'Fuentes', 'Navarro', 'Campos']

const COMPETENCIAS = ['Bloqueo y etiquetado', 'Trabajo en altura', 'Espacios confinados', 'Izaje de cargas', 'Alta tensión', 'Primeros auxilios']

const ESTRUCTURA: Record<Area, { jefe: string; cargos: [string, number][] }> = {
  mina: { jefe: 'Jefe de mantención mina', cargos: [['Supervisor de turno', 3], ['Mecánico', 9], ['Eléctrico', 4], ['Planificador', 1]] },
  concentradoras: { jefe: 'Jefe de mantención planta', cargos: [['Supervisor de turno', 3], ['Mecánico', 6], ['Eléctrico', 3], ['Instrumentista', 2], ['Planificador', 1]] },
  oxidos: { jefe: 'Jefe de mantención óxidos', cargos: [['Supervisor de turno', 2], ['Mecánico', 3], ['Eléctrico', 2], ['Instrumentista', 1]] },
  puerto: { jefe: 'Jefe de mantención puerto', cargos: [['Supervisor de turno', 2], ['Mecánico', 3], ['Eléctrico', 2], ['Instrumentista', 1]] },
  servicios: { jefe: 'Jefe de servicios', cargos: [['Técnico de servicios', 2]] },
}

const COSTO_BASE: Record<string, number> = { PA: 95, CF: 30, PE: 28, BU: 22, MO: 12, CH: 70, CV: 26, MS: 120, MB: 75, CI: 14, FL: 30, CO: 16, ES: 18, ER: 18, BR: 16, BA: 10, CR: 9, RI: 8, AP: 24, PS: 7, SX: 20, EW: 32, RC: 15, GE: 6, PT: 5, CA: 0, FI: 24, BC: 9, CB: 34, DS: 38, BI: 26 }

function personas(): Persona[] {
  const azar = new Flujo(2026, 'personas')
  const usados = new Set<string>()
  const nombre = () => {
    for (;;) {
      const n = `${NOMBRES[Math.floor(azar.uniforme() * NOMBRES.length)]} ${APELLIDOS[Math.floor(azar.uniforme() * APELLIDOS.length)]}`
      if (!usados.has(n)) {
        usados.add(n)
        return `${n} · DEMO`
      }
    }
  }
  const lista: Persona[] = []
  let k = 1
  for (const { id: area } of AREAS) {
    const e = ESTRUCTURA[area]
    const jefe: Persona = { codigo: `P-${String(k++).padStart(3, '0')}`, nombre: nombre(), cargo: e.jefe, area, turno: 'A', competencias: [], carga: { asignadas: 0, disponibles: 45 } }
    lista.push(jefe)
    for (const [cargo, n] of e.cargos)
      for (let i = 0; i < n; i++)
        lista.push({
          codigo: `P-${String(k++).padStart(3, '0')}`,
          nombre: nombre(),
          cargo,
          area,
          turno: (['A', 'B', 'C'] as const)[i % 3],
          jefe: jefe.codigo,
          competencias: [],
          carga: { asignadas: 0, disponibles: cargo === 'Planificador' ? 45 : 42 },
        })
  }
  for (const p of lista) {
    const cuantas = p.cargo.startsWith('Jefe') ? 3 : 3 + Math.floor(azar.uniforme() * 3)
    // barajar con el mismo azar en cualquier navegador (Fisher-Yates)
    const mazo = [...COMPETENCIAS]
    for (let i = mazo.length - 1; i > 0; i--) {
      const j = Math.floor(azar.uniforme() * (i + 1))
      ;[mazo[i], mazo[j]] = [mazo[j], mazo[i]]
    }
    const elegidas = mazo.slice(0, cuantas)
    // la mayoría vigentes; algunas por vencer en enero y unas pocas ya vencidas
    p.competencias = elegidas.map((nombre) => {
      const u = azar.uniforme()
      const vence = u < 0.06 ? DIA_CORTE - 3 - Math.floor(azar.uniforme() * 20) : u < 0.16 ? DIA_CORTE + 5 + Math.floor(azar.uniforme() * 25) : DIA_CORTE + 40 + Math.floor(azar.uniforme() * 600)
      return { nombre, vence }
    })
  }
  return lista
}

function ordenes(equipos: Equipo[], gente: Persona[]): Ot[] {
  const azar = new Flujo(2026, 'ordenes')
  const lista: Ot[] = []
  const turno = new Map<Area, number>()
  const areaDe = new Map(DISTRITO.sectores.map((s) => [s.def.id, s.def.area]))
  for (const e of equipos) {
    if (e.flota) continue
    const prefijo = e.codigo.split('-')[0]
    const tareas = TAREAS[prefijo]
    if (!tareas) continue
    const area = areaDe.get(e.sector)!
    const tecnicos = gente.filter((p) => p.area === area && !p.cargo.startsWith('Jefe') && p.cargo !== 'Planificador')
    // la cuadrilla: el responsable y uno o dos de apoyo, por turnos para repartir la carga
    const cuadrilla = () => {
      const k = (turno.get(area) ?? 0) + 1
      turno.set(area, k)
      const n = tecnicos.length
      const extra = 1 + (k % 2)
      return { responsable: tecnicos[k % n]?.codigo ?? gente[0].codigo, apoyo: Array.from({ length: extra }, (_, i) => tecnicos[(k + 3 + i * 5) % n].codigo) }
    }
    const base = COSTO_BASE[prefijo] ?? 10
    // los servicios del campamento tienen rondas frecuentes
    const porMes = e.sector === 'campamento' ? 7 : e.criticidad === 'alta' ? 3 : e.criticidad === 'media' ? 2 : 1
    for (let mes = 1; mes <= 12; mes++) {
      const n = porMes + (azar.uniforme() < 0.35 ? 1 : 0)
      for (let i = 0; i < n; i++) {
        const dia = diaDelAnio(mes, 1 + Math.floor(azar.uniforme() * DIAS_MES[mes - 1]))
        const u = azar.uniforme()
        const tipo: TipoOt = u < 0.62 ? 'preventiva' : u < 0.91 ? 'inspeccion' : 'correctiva'
        const opciones = tareas[tipo]
        const horas = tipo === 'inspeccion' ? 2 + Math.round(azar.uniforme() * 4) : tipo === 'preventiva' ? 4 + Math.round(azar.uniforme() * 12) : 6 + Math.round(azar.uniforme() * 18)
        let estado: EstadoOt
        if (dia > DIA_CORTE) estado = 'programada'
        else if (dia === DIA_CORTE) estado = azar.uniforme() < 0.5 ? 'en-ejecucion' : 'programada'
        else if (dia > DIA_CORTE - 4 && azar.uniforme() < 0.45) estado = 'por-validar'
        // las vencidas son recientes: las del último mes que no se alcanzaron a hacer
        else if (dia > DIA_CORTE - 30 && azar.uniforme() < 0.06) estado = 'vencida'
        else estado = 'cerrada'
        lista.push({
          codigo: '',
          equipo: e.codigo,
          sector: e.sector,
          area,
          tipo,
          estado,
          dia,
          horas,
          criticidad: tipo === 'correctiva' && e.criticidad === 'alta' ? 'alta' : e.criticidad === 'baja' ? 'baja' : azar.uniforme() < 0.25 ? 'alta' : 'media',
          descripcion: opciones[Math.floor(azar.uniforme() * opciones.length)],
          ...cuadrilla(),
          costo: Math.round(base * (tipo === 'correctiva' ? 1.6 : tipo === 'inspeccion' ? 0.25 : 1) * (0.6 + azar.uniforme() * 0.8) * horas) / 10,
        })
      }
    }
  }
  // las novedades del corte, con su OT: la falla y las mantenciones en curso
  const novedad = (equipo: string, tipo: TipoOt, estado: EstadoOt, horas: number, descripcion: string, criticidad: Ot['criticidad']) => {
    const e = equipos.find((x) => x.codigo === equipo)!
    const area = areaDe.get(e.sector)!
    lista.push({
      codigo: '',
      equipo,
      sector: e.sector,
      area,
      tipo,
      estado,
      dia: DIA_CORTE,
      horas,
      criticidad,
      descripcion,
      responsable: gente.find((p) => p.area === area && p.cargo === 'Mecánico')!.codigo,
      apoyo: gente.filter((p) => p.area === area && (p.cargo === 'Eléctrico' || p.cargo === 'Mecánico')).slice(1, 3).map((p) => p.codigo),
      fija: true,
      costo: Math.round((COSTO_BASE[equipo.split('-')[0]] ?? 10) * horas * 1.8) / 10,
    })
  }
  novedad('PA-03', 'correctiva', 'en-ejecucion', 18, 'Reparación del sistema de levante', 'alta')
  novedad('PE-04', 'preventiva', 'en-ejecucion', 10, 'Mantención de 500 horas', 'media')
  novedad('BU-02', 'preventiva', 'en-ejecucion', 6, 'Cambio de cuchilla', 'media')
  novedad('MB-23', 'preventiva', 'en-ejecucion', 36, 'Cambio de revestimientos', 'alta')
  novedad('BR-02', 'correctiva', 'en-ejecucion', 8, 'Cambio de sellos', 'alta')
  novedad('FI-02', 'preventiva', 'en-ejecucion', 9, 'Cambio de telas', 'alta')
  novedad('CV-03', 'correctiva', 'programada', 10, 'Cambio de polines y alineamiento de la correa', 'alta')
  lista.sort((a, b) => a.dia - b.dia || a.equipo.localeCompare(b.equipo))
  lista.forEach((o, i) => (o.codigo = `OT-DEMO-${String(i + 1).padStart(4, '0')}`))
  return lista
}

/** Las cuadrillas de la semana del corte (lunes a domingo): primero las de las novedades, después cada OT a los técnicos
 * de su área con menos horas, como responsable o de apoyo. Así queda la carga de cada persona. */
function cargar(gente: Persona[], ots: Ot[]) {
  const lunes = DIA_CORTE - diaSemana(DIA_CORTE)
  const semana = ots.filter((o) => o.dia >= lunes && o.dia <= lunes + 6)
  const sumar = (o: Ot) => {
    for (const codigo of [o.responsable, ...o.apoyo]) {
      const p = gente.find((x) => x.codigo === codigo)
      if (p) p.carga.asignadas += o.horas
    }
  }
  semana.filter((o) => o.fija).forEach(sumar)
  for (const o of semana.filter((x) => !x.fija)) {
    const libres = gente
      .filter((p) => p.area === o.area && !p.cargo.startsWith('Jefe') && p.cargo !== 'Planificador')
      .sort((a, b) => a.carga.asignadas / a.carga.disponibles - b.carga.asignadas / b.carga.disponibles || a.codigo.localeCompare(b.codigo))
    const [responsable, ...resto] = libres
    if (!responsable) continue
    o.responsable = responsable.codigo
    o.apoyo = resto.slice(0, o.horas >= 16 ? 2 : o.horas >= 6 ? 1 : 0).map((p) => p.codigo)
    sumar(o)
  }
}

const EQUIPOS = DISTRITO.sectores.flatMap((s) => s.equipos)
export const PERSONAS = personas()
/** Cada persona, por su código. */
export const PERSONA = new Map(PERSONAS.map((p) => [p.codigo, p]))
export const OTS = ordenes(EQUIPOS, PERSONAS)
cargar(PERSONAS, OTS)

export interface Dia {
  dia: number
  ots: Ot[]
  horas: number
  /** Lo que pinta el día en el calendario. */
  clase: 'problema' | 'atencion' | 'trabajo' | 'libre'
  /** Por qué se ve así, en palabras. */
  motivos: string[]
}

/** Cómo se ve un día: con problema (OT vencidas o una falla grande), con atención (por validar, críticas abiertas o
 * mucho más trabajo que lo normal), con trabajo, o sin OT. `horasNormales` es el promedio diario del grupo mirado. */
export function resumenDia(dia: number, ots: Ot[], horasNormales: number): Dia {
  const delDia = ots.filter((o) => o.dia === dia)
  const horas = delDia.reduce((a, o) => a + o.horas, 0)
  const motivos: string[] = []
  const vencidas = delDia.filter((o) => o.estado === 'vencida').length
  const fallas = delDia.filter((o) => o.tipo === 'correctiva' && o.criticidad === 'alta' && o.horas >= 18).length
  const porValidar = delDia.filter((o) => o.estado === 'por-validar').length
  const criticas = delDia.filter((o) => o.criticidad === 'alta' && o.estado !== 'cerrada').length
  if (vencidas) motivos.push(`${vencidas} OT ${vencidas === 1 ? 'vencida' : 'vencidas'} sin ejecutar`)
  if (fallas) motivos.push(`${fallas} ${fallas === 1 ? 'falla con reparación larga' : 'fallas con reparación larga'} (18 h o más)`)
  if (porValidar) motivos.push(`${porValidar} OT por validar`)
  if (criticas && !fallas) motivos.push(`${criticas} OT de criticidad alta abiertas`)
  const cargado = horas >= horasNormales * 1.7 && horas > 0
  if (cargado) motivos.push(`${horas} h de trabajo, bastante más que un día normal (${Math.round(horasNormales)} h)`)
  const clase = vencidas || fallas ? 'problema' : porValidar || criticas || cargado ? 'atencion' : delDia.length ? 'trabajo' : 'libre'
  if (clase === 'trabajo') motivos.push(`${delDia.length} OT, ${horas} h, sin problemas`)
  if (clase === 'libre') motivos.push('Sin OT este día')
  return { dia, ots: delDia, horas, clase, motivos }
}

/** El costo de un sector del 1 de enero al corte, y su presupuesto (DEMO): los que van bajo el plan gastan de más en correctivas. */
export function costoDeSector(sector: string, ots: Ot[]) {
  const def = DISTRITO.sectores.find((s) => s.def.id === sector)!.def
  const del = ots.filter((o) => o.sector === sector && o.dia <= DIA_CORTE)
  const real = del.reduce((a, o) => a + o.costo, 0)
  const tipos = (['preventiva', 'correctiva', 'inspeccion'] as const).map((t) => del.filter((o) => o.tipo === t).reduce((a, o) => a + o.costo, 0))
  return { real, presupuesto: real / (1 + (1 - def.cumplimientoCorte) * 1.1 - 0.015), tipos }
}

export interface ResumenMantencion {
  fallas: number
  enMantencion: number
  detenidos: number
  vencidas: number
  porValidar: number
  /** Órdenes sin cerrar hasta el corte. */
  abiertas: number
  real: number
  presupuesto: number
}

/** Cómo va la mantención de cada sector al corte: lo que muestra el 3D en modo mantención. */
export const MANTENCION_SECTOR = new Map(
  DISTRITO.sectores.map((s): [string, ResumenMantencion] => {
    const ots = OTS.filter((o) => o.sector === s.def.id && o.dia <= DIA_CORTE)
    const en = (e: Equipo['estado']) => s.equipos.filter((q) => q.estado === e).length
    const estado = (e: EstadoOt) => ots.filter((o) => o.estado === e).length
    return [
      s.def.id,
      {
        fallas: en('falla'),
        enMantencion: en('mantencion'),
        detenidos: en('detenido'),
        vencidas: estado('vencida'),
        porValidar: estado('por-validar'),
        abiertas: ots.filter((o) => o.estado !== 'cerrada').length,
        ...costoDeSector(s.def.id, OTS),
      },
    ]
  }),
)

/** El costo de mantención por mes: lo real (OT cerradas y en curso) y el presupuesto, en millones de pesos. El presupuesto de
 * cada sector se reparte en los meses, así que las dos miradas suman lo mismo. */
export function costosPorMes(ots: Ot[]) {
  const meses = Array.from({ length: 12 }, (_, i) => ({ mes: i + 1, real: 0, presupuesto: 0, parcial: i === 11 }))
  for (const sector of new Set(ots.map((o) => o.sector))) {
    const azar = new Flujo(2026, `presupuesto-${sector}`)
    const real = Array.from({ length: 12 }, () => 0)
    for (const o of ots) if (o.sector === sector && o.dia <= DIA_CORTE) real[fechaDe(o.dia).mes - 1] += o.costo
    const medio = real.reduce((a, b) => a + b, 0) / 12
    // el presupuesto se hizo sin saber qué iba a fallar: sigue al gasto, pero más parejo
    const peso = real.map((v) => (0.72 * v + 0.28 * medio) * (0.95 + azar.uniforme() * 0.1))
    const total = peso.reduce((a, b) => a + b, 0) || 1
    const { presupuesto } = costoDeSector(sector, ots)
    meses.forEach((m, i) => {
      m.real += real[i]
      m.presupuesto += (presupuesto * peso[i]) / total
    })
  }
  return meses
}
