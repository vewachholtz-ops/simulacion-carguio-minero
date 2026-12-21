// La mantención del distrito: el calendario de órdenes de trabajo (el mes y el año como mapa de calor, con el porqué de
// cada día), las personas con su carga y sus competencias, y el costo contra el presupuesto. Todo DEMO, con los mismos
// equipos que el distrito 3D y el proceso.
import * as Plot from '@observablehq/plot'
import { ChevronLeft, ChevronRight, TriangleAlert } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Grafico } from '../componentes/Grafico'
import { CORTE, DISTRITO } from '../distrito/demo'
import { AREAS, type Area } from '../distrito/sectores'
import { NB, numero } from '../lib/formato'
import { color } from '../lib/tema'
import { cn } from '../lib/utiles'
import {
  costosPorMes,
  DIA_CORTE,
  type Dia,
  diaDelAnio,
  diaSemana,
  ESTADOS_OT,
  type EstadoOt,
  fechaDe,
  type Ot,
  OTS,
  PERSONAS,
  type Persona,
  resumenDia,
  TIPOS_OT,
} from './datos'

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DIAS_SEMANA = ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do']
const DIAS_MES = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

type Vista = 'calendario' | 'personas' | 'costos'

const CLASES: Record<Dia['clase'], { fondo: string; texto: string; nombre: string; detalle: string }> = {
  problema: { fondo: 'bg-falla-tinte', texto: 'text-falla', nombre: 'Con problema', detalle: 'OT vencidas o una falla con reparación larga' },
  atencion: { fondo: 'bg-alerta-tinte', texto: 'text-alerta', nombre: 'Atención', detalle: 'por validar, críticas abiertas o un día muy cargado' },
  trabajo: { fondo: 'bg-acento-tinte', texto: 'text-acento-hondo', nombre: 'Con trabajo', detalle: 'más intenso, más horas' },
  libre: { fondo: 'bg-hundida/50', texto: 'text-tinta-tenue', nombre: 'Sin OT', detalle: '' },
}

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

const fecha = (dia: number) => {
  const f = fechaDe(dia)
  return `${f.dia} de ${MESES[f.mes - 1]}`
}

export function Mantencion() {
  const [vista, setVista] = useState<Vista>('calendario')
  const [area, setArea] = useState<Area | 'todas'>('todas')
  const ots = useMemo(() => (area === 'todas' ? OTS : OTS.filter((o) => o.area === area)), [area])
  const gente = useMemo(() => (area === 'todas' ? PERSONAS : PERSONAS.filter((p) => p.area === area)), [area])

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div className="max-w-[72ch]">
          <p className="mb-1 text-[11.5px] font-semibold tracking-[0.1em] text-tinta-tenue uppercase">Órdenes de trabajo, personas y costos</p>
          <h2 id="mantencion-titulo" className="ancha text-[1.6rem] leading-tight font-bold tracking-[-0.01em] sm:text-[1.9rem]">
            La mantención
          </h2>
          <p className="mt-1 text-[14.5px] leading-relaxed text-tinta-suave">
            Qué se hizo y qué falta en cada equipo, quién lo hace y cuánto cuesta contra el presupuesto. Las personas son ficticias: todas llevan
            «DEMO» en el nombre.
          </p>
        </div>
        <p className="inline-flex items-center gap-2 rounded-md border border-alerta/40 bg-alerta-tinte px-2.5 py-1.5 text-[12.5px] text-tinta-suave">
          <span className="font-bold tracking-[0.08em] text-alerta">DEMO</span>
          Corte {CORTE.texto}
        </p>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label="Vistas de mantención" className="inline-flex rounded-md border bg-superficie p-0.5">
          {(
            [
              ['calendario', 'Calendario'],
              ['personas', 'Personas'],
              ['costos', 'Costos'],
            ] as [Vista, string][]
          ).map(([id, texto]) => (
            <button
              key={id}
              role="tab"
              type="button"
              aria-selected={vista === id}
              onClick={() => setVista(id)}
              className={cn('h-8 rounded-[5px] px-3.5 text-[13.5px] text-tinta-suave hover:text-tinta', vista === id && 'bg-hundida font-semibold text-tinta')}
            >
              {texto}
            </button>
          ))}
        </div>
        <label className="inline-flex items-center gap-2 text-[13px] text-tinta-suave">
          Área
          <select
            value={area}
            onChange={(e) => setArea(e.target.value as Area | 'todas')}
            className="h-8 rounded-md border bg-superficie px-2 text-[13px] text-tinta"
          >
            <option value="todas">Todo el distrito</option>
            {AREAS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nombre}
              </option>
            ))}
          </select>
        </label>
      </div>

      {vista === 'calendario' && <Calendario ots={ots} />}
      {vista === 'personas' && <Personas gente={gente} ots={ots} />}
      {vista === 'costos' && <Costos ots={ots} />}
    </div>
  )
}

