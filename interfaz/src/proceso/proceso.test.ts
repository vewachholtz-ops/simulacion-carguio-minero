// El proceso: los planos usan los mismos equipos que el 3D, cada flujo llega a alguna parte, y la línea de tiempo cuenta la
// misma historia que las novedades.
import { describe, expect, it } from 'vitest'
import { EQUIPO, NOVEDADES } from '../distrito/demo'
import { CAUSAS, CORRIENTES, desdeHora, equipoEn, ETAPA, ETAPA_DE, ETAPAS_PROCESO, HORA_CORTE, lectura, momento, TRAMOS } from './datos'
import { camino, MEDIDA, PLANO_DE, PLANOS, type Punto } from './planos'

describe('etapas y variables', () => {
  it('cada tramo une dos etapas y cada equipo está en una sola', () => {
    for (const t of TRAMOS) {
      expect(ETAPA.has(t.desde)).toBe(true)
      expect(ETAPA.has(t.hasta)).toBe(true)
    }
    const codigos = ETAPAS_PROCESO.flatMap((e) => e.equipos.map((q) => q.codigo))
    expect(new Set(codigos).size).toBe(codigos.length)
    // solo quedan fuera los servicios del campamento
    expect([...EQUIPO.keys()].filter((c) => !ETAPA_DE.has(c)).sort()).toEqual(['GE-01', 'PT-01'])
  })

  it('cada variable trae 168 horas, y la última es la del corte', () => {
    for (const v of ETAPAS_PROCESO.flatMap((e) => e.variables)) {
      expect(v.serie).toHaveLength(HORA_CORTE + 1)
      expect(lectura(v, HORA_CORTE)).toEqual({ valor: v.valor, estado: v.estado })
      expect(v.serie.every(Number.isFinite)).toBe(true)
    }
  })

  it('lo que está fuera de rango al corte tiene una causa, y se desvía recién cuando ella empieza', () => {
    for (const v of ETAPAS_PROCESO.flatMap((e) => e.variables)) {
      if (v.estado !== 'fuera') continue
      const causa = CAUSAS.find((c) => c.codigo === v.causa)
      expect(causa, v.nombre).toBeDefined()
      const antes = v.serie.slice(0, Math.floor(desdeHora(v.causa!)))
      const fuera = antes.filter((x) => x < v.rango[0] || x > v.rango[1]).length
      expect(fuera / antes.length, v.nombre).toBeLessThan(0.05)
    }
  })

  it('en una hora cualquiera sin novedades, casi todo está en su rango', () => {
    for (const v of ETAPAS_PROCESO.flatMap((e) => e.variables)) {
      const antes = v.serie.slice(0, Math.min(HORA_CORTE, Math.floor(v.causa ? desdeHora(v.causa) : HORA_CORTE)))
      expect(antes.filter((x) => x < v.rango[0] || x > v.rango[1]).length / antes.length, v.nombre).toBeLessThan(0.05)
    }
  })

  it('cada causa es una novedad, y sus efectos apuntan a variables que la nombran', () => {
    for (const c of CAUSAS) {
      expect(NOVEDADES.some((n) => n.codigo === c.codigo)).toBe(true)
      for (const [etapa, i] of c.efectos) expect(ETAPA.get(etapa)?.variables[i]?.causa, `${c.codigo} en ${etapa}`).toBe(c.codigo)
    }
  })
})

describe('línea de tiempo', () => {
  it('termina el domingo 20 a las 20:00 y parte siete días antes', () => {
    expect(momento(HORA_CORTE)).toEqual({ dia: 20, semana: 'dom', hora: '20:00' })
    expect(momento(HORA_CORTE - 20)).toEqual({ dia: 20, semana: 'dom', hora: '00:00' })
    expect(momento(0)).toEqual({ dia: 13, semana: 'dom', hora: '21:00' })
  })

  it('un equipo está bien hasta que empieza su novedad', () => {
    for (const n of NOVEDADES) {
      const e = EQUIPO.get(n.codigo)!
      expect(equipoEn(e, HORA_CORTE)).toEqual({ estado: n.estado, nota: n.nota })
      expect(equipoEn(e, Math.floor(desdeHora(n.codigo)) - 1)).toEqual({ estado: 'operativo' })
    }
    expect(equipoEn(EQUIPO.get('CH-01')!, 3).estado).toBe('operativo')
  })
})

