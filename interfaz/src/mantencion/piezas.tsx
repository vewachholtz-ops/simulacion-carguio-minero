// Lo que comparten el calendario, las personas y los costos: cómo se escribe una fecha, los indicadores y las órdenes de
// trabajo. Una orden, un equipo y una persona siempre llevan a su detalle.
import { ArrowRight, Box, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { EQUIPO } from '../distrito/demo'
import { NB, numero } from '../lib/formato'
import { cn } from '../lib/utiles'
import { ESTADOS_OT, type EstadoOt, fechaDe, type Ot, PERSONA, TIPOS_OT } from './datos'

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const DIAS_MES = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
export const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

export const fecha = (dia: number) => {
  const f = fechaDe(dia)
  return `${f.dia} de ${MESES[f.mes - 1]}`
}

/** Lo que va después de la vista en la dirección: #calendario/CH-01 da «CH-01». Se vuelve a leer cuando cambia. */
export function useDetalle(vista: string) {
  const leer = () => new RegExp(`^#${vista}/([\\w-]+)`).exec(location.hash)?.[1] ?? null
  const [detalle, setDetalle] = useState(leer)
  useEffect(() => {
    const oir = () => location.hash.startsWith(`#${vista}`) && setDetalle(leer())
    addEventListener('hashchange', oir)
    return () => removeEventListener('hashchange', oir)
  })
  return detalle
}

export const COLOR_OT: Record<EstadoOt, string> = {
  cerrada: 'text-tinta-tenue',
  'en-ejecucion': 'text-acento-hondo',
  'por-validar': 'text-alerta',
  programada: 'text-tinta-suave',
  vencida: 'text-falla',
}

export function Titulo({ sobre, children }: { sobre?: string; children: string }) {
  return (
    <h4 className="mb-1.5 text-[12px] font-semibold tracking-[0.06em] text-tinta-tenue uppercase">
      {children}
      {sobre && <span className="font-normal normal-case"> · {sobre}</span>}
    </h4>
  )
}

/** Las órdenes, una por línea. Tocar una la abre. */
export function ListaOt({ ots, elegida, alElegir, conFecha }: { ots: Ot[]; elegida?: string | null; alElegir: (o: Ot) => void; conFecha?: boolean }) {
  return (
    <ul>
      {ots.map((o) => (
        <li key={o.codigo} className="border-t first:border-t-0">
          <button type="button" aria-pressed={elegida === o.codigo} onClick={() => alElegir(o)} className={cn('group flex w-full items-start gap-3 px-4 py-2 text-left text-[13px] hover:bg-hundida/70', elegida === o.codigo && 'bg-acento-tinte/60')}>
            <span className="min-w-0 flex-1">
              <span className="block leading-snug font-medium group-hover:underline">{o.descripcion}</span>
              <span className="block text-[12px] text-tinta-tenue">
                {EQUIPO.get(o.equipo)?.corto ?? o.equipo} · {TIPOS_OT[o.tipo].toLowerCase()} · {o.horas}
                {NB}h{conFecha && ` · ${fecha(o.dia)}`}
              </span>
            </span>
            <span className={cn('mt-0.5 shrink-0 text-[12px] font-semibold', COLOR_OT[o.estado])}>{ESTADOS_OT[o.estado]}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Una orden de trabajo completa: qué, en qué equipo, quiénes, cuánto. */
export function FichaOt({ o, alCerrar }: { o: Ot; alCerrar: () => void }) {
  const e = EQUIPO.get(o.equipo)
  const gente = [o.responsable, ...o.apoyo].flatMap((c) => PERSONA.get(c) ?? [])
  return (
    <section aria-label={`Orden ${o.codigo}`} className="rounded-lg border border-acento/50 bg-superficie sombra-suave">
      <div className="flex items-start gap-3 border-b px-4 pt-3.5 pb-3">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[12px] text-tinta-tenue">{o.codigo}</p>
          <h3 className="ancha text-[17px] leading-tight font-bold">{o.descripcion}</h3>
          <p className={cn('mt-1 text-[12.5px] font-semibold', COLOR_OT[o.estado])}>{ESTADOS_OT[o.estado]}</p>
        </div>
        <button type="button" onClick={alCerrar} aria-label="Cerrar la orden" className="-mr-1.5 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-tinta-tenue hover:bg-hundida hover:text-tinta">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <div className="space-y-3.5 px-4 py-3.5 text-[13.5px]">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5">
          {(
            [
              ['Fecha', fecha(o.dia)],
              ['Tipo', TIPOS_OT[o.tipo]],
              ['Duración', `${o.horas}${NB}h`],
              ['Costo', `$${numero(o.costo, 1)}${NB}MM`],
              ['Criticidad', mayuscula(o.criticidad)],
            ] as const
          ).map(([k, v]) => (
            <div key={k}>
              <dt className="text-[12px] text-tinta-tenue">{k}</dt>
              <dd className="cifras font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <div>
          <Titulo>Quiénes la hacen</Titulo>
          <ul className="-mx-1.5">
            {gente.map((p, i) => (
              <li key={p.codigo}>
                <a href={`#personas/${p.codigo}`} className="flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-hundida">
                  <Iniciales nombre={p.nombre} />
                  <span className="min-w-0 flex-1 truncate">
                    {p.nombre}
                    <span className="block text-[12px] text-tinta-tenue">
                      {i === 0 ? 'Responsable' : 'Apoyo'} · {p.cargo.toLowerCase()}
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
        {e && (
          <div className="flex flex-wrap gap-2">
            <a href={`#distrito/${e.sector}/${e.codigo}`} className="flex flex-1 items-center justify-between gap-2 rounded-md bg-acento px-3 py-2 font-semibold whitespace-nowrap text-sobre-acento hover:brightness-110">
              <span className="inline-flex items-center gap-2">
                <Box className="size-4" aria-hidden />
                {e.corto} en 3D
              </span>
              <ArrowRight className="size-4" aria-hidden />
            </a>
            <a href={`#calendario/${e.codigo}`} className="flex flex-1 items-center justify-between gap-2 rounded-md border px-3 py-2 font-medium whitespace-nowrap hover:bg-hundida">
              Todas sus órdenes
              <ArrowRight className="size-4" aria-hidden />
            </a>
          </div>
        )}
      </div>
    </section>
  )
}

export function Iniciales({ nombre }: { nombre: string }) {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-hundida text-[11.5px] font-bold text-tinta-suave" aria-hidden>
      {nombre
        .split(' ')
        .slice(0, 2)
        .map((x) => x[0])
        .join('')}
    </span>
  )
}

export function Indicador({ titulo, valor, detalle, tono }: { titulo: string; valor: string; detalle?: string; tono?: 'bien' | 'atencion' | 'mal' }) {
  return (
    <div
      className={cn(
        'rounded-lg border border-t-[3px] bg-superficie px-3 py-2.5',
        tono === 'bien' && 'border-t-acento',
        tono === 'atencion' && 'border-t-alerta',
        tono === 'mal' && 'border-t-falla',
      )}
    >
      <p className="text-[12px] text-tinta-suave">{titulo}</p>
      <p className="ancha cifras text-[22px] leading-tight font-bold">{valor}</p>
      {detalle && <p className="text-[11.5px] text-tinta-tenue">{detalle}</p>}
    </div>
  )
}
