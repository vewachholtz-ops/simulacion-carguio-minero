// La ficha de un equipo, que se abre al tocarlo: qué hace, cómo está y desde cuándo, lo que miden sus instrumentos, sus
// órdenes de trabajo y dónde está en el proceso. Todo sale de los mismos datos que las demás vistas.
import { ArrowRight, ChevronLeft, ChevronRight, TriangleAlert, X } from 'lucide-react'
import { useMemo } from 'react'
import { NB, numero, pct } from '../lib/formato'
import { cn } from '../lib/utiles'
import { DIA_CORTE, ESTADOS_OT, fechaDe, type Ot, OTS, TIPOS_OT } from '../mantencion/datos'
import { ETAPA_DE, HORA_CORTE, lectura, type Variable } from '../proceso/datos'
import { PLANO_DE } from '../proceso/planos'
import { type Equipo, ESTADOS_EQUIPO, type EstadoEquipo, type SectorDemo } from './demo'
import { saberDe } from './saber'
import { COLOR_EQUIPO, Punto } from './ui'

const FONDO: Record<EstadoEquipo, string> = { operativo: 'bg-acento-tinte', mantencion: 'bg-alerta-tinte', detenido: 'bg-hundida', falla: 'bg-falla-tinte' }
const CRITICIDAD = { alta: 'Alta', media: 'Media', baja: 'Baja' }
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic']

/** Lo que se mide en un equipo, o en su etapa del proceso si no tiene algo propio. */
export function medicionesDe(codigo: string) {
  const suyas = ETAPA_DE.get(codigo)?.variables ?? []
  const propias = suyas.filter((v) => v.nombre.includes(codigo))
  return { propias: propias.length > 0, variables: (propias.length ? propias : suyas.filter((v) => !/[A-Z]{2}-\d\d/.test(v.nombre))).slice(0, 2) }
}

export function PastillaEquipo({ estado, className }: { estado: EstadoEquipo; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-semibold', FONDO[estado], className)} style={{ color: estado === 'detenido' ? 'var(--tinta-suave)' : COLOR_EQUIPO[estado] }}>
      <Punto color={COLOR_EQUIPO[estado]} className="size-1.5" />
      {ESTADOS_EQUIPO[estado]}
    </span>
  )
}

/** «desde las 14:20», «desde ayer a las 18:00», «desde el 18 dic»: a partir de las horas antes del corte (20:00). */
function desde(horas: number) {
  const minutos = Math.round((20 * 60 - horas * 60) / 10) * 10
  const dias = Math.floor(minutos / 1440)
  const m = ((minutos % 1440) + 1440) % 1440
  const hora = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
  if (dias === 0) return `las ${hora}`
  if (dias === -1) return `ayer, ${hora}`
  const f = fechaDe(DIA_CORTE + dias)
  return `${f.dia} ${MESES[f.mes - 1]}, ${hora}`
}

const fecha = (dia: number) => {
  const f = fechaDe(dia)
  return `${f.dia} ${MESES[f.mes - 1]}`
}