// ---------------------------------------------------------------- calendario

function Calendario({ ots }: { ots: Ot[] }) {
  const [escala, setEscala] = useState<'mes' | 'anio'>('mes')
  const [mes, setMes] = useState(12)
  const [dia, setDia] = useState(DIA_CORTE)
  const normales = useMemo(() => ots.filter((o) => o.dia <= DIA_CORTE).reduce((a, o) => a + o.horas, 0) / DIA_CORTE, [ots])
  const dias = useMemo(() => Array.from({ length: 365 }, (_, i) => resumenDia(i + 1, ots, normales)), [ots, normales])
  const hasta = ots.filter((o) => o.dia <= DIA_CORTE)
  const preventivas = hasta.filter((o) => o.tipo === 'preventiva')
  const cumplimiento = preventivas.filter((o) => o.estado === 'cerrada' || o.estado === 'por-validar').length / Math.max(1, preventivas.length)
  const vencidas = ots.filter((o) => o.estado === 'vencida')
  const elegido = dias[dia - 1]

  return (
    <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_23rem]">
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Indicador titulo="OT del año" valor={numero(ots.length)} detalle={`${numero(hasta.length)} hasta el corte`} />
          <Indicador
            titulo="Cumplimiento del preventivo"
            valor={`${numero(cumplimiento * 100, 1)}${NB}%`}
            detalle="meta 95 %"
            tono={cumplimiento >= 0.95 ? 'bien' : 'atencion'}
          />
          <Indicador titulo="Vencidas sin ejecutar" valor={numero(vencidas.length)} detalle="en el año" tono={vencidas.length ? 'mal' : 'bien'} />
          <Indicador
            titulo="Por validar"
            valor={numero(ots.filter((o) => o.estado === 'por-validar').length)}
            detalle="ejecutadas, falta la firma"
            tono="atencion"
          />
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
          {escala === 'mes' ? <Mes mes={mes} dias={dias} elegido={dia} alElegir={setDia} /> : <Anio dias={dias} elegido={dia} alElegir={(d) => setDia(d)} alAbrirMes={(m) => (setMes(m), setEscala('mes'))} />}
          <LeyendaCalendario />
        </div>

        {vencidas.length > 0 && (
          <div className="rounded-lg border bg-superficie sombra-suave">
            <h3 className="border-b px-4 py-2.5 text-[13px] font-semibold text-falla">Vencidas sin ejecutar ({vencidas.length})</h3>
            <TablaOt ots={vencidas.slice(-8).reverse()} conFecha />
          </div>
        )}
      </div>

      <aside aria-label={`Detalle del ${fecha(dia)}`} className="rounded-lg border bg-superficie sombra-suave">
        <div className="border-b px-4 pt-3.5 pb-3">
          <p className="text-[11px] font-semibold tracking-[0.08em] text-tinta-tenue uppercase">Detalle del día</p>
          <h3 className="ancha text-[17px] leading-tight font-bold">
            {DIAS_SEMANA[diaSemana(dia)] === 'sá' ? 'Sábado' : ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'][diaSemana(dia)]} {fecha(dia)}
          </h3>
          <p className={cn('mt-1.5 inline-flex rounded-full px-2 py-0.5 text-[11.5px] font-semibold', CLASES[elegido.clase].fondo, CLASES[elegido.clase].texto)}>
            {CLASES[elegido.clase].nombre}
            {dia === DIA_CORTE ? ' · día del corte' : dia > DIA_CORTE ? ' · programado' : ''}
          </p>
        </div>
        <div className="space-y-3 px-4 py-3.5 text-[13.5px]">
          <div>
            <h4 className="mb-1 text-[12px] font-semibold tracking-[0.06em] text-tinta-tenue uppercase">Por qué se ve así</h4>
            <ul className="list-disc space-y-0.5 pl-5 text-tinta-suave marker:text-tinta-tenue">
              {elegido.motivos.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
          {elegido.ots.length > 0 && (
            <div className="-mx-4">
              <h4 className="mb-1 px-4 text-[12px] font-semibold tracking-[0.06em] text-tinta-tenue uppercase">
                {elegido.ots.length} OT · {elegido.horas}
                {NB}h
              </h4>
              <TablaOt ots={elegido.ots} compacta />
            </div>
          )}
        </div>
      </aside>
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
                  {d.ots.length}
                  {NB}OT · {d.horas}
                  {NB}h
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

const COLOR_OT: Record<EstadoOt, string> = {
  cerrada: 'text-tinta-tenue',
  'en-ejecucion': 'text-acento-hondo',
  'por-validar': 'text-alerta',
  programada: 'text-tinta-suave',
  vencida: 'text-falla',
}

function TablaOt({ ots, compacta, conFecha }: { ots: Ot[]; compacta?: boolean; conFecha?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[12.5px]">
        <thead>
          <tr className="text-left text-[11px] tracking-[0.06em] text-tinta-tenue uppercase">
            {conFecha && <th className="px-4 py-1.5 font-semibold">Fecha</th>}
            <th className="px-4 py-1.5 font-semibold">OT</th>
            <th className="py-1.5 pr-3 font-semibold">Equipo</th>
            {!compacta && <th className="py-1.5 pr-3 font-semibold">Trabajo</th>}
            <th className="py-1.5 pr-4 text-right font-semibold">Estado</th>
          </tr>
        </thead>
        <tbody>
          {ots.map((o) => (
            <tr key={o.codigo} className="border-t align-top">
              {conFecha && <td className="px-4 py-1.5 whitespace-nowrap text-tinta-suave">{fecha(o.dia)}</td>}
              <td className="px-4 py-1.5 font-mono text-[11px] whitespace-nowrap">{o.codigo}</td>
              <td className="py-1.5 pr-3">
                <span className="font-mono text-[11.5px] font-semibold">{o.equipo}</span>
                {compacta && (
                  <span className="block text-tinta-suave">
                    {o.descripcion} · {TIPOS_OT[o.tipo].toLowerCase()}, {o.horas}
                    {NB}h
                  </span>
                )}
              </td>
              {!compacta && (
                <td className="py-1.5 pr-3 text-tinta-suave">
                  {o.descripcion} · {TIPOS_OT[o.tipo].toLowerCase()}
                </td>
              )}
              <td className={cn('py-1.5 pr-4 text-right font-medium whitespace-nowrap', COLOR_OT[o.estado])}>{ESTADOS_OT[o.estado]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Indicador({ titulo, valor, detalle, tono }: { titulo: string; valor: string; detalle?: string; tono?: 'bien' | 'atencion' | 'mal' }) {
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

// ---------------------------------------------------------------- personas

function estadoCompetencia(vence: number): 'vigente' | 'por-vencer' | 'vencida' {
  if (vence < DIA_CORTE) return 'vencida'
  if (vence <= DIA_CORTE + 30) return 'por-vencer'
  return 'vigente'
}

function Personas({ gente, ots }: { gente: Persona[]; ots: Ot[] }) {
  const [modo, setModo] = useState<'organigrama' | 'competencias'>('organigrama')
  const [filtro, setFiltro] = useState<'todos' | 'por-vencer' | 'vencida' | 'carga'>('todos')
  const cumple = (p: Persona) =>
    filtro === 'todos' ||
    (filtro === 'carga' ? p.carga.asignadas / p.carga.disponibles > 0.9 : p.competencias.some((c) => estadoCompetencia(c.vence) === filtro))
  const cuenta = {
    'por-vencer': gente.filter((p) => p.competencias.some((c) => estadoCompetencia(c.vence) === 'por-vencer')).length,
    vencida: gente.filter((p) => p.competencias.some((c) => estadoCompetencia(c.vence) === 'vencida')).length,
    carga: gente.filter((p) => p.carga.asignadas / p.carga.disponibles > 0.9).length,
  }
  const enCurso = ots.filter((o) => o.estado === 'en-ejecucion')
  const areas = AREAS.filter((a) => gente.some((p) => p.area === a.id))

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['todos', `Todos · ${gente.length}`],
              ['por-vencer', `Competencias por vencer · ${cuenta['por-vencer']}`],
              ['vencida', `Competencias vencidas · ${cuenta.vencida}`],
              ['carga', `Carga sobre 90 % · ${cuenta.carga}`],
            ] as const
          ).map(([id, texto]) => (
            <button
              key={id}
              type="button"
              aria-pressed={filtro === id}
              onClick={() => setFiltro(id)}
              className={cn('h-8 rounded-full border px-3 text-[12.5px] text-tinta-suave hover:bg-hundida', filtro === id && 'border-acento bg-acento-tinte font-semibold text-acento-hondo')}
            >
              {texto}
            </button>
          ))}
        </div>
        <div role="radiogroup" aria-label="Cómo ver a las personas" className="inline-flex rounded-md border bg-superficie p-0.5">
          {(
            [
              ['organigrama', 'Organigrama'],
              ['competencias', 'Competencias'],
            ] as const
          ).map(([id, texto]) => (
            <button key={id} type="button" role="radio" aria-checked={modo === id} onClick={() => setModo(id)} className={cn('h-7 rounded-[5px] px-3 text-[13px] text-tinta-suave', modo === id && 'bg-hundida font-semibold text-tinta')}>
              {texto}
            </button>
          ))}
        </div>
      </div>

      {modo === 'organigrama' ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {areas.map((a) => {
            const delArea = gente.filter((p) => p.area === a.id)
            const jefe = delArea.find((p) => !p.jefe)
            return (
              <section key={a.id} aria-label={a.nombre} className="rounded-lg border bg-superficie sombra-suave p-3">
                <h3 className="mb-2 text-[12px] font-semibold tracking-[0.08em] text-tinta-tenue uppercase">{a.nombre}</h3>
                {jefe && <TarjetaPersona p={jefe} tenue={!cumple(jefe)} enCurso={enCurso} jefe />}
                <ul className="mt-2 space-y-1.5 border-l-2 border-linea pl-3">
                  {delArea
                    .filter((p) => p.jefe)
                    .map((p) => (
                      <li key={p.codigo}>
                        <TarjetaPersona p={p} tenue={!cumple(p)} enCurso={enCurso} />
                      </li>
                    ))}
                </ul>
              </section>
            )
          })}
        </div>
      ) : (
        <MatrizCompetencias gente={gente.filter(cumple)} />
      )}
    </div>
  )
}

function TarjetaPersona({ p, tenue, enCurso, jefe }: { p: Persona; tenue: boolean; enCurso: Ot[]; jefe?: boolean }) {
  const uso = p.carga.asignadas / p.carga.disponibles
  const alertas = p.competencias.filter((c) => estadoCompetencia(c.vence) !== 'vigente')
  const trabajando = enCurso.find((o) => o.responsable === p.codigo || o.apoyo.includes(p.codigo))
  const iniciales = p.nombre
    .split(' ')
    .slice(0, 2)
    .map((x) => x[0])
    .join('')
  return (
    <div className={cn('rounded-md border bg-fondo/40 p-2 transition-opacity', tenue && 'opacity-35', jefe && 'border-acento/40 bg-acento-tinte/40')}>
      <div className="flex items-center gap-2">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-hundida text-[11.5px] font-bold text-tinta-suave" aria-hidden>
          {iniciales}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[12.5px] font-semibold">{p.nombre}</span>
          <span className="block truncate text-[11.5px] text-tinta-tenue">
            {p.cargo}
            {!jefe && ` · turno ${p.turno}`}
          </span>
        </span>
      </div>
      {!jefe && (
        <div className="mt-1.5">
          <div className="h-1 overflow-hidden rounded-full bg-hundida" aria-hidden>
            <div className={cn('h-full rounded-full', uso > 0.9 ? 'bg-falla' : uso > 0.75 ? 'bg-alerta' : 'bg-acento')} style={{ width: `${Math.min(100, uso * 100)}%` }} />
          </div>
          <p className="mt-0.5 text-[11px] text-tinta-tenue">
            {p.carga.asignadas} de {p.carga.disponibles}
            {NB}h esta semana
          </p>
        </div>
      )}
      {trabajando && (
        <p className="mt-1 text-[11.5px] text-acento-hondo">
          En {trabajando.equipo}: {trabajando.descripcion.toLowerCase()}
        </p>
      )}
      {alertas.map((c) => (
        <p key={c.nombre} className={cn('mt-1 flex items-center gap-1 text-[11.5px]', estadoCompetencia(c.vence) === 'vencida' ? 'text-falla' : 'text-alerta')}>
          <TriangleAlert className="size-3 shrink-0" aria-hidden />
          {c.nombre}: {estadoCompetencia(c.vence) === 'vencida' ? 'vencida' : `vence el ${fecha(Math.min(365, c.vence))}${c.vence > 365 ? ' de 2027' : ''}`}
        </p>
      ))}
    </div>
  )
}

function MatrizCompetencias({ gente }: { gente: Persona[] }) {
  const nombres = [...new Set(gente.flatMap((p) => p.competencias.map((c) => c.nombre)))].sort()
  return (
    <div className="overflow-x-auto rounded-lg border bg-superficie sombra-suave">
      <table className="w-full text-[12.5px]">
        <thead>
          <tr className="border-b text-left text-[11px] tracking-[0.04em] text-tinta-tenue uppercase">
            <th className="sticky left-0 bg-superficie px-3 py-2 font-semibold">Persona</th>
            {nombres.map((n) => (
              <th key={n} className="px-2 py-2 text-center font-semibold">
                {n}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {gente.map((p) => (
            <tr key={p.codigo} className="border-t">
              <td className="sticky left-0 bg-superficie px-3 py-1.5 whitespace-nowrap">
                <span className="font-medium">{p.nombre}</span> <span className="text-tinta-tenue">· {p.cargo}</span>
              </td>
              {nombres.map((n) => {
                const c = p.competencias.find((x) => x.nombre === n)
                if (!c)
                  return (
                    <td key={n} className="px-2 py-1.5 text-center text-tinta-tenue">
                      –
                    </td>
                  )
                const e = estadoCompetencia(c.vence)
                return (
                  <td key={n} className="px-2 py-1.5 text-center">
                    <span
                      className={cn(
                        'inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold',
                        e === 'vigente' && 'bg-acento-tinte text-acento-hondo',
                        e === 'por-vencer' && 'bg-alerta-tinte text-alerta',
                        e === 'vencida' && 'bg-falla-tinte text-falla',
                      )}
                    >
                      {e === 'vigente' ? 'Vigente' : e === 'por-vencer' ? 'Por vencer' : 'Vencida'}
                    </span>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ---------------------------------------------------------------- costos

function Costos({ ots }: { ots: Ot[] }) {
  const meses = useMemo(() => costosPorMes(ots), [ots])
  const real = meses.reduce((a, m) => a + m.real, 0)
  const presupuesto = meses.reduce((a, m) => a + m.presupuesto, 0)
  const dic = meses[11]
  const porSector = useMemo(() => {
    const filas = DISTRITO.sectores
      .map((s) => {
        const del = ots.filter((o) => o.sector === s.def.id && o.dia <= DIA_CORTE)
        if (!del.length) return null
        const r = del.reduce((a, o) => a + o.costo, 0)
        const tipos = (['preventiva', 'correctiva', 'inspeccion'] as const).map((t) => del.filter((o) => o.tipo === t).reduce((a, o) => a + o.costo, 0))
        // el presupuesto de cada sector (DEMO): los que van bajo el plan gastan de más en correctivas
        const p = r / (1 + (1 - s.def.cumplimientoCorte) * 1.1 - 0.015)
        return { s, real: r, presupuesto: p, tipos }
      })
      .filter((x): x is NonNullable<typeof x> => !!x)
    return filas.sort((a, b) => b.real - a.real)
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
          <span className="text-[14px] font-semibold">Costo de mantención por mes</span>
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
                <tr key={f.s.def.id} className="border-t">
                  <td className="px-4 py-2 font-medium">{f.s.def.nombre}</td>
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
        <p className="border-t px-4 py-2 text-[12px] text-tinta-tenue">Millones de pesos, del 1 de enero al corte. DEMO.</p>
      </div>
    </div>
  )
}
