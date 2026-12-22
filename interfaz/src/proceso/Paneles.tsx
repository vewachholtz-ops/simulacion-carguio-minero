// Lo que va al lado del diagrama: las causas que mueven el proceso, el resumen de un área, la ficha de una etapa y la de un
// equipo. Todo a la hora que marca la línea de tiempo.
import { ArrowRight, Box, ChevronLeft, TriangleAlert, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { EQUIPO, type Equipo } from '../distrito/demo'
import { Medicion, medicionesDe, PastillaEquipo } from '../distrito/FichaEquipo'
import { saberDe } from '../distrito/saber'
import { COLOR_EQUIPO, Punto } from '../distrito/ui'
import { NB, numero } from '../lib/formato'
import { cn } from '../lib/utiles'
import { AREAS_PROCESO, type Area, CAUSAS, desdeHora, equipoEn, ETAPA, ETAPAS_PROCESO, type Etapa, lectura, momento } from './datos'
import type { Plano } from './planos'

const caja = 'flex flex-col rounded-lg border bg-superficie sombra-suave'
const titulillo = 'text-[12px] font-semibold tracking-[0.06em] text-tinta-tenue uppercase'
const nombreArea = (a: Area) => AREAS_PROCESO.find((x) => x.id === a)?.nombre

function Encabezado({ sobre, titulo, alCerrar, children }: { sobre?: ReactNode; titulo: string; alCerrar?: () => void; children?: ReactNode }) {
  return (
    <div className="flex items-start gap-3 border-b px-4 pt-3.5 pb-3">
      <div className="min-w-0 flex-1">
        {sobre && <div className="mb-0.5 text-[12px] text-tinta-tenue">{sobre}</div>}
        <h3 className="ancha text-[17px] leading-tight font-bold">{titulo}</h3>
        {children}
      </div>
      {alCerrar && (
        <button type="button" onClick={alCerrar} className="-mr-1.5 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-tinta-tenue hover:bg-hundida hover:text-tinta" aria-label="Cerrar la ficha">
          <X className="size-4" aria-hidden />
        </button>
      )}
    </div>
  )
}

/** Cuántas variables están fuera de rango a esa hora, y cuántas causas lo explican. */
export function desvios(h: number) {
  const activas = CAUSAS.filter((c) => h >= desdeHora(c.codigo))
  const fuera = ETAPAS_PROCESO.flatMap((e) => e.variables).filter((v) => lectura(v, h).estado === 'fuera')
  return { activas, fuera: fuera.length, explicadas: activas.filter((c) => fuera.some((v) => v.causa === c.codigo)).length }
}

/** «Qué mueve el proceso»: cada novedad y lo que provoca aguas abajo. */
export function PanelCausas({ h, alEtapa, alEquipo }: { h: number; alEtapa: (id: string) => void; alEquipo: (codigo: string) => void }) {
  const { activas, fuera, explicadas } = desvios(h)
  // primero las que sacan más variables de su rango
  const cuantas = (c: (typeof CAUSAS)[number]) => c.efectos.filter(([e, i]) => lectura(ETAPA.get(e)!.variables[i], h).estado === 'fuera').length
  const orden = [...activas].sort((a, b) => cuantas(b) - cuantas(a))
  const otros = [...EQUIPO.values()].filter((e) => h >= desdeHora(e.codigo) && !CAUSAS.some((c) => c.codigo === e.codigo))
  return (
    <aside aria-label="Qué mueve el proceso" className={caja}>
      <Encabezado titulo="Qué mueve el proceso">
        <p className="mt-1 text-[13px] leading-snug text-tinta-suave">
          {fuera === 0
            ? 'A esta hora, todas las variables están en su rango.'
            : `${fuera} ${fuera === 1 ? 'variable fuera' : 'variables fuera'} de rango, y ${explicadas === 1 ? 'una sola causa' : `${numero(explicadas)} causas`} detrás.`}
        </p>
      </Encabezado>
      {orden.length > 0 && (
        <ol className="divide-y">
          {orden.map((c) => {
            const e = EQUIPO.get(c.codigo)!
            const estado = equipoEn(e, h).estado
            return (
              <li key={c.codigo} className="px-4 py-3">
                <button type="button" onClick={() => alEquipo(c.codigo)} className="group flex w-full items-start gap-2 text-left">
                  <Punto color={estado === 'operativo' ? 'var(--alerta)' : COLOR_EQUIPO[estado]} className="mt-1.5" />
                  <span className="min-w-0 flex-1 text-[14px] leading-snug font-semibold group-hover:underline">{c.titulo}</span>
                  <ArrowRight className="mt-0.5 size-3.5 shrink-0 text-tinta-tenue group-hover:text-acento" aria-hidden />
                </button>
                <p className="mt-1 ml-4 text-[13px] leading-snug text-tinta-suave">{c.porque}</p>
                <ul className="mt-2 ml-4 space-y-1">
                  {c.efectos.map(([id, i]) => {
                    const v = ETAPA.get(id)!.variables[i]
                    const { valor, estado: s } = lectura(v, h)
                    return (
                      <li key={v.nombre}>
                        <button type="button" onClick={() => alEtapa(id)} className="flex w-full items-baseline gap-2 rounded px-1.5 py-0.5 text-left text-[12.5px] hover:bg-hundida">
                          <span className="min-w-0 flex-1 truncate text-tinta-suave">{v.nombre}</span>
                          <span className={cn('cifras shrink-0 font-semibold', s === 'fuera' ? 'text-falla' : 'text-tinta')}>
                            {s === 'fuera' && (valor > v.rango[1] ? '▲ ' : '▼ ')}
                            {numero(valor, v.decimales)}
                            {NB}
                            {v.unidad}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </li>
            )
          })}
        </ol>
      )}
      {otros.length > 0 && (
        <div className="border-t px-4 py-3">
          <h4 className={cn(titulillo, 'mb-1.5')}>Otros equipos con novedad</h4>
          <ListaEquipos equipos={otros} h={h} alElegir={alEquipo} />
        </div>
      )}
      {!activas.length && !otros.length && <p className="px-4 py-4 text-[13px] text-tinta-tenue">Ningún equipo tiene novedades todavía. Dale play para ver qué pasa en la semana.</p>}
    </aside>
  )
}

function ListaEquipos({ equipos, h, alElegir }: { equipos: Equipo[]; h: number; alElegir: (codigo: string) => void }) {
  return (
    <ul className="-mx-1.5">
      {equipos.map((q) => {
        const { estado, nota } = equipoEn(q, h)
        return (
          <li key={q.codigo}>
            <button type="button" onClick={() => alElegir(q.codigo)} className="group flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-[13px] hover:bg-hundida">
              <Punto color={estado === 'operativo' && nota ? 'var(--alerta)' : COLOR_EQUIPO[estado]} />
              <span className="min-w-0 flex-1 truncate">
                {q.corto}
                {q.flota && <span className="text-tinta-tenue">{` · ${q.flota.operativos} de ${q.flota.total}`}</span>}
              </span>
              <span className="font-mono text-[11px] text-tinta-tenue">{q.codigo}</span>
              <ArrowRight className="size-3.5 shrink-0 text-tinta-tenue opacity-0 group-hover:opacity-100" aria-hidden />
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** El área que se mira en detalle: de qué se trata, sus variables y sus equipos. */
export function PanelArea({ plano, h, alEquipo, alVolver }: { plano: Plano; h: number; alEquipo: (codigo: string) => void; alVolver: () => void }) {
  const etapas = ETAPAS_PROCESO.filter((e) => e.area === plano.area)
  const variables = etapas.flatMap((e) => e.variables)
  const equipos = plano.nodos.flatMap((n) => (n.codigo ? [EQUIPO.get(n.codigo)!] : []))
  // los que tienen algo, primero
  const con = equipos.filter((e) => equipoEn(e, h).nota)
  return (
    <aside aria-label={plano.titulo} className={caja}>
      <Encabezado
        titulo={plano.titulo}
        sobre={
          <button type="button" onClick={alVolver} className="-ml-1 inline-flex items-center gap-0.5 rounded hover:text-tinta hover:underline">
            <ChevronLeft className="size-3.5" aria-hidden />
            Todo el proceso
          </button>
        }
      />
      <div className="space-y-4 px-4 py-3.5 text-[13.5px]">
        <p className="leading-relaxed text-tinta-suave">{plano.cuenta}</p>
        <ul className="space-y-3">
          {variables.map((v) => (
            <li key={v.nombre}>
              <Medicion v={v} h={h} />
            </li>
          ))}
        </ul>
        {con.length > 0 && (
          <div>
            <h4 className={cn(titulillo, 'mb-1.5')}>Equipos con novedad</h4>
            <ListaEquipos equipos={con} h={h} alElegir={alEquipo} />
          </div>
        )}
        <p className="text-[12.5px] text-tinta-tenue">
          {equipos.length} equipos en el plano. Toca uno para ver cómo está y abrirlo en 3D.
        </p>
      </div>
    </aside>
  )
}

/** Una etapa del diagrama completo. */
export function PanelEtapa({ e, h, alCerrar, alArea, alEquipo }: { e: Etapa; h: number; alCerrar: () => void; alArea: () => void; alEquipo: (codigo: string) => void }) {
  return (
    <aside aria-label={`Ficha de ${e.nombre}`} className={caja}>
      <Encabezado sobre={nombreArea(e.area)} titulo={e.nombre} alCerrar={alCerrar} />
      <div className="space-y-4 px-4 py-3.5 text-[13.5px]">
        <p className="leading-relaxed text-tinta-suave">{e.descripcion}</p>
        <button type="button" onClick={alArea} className="flex w-full items-center justify-between gap-2 rounded-md border border-acento/40 bg-acento-tinte px-3 py-2 font-medium text-acento-hondo hover:border-acento">
          Abrir el plano de {nombreArea(e.area)?.toLowerCase()}
          <ArrowRight className="size-4" aria-hidden />
        </button>
        <ul className="space-y-3">
          {e.variables.map((v) => (
            <li key={v.nombre}>
              <Medicion v={v} h={h} />
            </li>
          ))}
        </ul>
        {e.equipos.length > 0 && (
          <div>
            <h4 className={cn(titulillo, 'mb-1.5')}>Equipos</h4>
            <ListaEquipos equipos={e.equipos} h={h} alElegir={alEquipo} />
          </div>
        )}
      </div>
    </aside>
  )
}

/** Un equipo del plano: cómo está a esa hora, qué provoca y cómo verlo de cerca. */
export function PanelEquipo({ e, h, area, alCerrar }: { e: Equipo; h: number; area?: Area; alCerrar: () => void }) {
  const { estado, nota } = equipoEn(e, h)
  const saber = saberDe(e.codigo)
  const causa = CAUSAS.find((c) => c.codigo === e.codigo)
  const { variables, propias } = medicionesDe(e.codigo)
  const inicio = desdeHora(e.codigo)
  const m = Number.isFinite(inicio) ? momento(Math.max(0, Math.floor(inicio))) : null
  return (
    <aside aria-label={`Ficha de ${e.corto}`} className={caja}>
      <Encabezado
        titulo={e.corto}
        alCerrar={alCerrar}
        sobre={
          <button type="button" onClick={alCerrar} className="-ml-1 inline-flex items-center gap-0.5 rounded hover:text-tinta hover:underline">
            <ChevronLeft className="size-3.5" aria-hidden />
            {area ? nombreArea(area) : 'Todo el proceso'}
          </button>
        }
      >
        <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-tinta-tenue">
          <PastillaEquipo estado={estado} />
          <span className="font-mono">{e.codigo}</span>
          <span>{e.nombre}</span>
        </p>
      </Encabezado>
      <div className="space-y-4 px-4 py-3.5 text-[13.5px]">
        {nota ? (
          <p className={cn('flex gap-2 rounded-md px-2.5 py-2 leading-snug', estado === 'falla' ? 'bg-falla-tinte' : 'bg-alerta-tinte')}>
            <TriangleAlert className={cn('mt-0.5 size-3.5 shrink-0', estado === 'falla' ? 'text-falla' : 'text-alerta')} aria-hidden />
            <span>{nota}</span>
          </p>
        ) : (
          m && (
            <p className="rounded-md bg-hundida px-2.5 py-2 leading-snug text-tinta-suave">
              A esta hora no tenía nada. Su novedad empieza el {m.semana} {m.dia}, cerca de las {m.hora}.
            </p>
          )
        )}
        {saber && <p className="leading-relaxed text-tinta-suave">{saber.hace}</p>}
        <a href={`#distrito/${e.sector}/${e.codigo}`} className="flex items-center justify-between gap-2 rounded-md bg-acento px-3 py-2.5 font-semibold text-sobre-acento hover:brightness-110">
          <span className="inline-flex items-center gap-2">
            <Box className="size-4" aria-hidden />
            Verlo de cerca en 3D
          </span>
          <ArrowRight className="size-4" aria-hidden />
        </a>
        {causa && nota && (
          <div>
            <h4 className={cn(titulillo, 'mb-1.5')}>Lo que provoca</h4>
            <p className="mb-2 leading-snug text-tinta-suave">{causa.porque}</p>
            <ul className="space-y-3">
              {causa.efectos.map(([id, i]) => {
                const v = ETAPA.get(id)!.variables[i]
                return (
                  <li key={v.nombre}>
                    <Medicion v={v} h={h} />
                  </li>
                )
              })}
            </ul>
          </div>
        )}
        {!(causa && nota) && variables.length > 0 && (
          <div>
            <h4 className={cn(titulillo, 'mb-2')}>{propias ? 'Lo que miden sus instrumentos' : 'Cómo va su etapa'}</h4>
            <ul className="space-y-3">
              {variables.map((v) => (
                <li key={v.nombre}>
                  <Medicion v={v} h={h} />
                </li>
              ))}
            </ul>
          </div>
        )}
        {!e.flota && (
          <a href={`#calendario/${e.codigo}`} className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 font-medium hover:bg-hundida">
            Su calendario de mantención
            <ArrowRight className="size-4" aria-hidden />
          </a>
        )}
      </div>
    </aside>
  )
}
