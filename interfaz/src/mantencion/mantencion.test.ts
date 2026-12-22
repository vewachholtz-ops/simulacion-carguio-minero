// La mantención: las órdenes, las personas y los costos cuadran entre sí y con los equipos del distrito.
import { describe, expect, it } from 'vitest'
import { DISTRITO, EQUIPO } from '../distrito/demo'
import { costoDeSector, costosPorMes, DIA_CORTE, diaDelAnio, diaSemana, fechaDe, MANTENCION_SECTOR, OTS, PERSONA, PERSONAS, resumenDia } from './datos'

describe('órdenes de trabajo', () => {
  it('cada una es de un equipo que existe y la hacen personas de su área', () => {
    expect(new Set(OTS.map((o) => o.codigo)).size).toBe(OTS.length)
    for (const o of OTS) {
      expect(EQUIPO.get(o.equipo)?.sector, o.codigo).toBe(o.sector)
      for (const p of [o.responsable, ...o.apoyo]) expect(PERSONA.get(p)?.area, o.codigo).toBe(o.area)
      expect(o.costo).toBeGreaterThan(0)
    }
  })

  it('no hay nada cerrado en el futuro ni vencido por venir', () => {
    for (const o of OTS) {
      if (o.dia > DIA_CORTE) expect(o.estado).toBe('programada')
      if (o.estado === 'vencida') expect(o.dia).toBeLessThan(DIA_CORTE)
    }
  })

  it('las novedades del corte tienen su orden', () => {
    for (const c of ['PA-03', 'PE-04', 'BU-02', 'MB-23', 'BR-02', 'FI-02']) expect(OTS.some((o) => o.equipo === c && o.dia === DIA_CORTE && o.estado === 'en-ejecucion'), c).toBe(true)
  })

  it('un día con órdenes vencidas se ve con problema y dice por qué', () => {
    const vencida = OTS.find((o) => o.estado === 'vencida')!
    const d = resumenDia(vencida.dia, OTS, 80)
    expect(d.clase).toBe('problema')
    expect(d.motivos.join(' ')).toContain('vencida')
  })
})

describe('fechas y personas', () => {
  it('el 20 de diciembre de 2026 es domingo', () => {
    expect(diaDelAnio(12, 20)).toBe(DIA_CORTE)
    expect(diaSemana(DIA_CORTE)).toBe(6)
    expect(fechaDe(DIA_CORTE)).toEqual({ mes: 12, dia: 20 })
  })

  it('todas las personas llevan DEMO en el nombre y tienen jefatura', () => {
    for (const p of PERSONAS) {
      expect(p.nombre).toMatch(/· DEMO$/)
      if (p.jefe) expect(PERSONA.get(p.jefe)?.area).toBe(p.area)
    }
  })
})

describe('costos', () => {
  it('los meses y los sectores suman lo mismo, en lo real y en el presupuesto', () => {
    const suma = (l: { real: number; presupuesto: number }[]) => [l.reduce((a, x) => a + x.real, 0), l.reduce((a, x) => a + x.presupuesto, 0)]
    const [real, presupuesto] = suma(costosPorMes(OTS))
    const [porSector, planSector] = suma(DISTRITO.sectores.map((s) => costoDeSector(s.def.id, OTS)))
    expect(real).toBeCloseTo(porSector, 4)
    expect(presupuesto).toBeCloseTo(planSector, 4)
    const [deUno] = suma(costosPorMes(OTS.filter((o) => o.sector === 'laguna-seca')))
    expect(deUno).toBeCloseTo(costoDeSector('laguna-seca', OTS).real, 4)
  })

  it('el resumen de cada sector cuenta sus equipos fuera de servicio', () => {
    for (const s of DISTRITO.sectores) {
      const m = MANTENCION_SECTOR.get(s.def.id)!
      expect(m.fallas + m.enMantencion + m.detenidos).toBe(s.equipos.filter((e) => e.estado !== 'operativo').length)
    }
  })
})
