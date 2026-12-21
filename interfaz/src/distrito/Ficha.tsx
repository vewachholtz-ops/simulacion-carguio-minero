// La ficha del sector elegido: qué se hace ahí, cómo va el mes contra el plan, las novedades y sus equipos, cada uno con
// el mismo código que en el resto de la app.
import { ArrowRight, TriangleAlert, X } from 'lucide-react'
import { pct } from '../lib/formato'
import { cn } from '../lib/utiles'
import { CORTE, type SectorDemo } from './demo'
import { AREAS } from './sectores'
import { EstadoDeEquipo, PastillaEstado, valor } from './ui'

export function Ficha({ s, alCerrar, className }: { s: SectorDemo; alCerrar: () => void; className?: string }) {
  const k = s.kpi
  const area = AREAS.find((a) => a.id === s.def.area)?.nombre
  const esRajo = s.def.id.startsWith('rajo')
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

        <div className="rounded-md border bg-fondo/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-tinta-suave">
              {k.nombre} · diciembre al {CORTE.dia}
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

        {s.alertas.length > 0 && (
          <div>
            <h4 className="mb-1.5 text-[12px] font-semibold tracking-[0.06em] text-tinta-tenue uppercase">Novedades</h4>
            <ul className="space-y-1.5">
              {s.alertas.map((a) => (
                <li key={a.texto} className={cn('flex gap-2 rounded-md px-2.5 py-2 leading-snug', a.gravedad === 'falla' ? 'bg-falla-tinte' : 'bg-alerta-tinte')}>
                  <TriangleAlert className={cn('mt-0.5 size-3.5 shrink-0', a.gravedad === 'falla' ? 'text-falla' : 'text-alerta')} aria-hidden />
                  <span>{a.texto}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <h4 className="mb-1.5 text-[12px] font-semibold tracking-[0.06em] text-tinta-tenue uppercase">Equipos</h4>
          <table className="w-full text-[12.5px]">
            <thead className="sr-only">
              <tr>
                <th>Código</th>
                <th>Equipo</th>
                <th>Estado</th>
                <th>Disponibilidad del mes</th>
              </tr>
            </thead>
            <tbody>
              {s.equipos.map((e) => (
                <tr key={e.codigo} className="border-t first:border-t-0" title={e.nota}>
                  <td className="py-1.5 pr-2 font-mono text-[11.5px] font-semibold whitespace-nowrap">{e.codigo}</td>
                  <td className="py-1.5 pr-2 text-tinta-suave">
                    {e.nombre}
                    {e.flota && <span className="text-tinta-tenue"> · {e.flota.operativos} de {e.flota.total}</span>}
                  </td>
                  <td className="py-1.5 pr-2">
                    <EstadoDeEquipo estado={e.estado} />
                  </td>
                  <td className="cifras py-1.5 text-right text-tinta-tenue">{pct(e.disponibilidad)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1 text-[11.5px] text-tinta-tenue">La última columna es la disponibilidad del mes.</p>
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
