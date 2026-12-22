// El costo de mantención contra el presupuesto: por mes, por sector y por equipo.
import * as Plot from '@observablehq/plot'
import { X } from 'lucide-react'
import { useCallback, useMemo } from 'react'
import { Grafico } from '../componentes/Grafico'
import { CORTE, DISTRITO, EQUIPO } from '../distrito/demo'
import { NB, numero } from '../lib/formato'
import { color } from '../lib/tema'
import { cn } from '../lib/utiles'
import { costoDeSector, costosPorMes, DIA_CORTE, type Ot, OTS } from './datos'
import { Indicador, MESES, Titulo, useDetalle } from './piezas'

export function Costos({ ots: delArea }: { ots: Ot[] }) {
  const detalle = useDetalle('costos')
  const sector = DISTRITO.sectores.find((s) => s.def.id === detalle)
  const ots = useMemo(() => (sector ? OTS.filter((o) => o.sector === sector.def.id) : delArea), [sector, delArea])
  const meses = useMemo(() => costosPorMes(ots), [ots])
  const real = meses.reduce((a, m) => a + m.real, 0)
  const presupuesto = meses.reduce((a, m) => a + m.presupuesto, 0)
  const dic = meses[11]
  const porSector = useMemo(() => {
    const filas = DISTRITO.sectores.map((s) => ({ s, ...costoDeSector(s.def.id, delArea) })).filter((f) => f.real > 0)
    return filas.sort((a, b) => b.real - a.real)
  }, [delArea])
  /** Lo que cuesta cada equipo de lo que se mira, del más caro al más barato. */
  const porEquipo = useMemo(() => {
    const suma = new Map<string, { total: number; correctiva: number }>()
    for (const o of ots) {
      if (o.dia > DIA_CORTE) continue
      const e = suma.get(o.equipo) ?? { total: 0, correctiva: 0 }
      e.total += o.costo
      if (o.tipo === 'correctiva') e.correctiva += o.costo
      suma.set(o.equipo, e)
    }
    return [...suma].sort((a, b) => b[1].total - a[1].total).slice(0, 8)
  }, [ots])
  const peor = [...porSector].sort((a, b) => b.real / b.presupuesto - a.real / a.presupuesto)[0]
  const dibujar = useCallback(
    (ancho: number) => {
      const c = { dato: color('dato'), tinta: color('tinta'), tenue: color('tinta-tenue'), grilla: color('grilla'), eje: color('eje'), superficie: color('superficie') }
      const filas = meses.map((m) => ({ ...m, nombre: MESES[m.mes - 1].slice(0, 3) }))
      return Plot.plot({
        width: ancho,
        height: 260,
        marginLeft: 56,
        marginBottom: 28,
        style: { fontSize: '12px', fontFamily: 'inherit' },
        x: { label: null, padding: 0.3, domain: filas.map((f) => f.nombre) },
        y: { label: null, grid: true, ticks: 5, tickFormat: (d: number) => numero(d) },
        marks: [
          Plot.gridY({ stroke: c.grilla, strokeOpacity: 1, ticks: 5 }),
          Plot.ruleY([0], { stroke: c.eje }),
          Plot.barY(filas, { x: 'nombre', y: 'real', fill: c.dato, fillOpacity: (f: (typeof filas)[number]) => (f.parcial ? 0.45 : 0.9), rx: 2 }),
          Plot.tickY(filas, { x: 'nombre', y: 'presupuesto', stroke: c.tinta, strokeWidth: 2 }),
          Plot.tip(filas, Plot.pointerX({ x: 'nombre', y: 'real', title: (f: (typeof filas)[number]) => `${f.nombre}${f.parcial ? ' (a la fecha)' : ''}\nReal: $${numero(f.real)} MM\nPresupuesto: $${numero(f.presupuesto)} MM` })),
        ],
      })
    },
    [meses],
  )
  const desvio = real / presupuesto - 1
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Indicador
          titulo="Gasto del año contra presupuesto"
          valor={`$${numero(real / 1000, 1)}${NB}mil MM`}
          detalle={`${desvio >= 0 ? '+' : ''}${numero(desvio * 100, 1)} % sobre $${numero(presupuesto / 1000, 1)} mil MM`}
          tono={desvio > 0.02 ? 'mal' : desvio > 0 ? 'atencion' : 'bien'}
        />
        <Indicador
          titulo={`Diciembre al ${CORTE.dia}`}
          valor={`$${numero(dic.real)}${NB}MM`}
          detalle={`de $${numero(dic.presupuesto)} MM presupuestados a la fecha`}
          tono={dic.real > dic.presupuesto * 1.02 ? 'mal' : dic.real > dic.presupuesto ? 'atencion' : 'bien'}
        />
        {peor && (
          <Indicador
            titulo="Mayor desvío del año"
            valor={peor.s.def.corto}
            detalle={`${numero((peor.real / peor.presupuesto - 1) * 100, 1)} % sobre su presupuesto`}
            tono={peor.real > peor.presupuesto * 1.02 ? 'mal' : 'atencion'}
          />
        )}
      </div>
      <figure className="m-0 rounded-lg border bg-superficie sombra-suave p-4">
        <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-[14px] font-semibold">
            Costo de mantención por mes{sector && ` · ${sector.def.corto}`}
            {sector && (
              <a href="#costos" className="ml-2 inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[12px] font-normal text-tinta-suave hover:bg-hundida">
                <X className="size-3" aria-hidden />
                Ver todo
              </a>
            )}
          </span>
          <span className="text-[12px] text-tinta-tenue">millones de pesos · barra: real · raya: presupuesto · diciembre a la fecha</span>
        </figcaption>
        <Grafico dibujar={dibujar} etiqueta="Costo de mantención de cada mes de 2026, real y presupuesto" />
      </figure>
      <div className="overflow-x-auto rounded-lg border bg-superficie sombra-suave">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b text-left text-[11px] tracking-[0.06em] text-tinta-tenue uppercase">
              <th className="px-4 py-2 font-semibold">Sector</th>
              <th className="px-3 py-2 text-right font-semibold">Real</th>
              <th className="px-3 py-2 text-right font-semibold">Presupuesto</th>
              <th className="px-3 py-2 font-semibold">Desvío</th>
              <th className="px-4 py-2 font-semibold">Preventiva · correctiva · inspección</th>
            </tr>
          </thead>
          <tbody>
            {porSector.map((f) => {
              const d = f.real / f.presupuesto - 1
              const total = f.tipos.reduce((a, b) => a + b, 0)
              return (
                <tr key={f.s.def.id} className={cn('group cursor-pointer border-t hover:bg-hundida/60', f.s === sector && 'bg-acento-tinte/60')} onClick={() => (location.hash = f.s === sector ? '#costos' : `#costos/${f.s.def.id}`)}>
                  <td className="px-4 py-2 font-medium">
                    <a href={f.s === sector ? '#costos' : `#costos/${f.s.def.id}`} onClick={(e) => e.stopPropagation()} aria-current={f.s === sector || undefined} className="group-hover:underline">
                      {f.s.def.nombre}
                    </a>
                  </td>
                  <td className="cifras px-3 py-2 text-right">${numero(f.real)}</td>
                  <td className="cifras px-3 py-2 text-right text-tinta-suave">${numero(f.presupuesto)}</td>
                  <td className="px-3 py-2">
                    <span className="flex items-center gap-2">
                      <span className="relative h-2 w-24 rounded-full bg-hundida" aria-hidden>
                        <span className="absolute top-0 left-1/2 h-full w-px bg-tinta-tenue" />
                        <span
                          className={cn('absolute top-0 h-full rounded-full', d > 0 ? 'left-1/2 bg-falla' : 'right-1/2 bg-acento')}
                          style={{ width: `${Math.min(50, Math.abs(d) * 500)}%` }}
                        />
                      </span>
                      <span className={cn('cifras text-[12px] font-semibold', d > 0.02 ? 'text-falla' : d > 0 ? 'text-alerta' : 'text-acento-hondo')}>
                        {d >= 0 ? '+' : ''}
                        {numero(d * 100, 1)}
                        {NB}%
                      </span>
                    </span>
                  </td>
                  <td className="px-4 py-2">
                    <span className="flex h-2.5 w-full max-w-[16rem] overflow-hidden rounded-full" aria-label={`Preventiva ${numero((f.tipos[0] / total) * 100)} %`}>
                      <span className="bg-acento" style={{ width: `${(f.tipos[0] / total) * 100}%` }} />
                      <span className="bg-falla" style={{ width: `${(f.tipos[1] / total) * 100}%` }} />
                      <span className="bg-tinta-tenue/50" style={{ width: `${(f.tipos[2] / total) * 100}%` }} />
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="border-t px-4 py-2 text-[12px] text-tinta-tenue">Millones de pesos, del 1 de enero al corte. Toca un sector para ver sus meses y sus equipos.</p>
      </div>
      <section className="rounded-lg border bg-superficie p-4 text-[13.5px] sombra-suave">
        <Titulo sobre={sector?.def.corto}>Los equipos que más cuestan</Titulo>
        <ul className="grid gap-x-8 md:grid-cols-2">
          {porEquipo.map(([codigo, x]) => {
            const e = EQUIPO.get(codigo)!
            return (
              <li key={codigo}>
                <a href={`#distrito/${e.sector}/${codigo}`} className="group -mx-1.5 grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto] items-center gap-3 rounded-md px-1.5 py-1.5 hover:bg-hundida">
                  <span className="truncate font-medium group-hover:underline">{e.corto}</span>
                  <span className="flex h-2.5 overflow-hidden rounded-full bg-hundida" aria-hidden>
                    <span className="bg-acento" style={{ width: `${((x.total - x.correctiva) / porEquipo[0][1].total) * 100}%` }} />
                    <span className="bg-falla" style={{ width: `${(x.correctiva / porEquipo[0][1].total) * 100}%` }} />
                  </span>
                  <span className="cifras text-tinta-suave">
                    ${numero(x.total)}
                    {NB}MM
                  </span>
                </a>
              </li>
            )
          })}
        </ul>
        <p className="mt-2 text-[12px] text-tinta-tenue">En rojo, lo que se fue en reparaciones. Tocar un equipo lo abre en 3D.</p>
      </section>
    </div>
  )
}
