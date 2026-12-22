// La ficha del sector elegido: qué se hace ahí, cómo va el mes contra el plan (o su mantención), las novedades y sus equipos.
// Cada equipo se puede tocar para ir a verlo de cerca.
import { ArrowRight, ChevronRight, TriangleAlert, X } from 'lucide-react'
import { NB, numero, pct } from '../lib/formato'
import { cn } from '../lib/utiles'
import { MANTENCION_SECTOR } from '../mantencion/datos'
import { CORTE, type Equipo, ESTADOS_EQUIPO, type SectorDemo } from './demo'
import { AREAS } from './sectores'
import { COLOR_EQUIPO, PastillaEstado, Punto, valor } from './ui'

export function Ficha({ s, modo, alCerrar, alElegirEquipo, className }: { s: SectorDemo; modo: 'produccion' | 'mantencion'; alCerrar: () => void; alElegirEquipo: (codigo: string) => void; className?: string }) {
  const k = s.kpi
  const area = AREAS.find((a) => a.id === s.def.area)?.nombre
  const esRajo = s.def.id.startsWith('rajo')
  // los que tienen algo, primero
  const orden = (e: Equipo) => (e.estado === 'falla' ? 0 : e.estado !== 'operativo' ? 1 : e.nota ? 2 : 3)
  const equipos = [...s.equipos].sort((a, b) => orden(a) - orden(b))
  return (
    <aside aria-label={`Ficha de ${s.def.nombre}`} className={cn('flex flex-col overflow-hidden rounded-lg border bg-superficie/97 shadow-[0_8px_30px_rgb(0_0_0/0.12)] backdrop-blur', className)}>
      <div className="flex items-start gap-3 border-b px-4 pt-3.5 pb-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold tracking-[0.08em] text-tinta-tenue uppercase">{area}</p>
          <h3 className="ancha text-[17px] leading-tight font-bold">{s.def.nombre}</h3>
        </div>
        <button type="button" onClick={alCerrar} className="-mr-1.5 inline-flex size-8 items-center justify-center rounded-md text-tinta-tenue hover:bg-hundida hover:text-tinta" aria-label="Cerrar la ficha">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3.5 text-[13.5px]">
        <p className="leading-relaxed text-tinta-suave">{s.def.descripcion}</p>

        {modo === 'produccion' ? (
          <div className="rounded-md border bg-fondo/60 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-tinta-suave">
                {k.nombre} · diciembre al{NB}
                {CORTE.dia}
              </span>
              <PastillaEstado estado={k.estado} />
            </div>
            <p className="mt-1.5 flex items-baseline gap-2">
              <span className="ancha cifras text-[24px] leading-none font-bold">{valor(k, k.realMes)}</span>
              <span className="cifras text-tinta-tenue">de {valor(k, k.planMes)}</span>
            </p>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-hundida" aria-hidden>
              <div className="h-full rounded-full" style={{ width: `${Math.min(100, k.cumplimiento * 100)}%`, background: `var(--${k.estado === 'en-plan' ? 'acento' : k.estado === 'atencion' ? 'alerta' : 'falla'})` }} />
            </div>
            <p className="mt-1.5 text-[12px] text-tinta-tenue">
              {pct(k.cumplimiento, 1)} del plan{k.forma === 'promedio' ? ' (promedio diario)' : ''} · año: {pct(k.realAnio / k.planAnio, 1)}
            </p>
          </div>
        ) : (
          <Mantencion sector={s.def.id} />
        )}

        {s.alertas.length > 0 && (
          <div>
            <h4 className="mb-1.5 text-[12px] font-semibold tracking-[0.06em] text-tinta-tenue uppercase">Novedades</h4>
            <ul className="space-y-1.5">
              {s.alertas.map((a) => {
                const e = s.equipos.find((q) => q.codigo === a.equipo)
                return (
                  <li key={a.texto}>
                    <button
                      type="button"
                      onClick={() => a.equipo && alElegirEquipo(a.equipo)}
                      className={cn('group flex w-full gap-2 rounded-md border border-transparent px-2.5 py-2 text-left leading-snug', a.gravedad === 'falla' ? 'bg-falla-tinte hover:border-falla/50' : 'bg-alerta-tinte hover:border-alerta/50')}
                    >
                      <TriangleAlert className={cn('mt-0.5 size-3.5 shrink-0', a.gravedad === 'falla' ? 'text-falla' : 'text-alerta')} aria-hidden />
                      <span className="flex-1">
                        <strong className="font-semibold">{e?.corto}.</strong> {a.texto}
                      </span>
                      <ChevronRight className="mt-0.5 size-4 shrink-0 text-tinta-tenue group-hover:text-tinta" aria-hidden />
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        <div>
          <h4 className="mb-1 flex items-baseline justify-between text-[12px] font-semibold tracking-[0.06em] text-tinta-tenue uppercase">
            Equipos
            <span className="text-[11.5px] font-normal tracking-normal normal-case">toca uno para verlo de cerca</span>
          </h4>
          <ul className="-mx-2">
            {equipos.map((e) => (
              <li key={e.codigo}>
                <button type="button" onClick={() => alElegirEquipo(e.codigo)} title={e.nota} className="group flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-hundida">
                  <Punto color={COLOR_EQUIPO[e.estado]} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate leading-tight font-medium">
                      {e.corto}
                      {e.flota && (
                        <span className="font-normal text-tinta-tenue">
                          {' '}
                          · {e.flota.operativos} de {e.flota.total}
                        </span>
                      )}
                    </span>
                    <span className="block text-[11.5px] text-tinta-tenue">
                      <span className="font-mono">{e.codigo}</span>
                      {e.estado !== 'operativo' && ` · ${ESTADOS_EQUIPO[e.estado]}`}
                    </span>
                  </span>
                  <span className="cifras text-[12px] text-tinta-tenue" title="Disponibilidad del mes">
                    {pct(e.disponibilidad)}
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-tinta-tenue/60 group-hover:text-acento" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[11.5px] text-tinta-tenue">El porcentaje es la disponibilidad del mes.</p>
        </div>

        {esRajo && (
          <a href="#turno" className="flex items-center justify-between gap-2 rounded-md border border-acento/40 bg-acento-tinte px-3 py-2.5 font-medium text-acento-hondo hover:border-acento">
            Simular un turno de carguío
            <ArrowRight className="size-4" aria-hidden />
          </a>
        )}
      </div>
    </aside>
  )
}

function Mantencion({ sector }: { sector: string }) {
  const m = MANTENCION_SECTOR.get(sector)!
  const desvio = m.real / m.presupuesto - 1
  const fuera = m.fallas + m.enMantencion + m.detenidos
  return (
    <div className="rounded-md border bg-fondo/60 p-3">
      <dl className="grid grid-cols-3 gap-2 text-center">
        {(
          [
            ['Fuera de servicio', fuera, m.fallas ? 'text-falla' : fuera ? 'text-alerta' : ''],
            ['OT vencidas', m.vencidas, m.vencidas ? 'text-falla' : ''],
            ['Por validar', m.porValidar, m.porValidar ? 'text-alerta' : ''],
          ] as const
        ).map(([n, v, c]) => (
          <div key={n}>
            <dd className={cn('ancha cifras text-[22px] leading-none font-bold', c)}>{v}</dd>
            <dt className="mt-1 text-[11.5px] leading-tight text-tinta-tenue">{n}</dt>
          </div>
        ))}
      </dl>
      <p className="mt-3 flex items-baseline justify-between border-t pt-2 text-[12.5px]">
        <span className="text-tinta-suave">Gasto del año</span>
        <span className="cifras">
          <strong className="font-semibold">
            ${numero(m.real)}
            {NB}MM
          </strong>{' '}
          <span className={cn(desvio > 0.02 ? 'text-falla' : desvio > 0 ? 'text-alerta' : 'text-acento-hondo')}>
            {desvio >= 0 ? '+' : ''}
            {numero(desvio * 100, 1)}
            {NB}%
          </span>
        </span>
      </p>
      <a href="#costos" className="mt-1 inline-block text-[12.5px] font-medium text-acento hover:underline">
        Ver los costos
      </a>
    </div>
  )
}
