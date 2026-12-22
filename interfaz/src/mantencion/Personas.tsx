// Las personas de mantención: el organigrama con la carga de la semana, las competencias que vencen y la ficha de cada una.
// Son ficticias: todas llevan «DEMO» en el nombre.
import { TriangleAlert, X } from 'lucide-react'
import { useState } from 'react'
import { EQUIPO } from '../distrito/demo'
import { AREAS } from '../distrito/sectores'
import { NB } from '../lib/formato'
import { cn } from '../lib/utiles'
import { DIA_CORTE, diaSemana, type Ot, OTS, PERSONA, PERSONAS, type Persona } from './datos'
import { fecha, Iniciales, ListaOt, Titulo, useDetalle } from './piezas'

/** El día en que vence; pasado el 31 de diciembre, ya es 2027. */
const vencimiento = (dia: number) => (dia > 365 ? `${fecha(dia - 365)} de 2027` : fecha(dia))

function estadoCompetencia(vence: number): 'vigente' | 'por-vencer' | 'vencida' {
  if (vence < DIA_CORTE) return 'vencida'
  if (vence <= DIA_CORTE + 30) return 'por-vencer'
  return 'vigente'
}

export function Personas({ gente, ots }: { gente: Persona[]; ots: Ot[] }) {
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
  const detalle = useDetalle('personas')
  const elegida = detalle ? PERSONA.get(detalle) : undefined

  return (
    <div className={cn('grid items-start gap-3', elegida && 'xl:grid-cols-[minmax(0,1fr)_23rem]')}>
      {elegida && <FichaPersona p={elegida} className="xl:order-2 xl:sticky xl:top-[5rem]" />}
      <div className="min-w-0 space-y-3">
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
        <div className={cn('grid gap-3 md:grid-cols-2', elegida ? '2xl:grid-cols-3' : 'xl:grid-cols-3 2xl:grid-cols-5')}>
          {areas.map((a) => {
            const delArea = gente.filter((p) => p.area === a.id)
            const jefe = delArea.find((p) => !p.jefe)
            return (
              <section key={a.id} aria-label={a.nombre} className="rounded-lg border bg-superficie sombra-suave p-3">
                <h3 className="mb-2 text-[12px] font-semibold tracking-[0.08em] text-tinta-tenue uppercase">{a.nombre}</h3>
                {jefe && <TarjetaPersona p={jefe} tenue={!cumple(jefe)} enCurso={enCurso} elegida={jefe === elegida} jefe />}
                <ul className="mt-2 space-y-1.5 border-l-2 border-linea pl-3">
                  {delArea
                    .filter((p) => p.jefe)
                    .map((p) => (
                      <li key={p.codigo}>
                        <TarjetaPersona p={p} tenue={!cumple(p)} enCurso={enCurso} elegida={p === elegida} />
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
    </div>
  )
}

function TarjetaPersona({ p, tenue, enCurso, jefe, elegida }: { p: Persona; tenue: boolean; enCurso: Ot[]; jefe?: boolean; elegida: boolean }) {
  const uso = p.carga.asignadas / p.carga.disponibles
  const alertas = p.competencias.filter((c) => estadoCompetencia(c.vence) !== 'vigente')
  const trabajando = enCurso.find((o) => o.responsable === p.codigo || o.apoyo.includes(p.codigo))
  return (
    <a
      href={`#personas/${p.codigo}`}
      aria-current={elegida || undefined}
      className={cn('block rounded-md border bg-fondo/40 p-2 transition hover:border-tinta-tenue', tenue && 'opacity-35', jefe && 'border-acento/40 bg-acento-tinte/40', elegida && 'border-acento ring-2 ring-acento/30')}
    >
      <div className="flex items-center gap-2">
        <Iniciales nombre={p.nombre} />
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
          En {EQUIPO.get(trabajando.equipo)?.corto}: {trabajando.descripcion.toLowerCase()}
        </p>
      )}
      {alertas.map((c) => (
        <p key={c.nombre} className={cn('mt-1 flex items-center gap-1 text-[11.5px]', estadoCompetencia(c.vence) === 'vencida' ? 'text-falla' : 'text-alerta')}>
          <TriangleAlert className="size-3 shrink-0" aria-hidden />
          {c.nombre}: {estadoCompetencia(c.vence) === 'vencida' ? 'vencida' : `vence el ${vencimiento(c.vence)}`}
        </p>
      ))}
    </a>
  )
}

/** Una persona: a quién le responde, qué tiene esta semana y cómo están sus competencias. */
function FichaPersona({ p, className }: { p: Persona; className?: string }) {
  const lunes = DIA_CORTE - diaSemana(DIA_CORTE)
  const suyas = OTS.filter((o) => o.responsable === p.codigo || o.apoyo.includes(p.codigo))
  const semana = suyas.filter((o) => o.dia >= lunes && o.dia <= lunes + 6)
  const jefe = p.jefe ? PERSONA.get(p.jefe) : undefined
  const equipo = PERSONAS.filter((q) => q.jefe === p.codigo)
  return (
    <aside aria-label={`Ficha de ${p.nombre}`} className={cn('overflow-hidden rounded-lg border border-acento/50 bg-superficie sombra-suave', className)}>
      <div className="flex items-start gap-3 border-b px-4 pt-3.5 pb-3">
        <Iniciales nombre={p.nombre} />
        <div className="min-w-0 flex-1">
          <h3 className="ancha text-[17px] leading-tight font-bold">{p.nombre}</h3>
          <p className="mt-0.5 text-[12.5px] text-tinta-tenue">
            {p.cargo}
            {jefe && ` · turno ${p.turno}`}
          </p>
        </div>
        <a href="#personas" aria-label="Cerrar la ficha" className="-mr-1.5 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-tinta-tenue hover:bg-hundida hover:text-tinta">
          <X className="size-4" aria-hidden />
        </a>
      </div>
      <div className="space-y-4 px-4 py-3.5 text-[13.5px]">
        {jefe ? (
          <p className="text-tinta-suave">
            Le responde a{' '}
            <a href={`#personas/${jefe.codigo}`} className="font-medium text-acento-hondo hover:underline">
              {jefe.nombre}
            </a>
            . Tiene {p.carga.asignadas} de {p.carga.disponibles}
            {NB}h tomadas esta semana.
          </p>
        ) : (
          <p className="text-tinta-suave">Tiene {equipo.length} personas a cargo.</p>
        )}
        <div>
          <Titulo>Competencias</Titulo>
          <ul className="divide-y text-[13px]">
            {p.competencias.map((c) => {
              const e = estadoCompetencia(c.vence)
              return (
                <li key={c.nombre} className="flex justify-between gap-3 py-1.5">
                  <span>{c.nombre}</span>
                  <span className={cn('shrink-0 font-medium', e === 'vencida' ? 'text-falla' : e === 'por-vencer' ? 'text-alerta' : 'text-tinta-tenue')}>{e === 'vencida' ? 'vencida' : e === 'por-vencer' ? `vence el ${vencimiento(c.vence)}` : 'al día'}</span>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
      {semana.length > 0 && (
        <div className="border-t pb-1">
          <p className="px-4 pt-3 pb-1 text-[12px] font-semibold tracking-[0.06em] text-tinta-tenue uppercase">Sus órdenes de la semana</p>
          <ListaOt ots={semana} alElegir={(o) => (location.hash = `#calendario/${o.codigo}`)} conFecha />
        </div>
      )}
    </aside>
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
                <a href={`#personas/${p.codigo}`} className="font-medium hover:underline">
                  {p.nombre}
                </a>{' '}
                <span className="hidden text-tinta-tenue sm:inline">· {p.cargo}</span>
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