export function FichaEquipo({ e, s, alVolver, alCerrar, alSeguir, className }: { e: Equipo; s: SectorDemo; alVolver: () => void; alCerrar: () => void; alSeguir: (paso: number) => void; className?: string }) {
  const saber = saberDe(e.codigo)
  const { variables, propias } = useMemo(() => medicionesDe(e.codigo), [e.codigo])
  const { abiertas, ultima, proxima } = useMemo(() => {
    const suyas = OTS.filter((o) => o.equipo === e.codigo)
    return {
      abiertas: suyas.filter((o) => o.dia <= DIA_CORTE && o.estado !== 'cerrada').reverse(),
      ultima: suyas.filter((o) => o.estado === 'cerrada').at(-1),
      proxima: suyas.find((o) => o.dia > DIA_CORTE),
    }
  }, [e.codigo])

  return (
    <aside aria-label={`Ficha de ${e.corto}`} className={cn('flex flex-col overflow-hidden rounded-lg border bg-superficie/97 shadow-[0_8px_30px_rgb(0_0_0/0.14)] backdrop-blur', className)}>
      <div className="border-b px-4 pt-2.5 pb-3">
        <div className="flex items-center justify-between">
          <button type="button" onClick={alVolver} className="-ml-1.5 inline-flex h-7 items-center gap-1 rounded-md pr-2 pl-1 text-[12.5px] text-tinta-suave hover:bg-hundida hover:text-tinta">
            <ChevronLeft className="size-3.5" aria-hidden />
            {s.def.corto}
          </button>
          <div className="-mr-1.5 flex">
            <button type="button" onClick={() => alSeguir(-1)} className="inline-flex size-7 items-center justify-center rounded-md text-tinta-tenue hover:bg-hundida hover:text-tinta" aria-label="Equipo anterior" title="Equipo anterior">
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <button type="button" onClick={() => alSeguir(1)} className="inline-flex size-7 items-center justify-center rounded-md text-tinta-tenue hover:bg-hundida hover:text-tinta" aria-label="Equipo siguiente" title="Equipo siguiente">
              <ChevronRight className="size-4" aria-hidden />
            </button>
            <button type="button" onClick={alCerrar} className="inline-flex size-7 items-center justify-center rounded-md text-tinta-tenue hover:bg-hundida hover:text-tinta" aria-label="Cerrar la ficha">
              <X className="size-4" aria-hidden />
            </button>
          </div>
        </div>
        <h3 className="ancha mt-1 text-[19px] leading-tight font-bold">{e.corto}</h3>
        <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-tinta-tenue">
          <PastillaEquipo estado={e.estado} />
          <span className="font-mono">{e.codigo}</span>
          <span>{e.nombre}</span>
        </p>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3.5 text-[13.5px]">
        {e.nota && (
          <p className={cn('flex gap-2 rounded-md px-2.5 py-2 leading-snug', e.estado === 'falla' ? 'bg-falla-tinte' : 'bg-alerta-tinte')}>
            <TriangleAlert className={cn('mt-0.5 size-3.5 shrink-0', e.estado === 'falla' ? 'text-falla' : 'text-alerta')} aria-hidden />
            <span>{e.nota}</span>
          </p>
        )}
        {saber && <p className="leading-relaxed text-tinta-suave">{saber.hace}</p>}

        <dl className="grid grid-cols-2 gap-2">
          <Dato nombre="Disponibilidad del mes" valor={pct(e.disponibilidad)} />
          <Dato nombre="Criticidad" valor={CRITICIDAD[e.criticidad]} />
          {e.flota ? <Dato nombre="Operativos" valor={`${e.flota.operativos} de ${e.flota.total}`} /> : <Dato nombre={e.estado === 'operativo' && !e.nota ? 'Última mantención' : 'Así desde'} valor={e.desde ? desde(e.desde) : ultima ? fecha(ultima.dia) : '–'} />}
          {!e.flota && <Dato nombre="Próxima mantención" valor={proxima ? fecha(proxima.dia) : 'sin programar'} />}
        </dl>

        {variables.length > 0 && (
          <div>
            <h4 className="mb-2 text-[12px] font-semibold tracking-[0.06em] text-tinta-tenue uppercase">{propias ? 'Lo que miden sus instrumentos' : 'Cómo va su etapa'} · 7 días</h4>
            <ul className="space-y-3">
              {variables.map((v) => (
                <li key={v.nombre}>
                  <Medicion v={v} />
                </li>
              ))}
            </ul>
          </div>
        )}

        {!e.flota && (
          <div>
            <h4 className="mb-1 text-[12px] font-semibold tracking-[0.06em] text-tinta-tenue uppercase">Órdenes de trabajo sin cerrar</h4>
            {abiertas.length ? (
              <ul className="-mx-1.5">
                {abiertas.slice(0, 5).map((o) => (
                  <li key={o.codigo}>
                    <FilaOt o={o} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-tinta-suave">Ninguna: está al día.</p>
            )}
          </div>
        )}

        {saber && saber.ficha.length > 0 && (
          <div>
            <h4 className="mb-1 text-[12px] font-semibold tracking-[0.06em] text-tinta-tenue uppercase">Medidas típicas de un equipo así</h4>
            <dl className="divide-y text-[12.5px]">
              {saber.ficha.map(([n, v]) => (
                <div key={n} className="flex justify-between gap-3 py-1.5">
                  <dt className="text-tinta-suave">{n}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2 border-t px-4 py-3">
        {PLANO_DE.has(e.codigo) && (
          <a href={`#proceso/${e.codigo}`} className="flex flex-1 items-center justify-between gap-2 rounded-md border border-acento/40 bg-acento-tinte px-3 py-2 text-[13px] font-medium whitespace-nowrap text-acento-hondo hover:border-acento">
            Verlo en el proceso
            <ArrowRight className="size-4" aria-hidden />
          </a>
        )}
        {!e.flota && (
          <a href={`#calendario/${e.codigo}`} className="flex flex-1 items-center justify-between gap-2 rounded-md border px-3 py-2 text-[13px] font-medium whitespace-nowrap hover:bg-hundida">
            Su calendario
            <ArrowRight className="size-4" aria-hidden />
          </a>
        )}
        {(e.flota || e.codigo.startsWith('PA')) && (
          <a href="#turno" className="flex flex-1 items-center justify-between gap-2 rounded-md border px-3 py-2 text-[13px] font-medium whitespace-nowrap hover:bg-hundida">
            Simular el carguío
            <ArrowRight className="size-4" aria-hidden />
          </a>
        )}
      </div>
    </aside>
  )
}

function Dato({ nombre, valor }: { nombre: string; valor: string }) {
  return (
    <div className="rounded-md border bg-fondo/60 px-2.5 py-2">
      <dt className="text-[11.5px] text-tinta-tenue">{nombre}</dt>
      <dd className="cifras mt-0.5 text-[14px] font-semibold">{valor}</dd>
    </div>
  )
}

const COLOR_OT: Record<Ot['estado'], string> = { cerrada: 'text-tinta-tenue', 'en-ejecucion': 'text-acento-hondo', 'por-validar': 'text-alerta', programada: 'text-tinta-suave', vencida: 'text-falla' }

/** Una orden de trabajo en una línea; lleva a su día en el calendario. */
export function FilaOt({ o, conEquipo }: { o: Ot; conEquipo?: boolean }) {
  return (
    <a href={`#calendario/${o.codigo}`} className="group flex items-start gap-2 rounded-md px-1.5 py-1.5 hover:bg-hundida">
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] leading-snug group-hover:underline">{o.descripcion}</span>
        <span className="block text-[11.5px] text-tinta-tenue">
          {conEquipo && `${o.equipo} · `}
          {TIPOS_OT[o.tipo]} · {fecha(o.dia)} · {o.horas}
          {NB}h
        </span>
      </span>
      <span className={cn('mt-0.5 shrink-0 text-[11.5px] font-semibold', COLOR_OT[o.estado])}>{ESTADOS_OT[o.estado]}</span>
    </a>
  )
}

/** Una variable con su última semana contra el rango normal, y su valor a la hora `h` (si no viene, la del corte). */
export function Medicion({ v, h: hora = HORA_CORTE }: { v: Variable; h?: number }) {
  const { valor: actual, estado } = lectura(v, hora)
  const fuera = estado === 'fuera'
  const { linea, banda } = useMemo(() => {
    const w = 300
    const h = 42
    const min = Math.min(...v.serie, v.rango[0])
    const max = Math.max(...v.serie, v.rango[1])
    const margen = (max - min) * 0.12 || 1
    const y = (n: number) => h - ((n - (min - margen)) / (max - min + 2 * margen)) * h
    const x = (i: number) => (i / (v.serie.length - 1)) * w
    return { linea: v.serie.map((n, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(n).toFixed(1)}`).join(''), banda: { y: y(v.rango[1]), alto: y(v.rango[0]) - y(v.rango[1]) } }
  }, [v])
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-tinta-suave">{v.nombre}</span>
        <span className={cn('cifras font-semibold', fuera && 'text-falla')}>
          {fuera && (actual > v.rango[1] ? '▲ ' : '▼ ')}
          {numero(actual, v.decimales)}
          {NB}
          {v.unidad}
        </span>
      </div>
      <svg viewBox="0 0 300 42" className="mt-1 h-[42px] w-full overflow-visible" preserveAspectRatio="none" aria-hidden>
        <rect x="0" y={banda.y} width="300" height={banda.alto} fill="var(--acento-tinte)" />
        <path d={linea} fill="none" stroke={fuera ? 'var(--falla)' : 'var(--dato)'} strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
        {hora < HORA_CORTE && (
          <>
            <rect x={(hora / HORA_CORTE) * 300} y="-2" width={300 - (hora / HORA_CORTE) * 300} height="46" fill="var(--superficie)" fillOpacity={0.66} />
            <path d={`M${(hora / HORA_CORTE) * 300} -2 V44`} stroke="var(--tinta)" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
          </>
        )}
      </svg>
      <p className="mt-0.5 text-[11.5px] text-tinta-tenue">
        Normal: {numero(v.rango[0], v.decimales)} a {numero(v.rango[1], v.decimales)}
        {NB}
        {v.unidad}
        {fuera && <span className="font-semibold text-falla"> · fuera de rango</span>}
      </p>
    </div>
  )
}
