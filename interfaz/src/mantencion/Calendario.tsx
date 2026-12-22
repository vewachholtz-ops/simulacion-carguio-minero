// El calendario de las órdenes de trabajo: el mes y el año como mapa de calor, con el porqué de cada día. Se puede mirar todo,
// un área o un solo equipo, y cada orden se abre.
import { ArrowRight, Box, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { CORTE, EQUIPO } from '../distrito/demo'
import { PastillaEquipo } from '../distrito/FichaEquipo'
import { NB, numero } from '../lib/formato'
import { cn } from '../lib/utiles'
import { DIA_CORTE, type Dia, diaDelAnio, diaSemana, fechaDe, type Ot, OTS, resumenDia } from './datos'
import { DIAS_MES, fecha, FichaOt, Indicador, ListaOt, mayuscula, MESES, Titulo, useDetalle } from './piezas'

const DIAS_SEMANA = ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do']
const DIAS_LARGOS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

const CLASES: Record<Dia['clase'], { fondo: string; texto: string; nombre: string; detalle: string }> = {
  problema: { fondo: 'bg-falla-tinte', texto: 'text-falla', nombre: 'Con problema', detalle: 'OT vencidas o una falla con reparación larga' },
  atencion: { fondo: 'bg-alerta-tinte', texto: 'text-alerta', nombre: 'Atención', detalle: 'por validar, críticas abiertas o un día muy cargado' },
  trabajo: { fondo: 'bg-acento-tinte', texto: 'text-acento-hondo', nombre: 'Con trabajo', detalle: 'más intenso, más horas' },
  libre: { fondo: 'bg-hundida/50', texto: 'text-tinta-tenue', nombre: 'Sin OT', detalle: '' },
}

export function Calendario({ ots: delArea, alQuitarArea }: { ots: Ot[]; alQuitarArea: () => void }) {
  const detalle = useDetalle('calendario')
  const equipo = detalle && EQUIPO.has(detalle) ? EQUIPO.get(detalle)! : null
  const pedida = useMemo(() => (detalle?.startsWith('OT-') ? OTS.find((o) => o.codigo === detalle) : undefined), [detalle])
  const mesPedido = /^2026-(\d\d)$/.exec(detalle ?? '')?.[1]
  const [escala, setEscala] = useState<'mes' | 'anio'>('mes')
  const [mes, setMes] = useState(12)
  const [dia, setDia] = useState(DIA_CORTE)
  const [abierta, setAbierta] = useState<Ot | null>(null)

  // lo que pide la dirección: un mes, un equipo o una orden
  useEffect(() => {
    if (pedida) {
      alQuitarArea()
      setMes(fechaDe(pedida.dia).mes)
      setDia(pedida.dia)
      setAbierta(pedida)
      setEscala('mes')
    } else if (mesPedido) {
      const m = Math.min(12, Math.max(1, Number(mesPedido)))
      setMes(m)
      setDia(m === 12 ? DIA_CORTE : diaDelAnio(m, 1))
      setAbierta(null)
      setEscala('mes')
    } else if (equipo) {
      alQuitarArea()
      setAbierta(null)
      // el último día con trabajo de ese equipo, para no abrir uno vacío
      const d = OTS.filter((o) => o.equipo === equipo.codigo && o.dia <= DIA_CORTE).at(-1)?.dia ?? DIA_CORTE
      setDia(d)
      setMes(fechaDe(d).mes)
    }
  }, [pedida, mesPedido, equipo, alQuitarArea])

  const ots = useMemo(() => (equipo ? OTS.filter((o) => o.equipo === equipo.codigo) : delArea), [equipo, delArea])
  const normales = useMemo(() => ots.filter((o) => o.dia <= DIA_CORTE).reduce((a, o) => a + o.horas, 0) / DIA_CORTE, [ots])
  const dias = useMemo(() => Array.from({ length: 365 }, (_, i) => resumenDia(i + 1, ots, normales)), [ots, normales])
  const hasta = ots.filter((o) => o.dia <= DIA_CORTE)
  const preventivas = hasta.filter((o) => o.tipo === 'preventiva')
  const cumplimiento = preventivas.filter((o) => o.estado === 'cerrada' || o.estado === 'por-validar').length / Math.max(1, preventivas.length)
  const vencidas = ots.filter((o) => o.estado === 'vencida')
  const porValidar = ots.filter((o) => o.estado === 'por-validar').length
  const elegido = dias[dia - 1]
  const elegirDia = useCallback((d: number) => (setDia(d), setAbierta(null)), [])
  const abrir = useCallback((o: Ot) => {
    setDia(o.dia)
    setMes(fechaDe(o.dia).mes)
    setAbierta((a) => (a?.codigo === o.codigo ? null : o))
  }, [])

  return (
    <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_23rem]">
      <div className="min-w-0 space-y-3">
        {equipo && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-acento/50 bg-acento-tinte/50 px-4 py-2.5 text-[13.5px]">
            <span className="font-semibold">Solo {equipo.corto}</span>
            <PastillaEquipo estado={equipo.estado} />
            <span className="font-mono text-[12px] text-tinta-tenue">{equipo.codigo}</span>
            <a href={`#distrito/${equipo.sector}/${equipo.codigo}`} className="ml-auto inline-flex items-center gap-1.5 font-medium text-acento-hondo hover:underline">
              <Box className="size-3.5" aria-hidden />
              Verlo en 3D
            </a>
            <a href="#calendario" className="inline-flex items-center gap-1 rounded-md border bg-superficie px-2 py-1 text-[12.5px] hover:bg-hundida">
              <X className="size-3.5" aria-hidden />
              Ver todos los equipos
            </a>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Indicador titulo="Órdenes del año" valor={numero(ots.length)} detalle={`${numero(hasta.length)} hasta el corte`} />
          <Indicador titulo="Preventivas hechas" valor={`${numero(cumplimiento * 100, 1)}${NB}%`} detalle="meta 95 %" tono={cumplimiento >= 0.95 ? 'bien' : 'atencion'} />
          <Indicador titulo="Vencidas sin ejecutar" valor={numero(vencidas.length)} detalle="en el año" tono={vencidas.length ? 'mal' : 'bien'} />
          <Indicador titulo="Por validar" valor={numero(porValidar)} detalle="hechas, falta la firma" tono={porValidar ? 'atencion' : 'bien'} />
        </div>

        <div className="rounded-lg border bg-superficie sombra-suave p-3 sm:p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {escala === 'mes' && (
                <button type="button" onClick={() => setMes((m) => Math.max(1, m - 1))} disabled={mes === 1} className="inline-flex size-8 items-center justify-center rounded-md border hover:bg-hundida disabled:opacity-40" aria-label="Mes anterior">
                  <ChevronLeft className="size-4" aria-hidden />
                </button>
              )}
              <h3 className="ancha min-w-[11rem] text-[17px]">{escala === 'mes' ? `${mayuscula(MESES[mes - 1])} de ${CORTE.anio}` : `Año ${CORTE.anio}`}</h3>
              {escala === 'mes' && (
                <button type="button" onClick={() => setMes((m) => Math.min(12, m + 1))} disabled={mes === 12} className="inline-flex size-8 items-center justify-center rounded-md border hover:bg-hundida disabled:opacity-40" aria-label="Mes siguiente">
                  <ChevronRight className="size-4" aria-hidden />
                </button>
              )}
            </div>
            <div role="radiogroup" aria-label="Escala" className="inline-flex rounded-md border p-0.5">
              {(
                [
                  ['mes', 'Mes'],
                  ['anio', 'Año'],
                ] as const
              ).map(([id, texto]) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={escala === id}
                  onClick={() => setEscala(id)}
                  className={cn('h-7 rounded-[5px] px-3 text-[13px] text-tinta-suave', escala === id && 'bg-hundida font-semibold text-tinta')}
                >
                  {texto}
                </button>
              ))}
            </div>
          </div>
          {escala === 'mes' ? <Mes mes={mes} dias={dias} elegido={dia} alElegir={elegirDia} /> : <Anio dias={dias} elegido={dia} alElegir={elegirDia} alAbrirMes={(m) => (setMes(m), setEscala('mes'))} />}
          <LeyendaCalendario />
        </div>

        {escala === 'anio' && !equipo && <ResumenAnio dias={dias} ots={ots} alAbrirMes={(m) => (setMes(m), setEscala('mes'), scrollTo({ top: 0, behavior: 'smooth' }))} />}

        {vencidas.length > 0 && (
          <div className="overflow-hidden rounded-lg border bg-superficie sombra-suave">
            <h3 className="border-b px-4 py-2.5 text-[13px] font-semibold text-falla">Vencidas sin ejecutar ({vencidas.length})</h3>
            <ListaOt ots={vencidas.slice(-8).reverse()} elegida={abierta?.codigo} alElegir={abrir} conFecha />
          </div>
        )}
      </div>

      <div className="space-y-3 xl:sticky xl:top-[5rem]">
        {abierta && <FichaOt o={abierta} alCerrar={() => setAbierta(null)} />}
        <aside aria-label={`Detalle del ${fecha(dia)}`} className="overflow-hidden rounded-lg border bg-superficie sombra-suave">
          <div className="border-b px-4 pt-3.5 pb-3">
            <h3 className="ancha text-[17px] leading-tight font-bold">
              {DIAS_LARGOS[diaSemana(dia)]} {fecha(dia)}
            </h3>
            <p className={cn('mt-1.5 inline-flex rounded-full px-2 py-0.5 text-[11.5px] font-semibold', CLASES[elegido.clase].fondo, CLASES[elegido.clase].texto)}>
              {CLASES[elegido.clase].nombre}
              {dia === DIA_CORTE ? ' · día del corte' : dia > DIA_CORTE ? ' · programado' : ''}
            </p>
          </div>
          <div className="px-4 py-3.5 text-[13.5px]">
            <Titulo>Por qué se ve así</Titulo>
            <ul className="list-disc space-y-0.5 pl-5 text-tinta-suave marker:text-tinta-tenue">
              {elegido.motivos.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
          {elegido.ots.length > 0 && (
            <div className="border-t pb-1">
              <p className="px-4 pt-3 pb-1 text-[12px] text-tinta-tenue">
                {elegido.ots.length} {elegido.ots.length === 1 ? 'orden' : 'órdenes'} · {elegido.horas}
                {NB}h · toca una para abrirla
              </p>
              <ListaOt ots={elegido.ots} elegida={abierta?.codigo} alElegir={abrir} />
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}

function Mes({ mes, dias, elegido, alElegir }: { mes: number; dias: Dia[]; elegido: number; alElegir: (d: number) => void }) {
  const primero = diaDelAnio(mes, 1)
  const vacios = diaSemana(primero)
  const maxHoras = Math.max(...dias.slice(primero - 1, primero - 1 + DIAS_MES[mes - 1]).map((d) => d.horas), 1)
  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5 pb-1 text-center text-[11.5px] font-semibold tracking-[0.06em] text-tinta-tenue uppercase">
        {DIAS_SEMANA.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: vacios }, (_, i) => (
          <span key={`v${i}`} />
        ))}
        {Array.from({ length: DIAS_MES[mes - 1] }, (_, i) => {
          const d = dias[primero - 1 + i]
          const c = CLASES[d.clase]
          const futuro = d.dia > DIA_CORTE
          return (
            <button
              key={d.dia}
              type="button"
              onClick={() => alElegir(d.dia)}
              aria-pressed={d.dia === elegido}
              aria-label={`${fecha(d.dia)}: ${c.nombre}, ${d.ots.length} OT`}
              title={d.motivos.join('\n')}
              className={cn(
                'relative flex min-h-[4.6rem] flex-col items-start rounded-md border border-transparent p-1.5 text-left transition-colors hover:border-tinta-tenue',
                c.fondo,
                futuro && 'bg-transparent [background-image:repeating-linear-gradient(135deg,var(--hundida)_0_6px,transparent_6px_12px)]',
                d.dia === elegido && 'border-tinta ring-2 ring-acento/40',
              )}
            >
              <span className={cn('text-[12.5px] font-semibold tabular-nums', d.dia === DIA_CORTE && 'rounded-full bg-acento px-1.5 text-sobre-acento')}>{i + 1}</span>
              {d.ots.length > 0 && (
                <span className="mt-auto text-[11px] leading-tight text-tinta-suave">
                  <span className="block sm:inline">
                    {d.ots.length}
                    {NB}OT
                  </span>
                  <span className="hidden sm:inline"> · </span>
                  <span className="block sm:inline">
                    {d.horas}
                    {NB}h
                  </span>
                </span>
              )}
              {d.clase === 'trabajo' && !futuro && (
                <span className="absolute inset-x-1.5 bottom-1 h-[3px] rounded-full bg-acento" style={{ opacity: 0.25 + (0.75 * d.horas) / maxHoras }} aria-hidden />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Cada mes, un mapa chico; el título lo abre. */
function Anio({ dias, elegido, alElegir, alAbrirMes }: { dias: Dia[]; elegido: number; alElegir: (d: number) => void; alAbrirMes: (m: number) => void }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3 lg:grid-cols-4">
      {MESES.map((nombre, i) => {
        const mes = i + 1
        const primero = diaDelAnio(mes, 1)
        const delMes = dias.slice(primero - 1, primero - 1 + DIAS_MES[i])
        const problemas = delMes.filter((d) => d.clase === 'problema').length
        return (
          <div key={nombre}>
            <button type="button" onClick={() => alAbrirMes(mes)} className="mb-1 flex w-full items-baseline justify-between text-left text-[12.5px] hover:underline">
              <span className="font-semibold">{mayuscula(nombre)}</span>
              <span className={cn('text-[11px]', problemas ? 'font-semibold text-falla' : 'text-tinta-tenue')}>{problemas ? `${problemas} con problema` : 'sin problemas'}</span>
            </button>
            <div className="grid grid-cols-7 gap-[3px]">
              {Array.from({ length: diaSemana(primero) }, (_, k) => (
                <span key={`v${k}`} />
              ))}
              {delMes.map((d) => (
                <button
                  key={d.dia}
                  type="button"
                  onClick={() => alElegir(d.dia)}
                  aria-label={`${fecha(d.dia)}: ${CLASES[d.clase].nombre}`}
                  title={`${fecha(d.dia)}: ${d.motivos.join(', ')}`}
                  className={cn(
                    'aspect-square rounded-[3px]',
                    d.dia > DIA_CORTE ? 'bg-hundida/60' : CLASES[d.clase].fondo,
                    d.clase === 'problema' && d.dia <= DIA_CORTE && 'bg-falla/70',
                    d.clase === 'atencion' && d.dia <= DIA_CORTE && 'bg-alerta/60',
                    d.dia === elegido && 'ring-2 ring-tinta',
                  )}
                />
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** El año en dos listas: los meses más complicados y los equipos que más órdenes han dejado vencer o fallar. */
function ResumenAnio({ dias, ots, alAbrirMes }: { dias: Dia[]; ots: Ot[]; alAbrirMes: (m: number) => void }) {
  const meses = MESES.map((nombre, i) => {
    const d = dias.slice(diaDelAnio(i + 1, 1) - 1, diaDelAnio(i + 1, 1) - 1 + DIAS_MES[i]).filter((x) => x.dia <= DIA_CORTE)
    return { mes: i + 1, nombre, malos: d.filter((x) => x.clase === 'problema').length, horas: d.reduce((a, x) => a + x.horas, 0) }
  }).sort((a, b) => b.malos - a.malos || b.horas - a.horas)
  const porEquipo = new Map<string, { vencidas: number; correctivas: number }>()
  for (const o of ots) {
    if (o.dia > DIA_CORTE || (o.estado !== 'vencida' && o.tipo !== 'correctiva')) continue
    const e = porEquipo.get(o.equipo) ?? { vencidas: 0, correctivas: 0 }
    if (o.estado === 'vencida') e.vencidas++
    if (o.tipo === 'correctiva') e.correctivas++
    porEquipo.set(o.equipo, e)
  }
  const equipos = [...porEquipo].sort((a, b) => b[1].vencidas * 3 + b[1].correctivas - a[1].vencidas * 3 - a[1].correctivas).slice(0, 5)
  const max = Math.max(1, ...meses.map((m) => m.malos))
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <section className="rounded-lg border bg-superficie sombra-suave p-4 text-[13.5px]">
        <Titulo>Los meses con más días complicados</Titulo>
        <ul className="-mx-1.5">
          {meses.slice(0, 5).map((m) => (
            <li key={m.mes}>
              <button type="button" onClick={() => alAbrirMes(m.mes)} className="grid w-full grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-2 rounded-md px-1.5 py-1.5 text-left hover:bg-hundida">
                <span className="font-medium">{mayuscula(m.nombre)}</span>
                <span className="h-2 overflow-hidden rounded-full bg-hundida" aria-hidden>
                  <span className="block h-full rounded-full bg-falla/70" style={{ width: `${(m.malos / max) * 100}%` }} />
                </span>
                <span className="cifras text-tinta-suave">
                  {m.malos} {m.malos === 1 ? 'día' : 'días'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-lg border bg-superficie sombra-suave p-4 text-[13.5px]">
        <Titulo>Los equipos que más atención piden</Titulo>
        <ul className="-mx-1.5">
          {equipos.map(([codigo, x]) => (
            <li key={codigo}>
              <a href={`#calendario/${codigo}`} className="group flex items-center gap-2 rounded-md px-1.5 py-1.5 hover:bg-hundida">
                <span className="min-w-0 flex-1 truncate font-medium group-hover:underline">{EQUIPO.get(codigo)?.corto}</span>
                <span className="text-tinta-suave">
                  {x.correctivas} {x.correctivas === 1 ? 'correctiva' : 'correctivas'}
                  {x.vencidas > 0 && <span className="font-semibold text-falla">{` · ${x.vencidas} vencida${x.vencidas > 1 ? 's' : ''}`}</span>}
                </span>
                <ArrowRight className="size-3.5 text-tinta-tenue" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function LeyendaCalendario() {
  return (
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t pt-2.5 text-[12px] text-tinta-suave">
      {(['problema', 'atencion', 'trabajo', 'libre'] as const).map((c) => (
        <span key={c} className="inline-flex items-center gap-1.5">
          <span className={cn('inline-block size-3 rounded-[3px] border border-linea', CLASES[c].fondo)} aria-hidden />
          <span className="font-medium text-tinta">{CLASES[c].nombre}</span>
          {CLASES[c].detalle && <span>{CLASES[c].detalle}</span>}
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block size-3 rounded-[3px] [background-image:repeating-linear-gradient(135deg,var(--hundida)_0_3px,transparent_3px_6px)]" aria-hidden />
        Programado
      </span>
    </div>
  )
}
