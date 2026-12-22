// El gráfico de un indicador mes a mes: la barra es lo real y la raya, el plan. Diciembre va hasta el corte, más claro.
import * as Plot from '@observablehq/plot'
import { numero } from '../lib/formato'
import { color } from '../lib/tema'
import type { Kpi, Mes } from './demo'

/** `alTocar` recibe el mes (1 a 12) cuando se toca su barra. */
export function meses(ancho: number, k: Kpi, alTocar?: (mes: number) => void, alto = 112) {
  const c = {
    dato: color('dato'),
    tinta: color('tinta'),
    tenue: color('tinta-tenue'),
    grilla: color('grilla'),
    eje: color('eje'),
    superficie: color('superficie'),
  }
  const tope = Math.max(...k.meses.map((m) => Math.max(m.plan, m.real))) * 1.12
  const figura = Plot.plot({
    width: ancho,
    height: alto,
    marginLeft: 6,
    marginRight: 6,
    marginTop: 18,
    marginBottom: 20,
    style: { fontSize: '11px', fontFamily: 'inherit' },
    x: { label: null, padding: 0.28, tickSize: 0, domain: k.meses.map((m) => m.mes) },
    y: { axis: null, domain: [0, tope] },
    marks: [
      Plot.ruleY([0], { stroke: c.eje }),
      Plot.barY(k.meses, {
        x: 'mes',
        y: 'real',
        fill: c.dato,
        fillOpacity: (m: Mes) => (m.parcial ? 0.45 : 0.92),
        rx: 1.5,
        title: (m: Mes) => `${m.mes}${m.parcial ? ' (a la fecha)' : ''}: real ${numero(m.real, k.decimales)} ${k.unidad}, plan ${numero(m.plan, k.decimales)} ${k.unidad}`,
      }),
      Plot.tickY(k.meses, { x: 'mes', y: 'plan', stroke: c.tinta, strokeWidth: 1.6 }),
      // la cifra va sobre lo más alto de los dos: si no, la raya del plan la tacha
      Plot.text(k.meses, {
        x: 'mes',
        y: (m: Mes) => Math.max(m.real, m.plan),
        dy: -7,
        text: (m: Mes) => numero(m.real, k.decimales > 1 ? 2 : k.decimales === 1 ? 1 : 0),
        fill: c.tenue,
        fontSize: 9.5,
        stroke: c.superficie,
        strokeWidth: 3,
        paintOrder: 'stroke',
      }),
    ],
  })
  if (alTocar)
    figura.querySelectorAll<SVGRectElement>('g[aria-label="bar"] rect').forEach((r, i) => {
      r.style.cursor = 'pointer'
      r.addEventListener('click', () => alTocar(i + 1))
    })
  return figura
}