describe('planos por área', () => {
  it('cada equipo del proceso sale en un solo plano, el de su área', () => {
    const codigos = PLANOS.flatMap((p) => p.nodos.flatMap((n) => (n.codigo ? [n.codigo] : [])))
    expect(new Set(codigos).size).toBe(codigos.length)
    for (const c of codigos) expect(EQUIPO.has(c), c).toBe(true)
    expect([...ETAPA_DE.keys()].filter((c) => !PLANO_DE.has(c))).toEqual([])
  })

  it('los flujos unen piezas que existen y las lecturas, variables que existen', () => {
    for (const p of PLANOS) {
      const ids = p.nodos.map((n) => n.id)
      expect(new Set(ids).size, p.area).toBe(ids.length)
      for (const f of p.flujos) {
        expect(ids, `${p.area}: ${f.de}`).toContain(f.de)
        expect(ids, `${p.area}: ${f.a}`).toContain(f.a)
        expect(CORRIENTES[f.c]).toBeDefined()
      }
      for (const n of p.nodos) if (n.lee) expect(ETAPA.get(n.lee[0])?.variables[n.lee[1]], `${p.area}: ${n.id}`).toBeDefined()
    }
  })

  it('nada se sale del dibujo ni queda montado sobre otra pieza', () => {
    for (const p of PLANOS) {
      const cajas = p.nodos.filter((n) => n.pieza !== 'puerta').map((n) => ({ n, m: MEDIDA[n.pieza].map((v) => v * (n.escala ?? 1)) }))
      for (const { n, m } of cajas) {
        expect(n.x - m[0], n.id).toBeGreaterThanOrEqual(0)
        expect(n.x + m[0], n.id).toBeLessThanOrEqual(1240)
        expect(n.y - m[1], n.id).toBeGreaterThanOrEqual(0)
        expect(n.y + m[1] + (n.lee ? 30 : 15), n.id).toBeLessThanOrEqual(p.alto)
      }
      cajas.forEach((a, i) =>
        cajas.slice(i + 1).forEach((b) => {
          const montadas = Math.abs(a.n.x - b.n.x) < a.m[0] + b.m[0] && Math.abs(a.n.y - b.n.y) < a.m[1] + b.m[1]
          expect(montadas, `${p.area}: ${a.n.id} y ${b.n.id}`).toBe(false)
        }),
      )
    }
  })

  /** Los tramos rectos de cada flujo de un plano. */
  const tramos = (p: (typeof PLANOS)[number]) => {
    const nodo = new Map(p.nodos.map((n) => [n.id, n]))
    return p.flujos.map((f) => {
      const puntos = camino(f, nodo.get(f.de)!, nodo.get(f.a)!)
      return { f, rectas: puntos.slice(1).map((b, i): [Punto, Punto] => [puntos[i], b]) }
    })
  }

  it('ninguna cañería pasa por encima de un nombre ni de su lectura', () => {
    for (const p of PLANOS) {
      const nombres = p.nodos
        .filter((n) => n.pieza !== 'puerta')
        .map((n) => {
          const [mx, my] = MEDIDA[n.pieza].map((v) => v * (n.escala ?? 1))
          const texto = (n.codigo ? EQUIPO.get(n.codigo)!.corto.replace('Perforadora', 'Perf.') : n.texto) ?? ''
          const letra = mx < 32 ? 11 : 12.5
          const medio = texto.length * letra * 0.27
          const base = n.y + (n.arriba ? -my - 7 : my + 14)
          return { id: n.id, x: [n.x - medio, n.x + medio], y: [base - letra * 0.75, base + (n.lee && !n.arriba ? 17 : 2)] }
        })
      for (const { f, rectas } of tramos(p))
        for (const [a, b] of rectas)
          for (const r of nombres) {
            const cruza = Math.min(a[0], b[0]) < r.x[1] && Math.max(a[0], b[0]) > r.x[0] && Math.min(a[1], b[1]) < r.y[1] && Math.max(a[1], b[1]) > r.y[0]
            expect(cruza, `${p.area}: ${f.de} → ${f.a} sobre ${r.id}`).toBe(false)
          }
    }
  })

  it('lo que se separa o se junta lo hace sobre otra cañería de lo mismo', () => {
    for (const p of PLANOS) {
      const todos = tramos(p)
      for (const { f } of todos)
        for (const q of [f.desde, f.hasta]) {
          if (!q) continue
          const sobre = todos.some(
            (o) => o.f !== f && o.f.c === f.c && o.rectas.some(([a, b]) => Math.abs(Math.hypot(q[0] - a[0], q[1] - a[1]) + Math.hypot(b[0] - q[0], b[1] - q[1]) - Math.hypot(b[0] - a[0], b[1] - a[1])) < 0.01),
          )
          expect(sobre, `${p.area}: ${f.de} → ${f.a} en ${q}`).toBe(true)
        }
    }
  })
})
