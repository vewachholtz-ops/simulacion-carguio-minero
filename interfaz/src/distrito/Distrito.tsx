// La vista del distrito: el relieve real de Escondida en 3D con sus sectores, la lista de sectores con cómo va cada uno
// contra el plan, la ficha del elegido y su gráfico mes a mes. Todo lee del mismo modelo DEMO (demo.ts).
import { Mountain, Sun, Sunset, Moon, Maximize2, Box, Map as Plano } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Grafico } from '../componentes/Grafico'
import { cn } from '../lib/utiles'
import { CORTE, DISTRITO, ESTADOS, type Kpi, type SectorDemo } from './demo'
import { Escenario3D } from './Escenario3D'
import type { Luz } from './escena'
import { Ficha } from './Ficha'
import { meses } from './grafico'
import { AREAS } from './sectores'
import { COLOR_ESTADO, PastillaEstado, Punto, porcentaje, valor } from './ui'

const LUCES: { id: Luz; texto: string; icono: typeof Sun }[] = [
  { id: 'dia', texto: 'Día', icono: Sun },
  { id: 'atardecer', texto: 'Tarde', icono: Sunset },
  { id: 'noche', texto: 'Noche', icono: Moon },
]

/** El sector que pide la dirección (#distrito/rajo-norte), si existe. */
function sectorDeLaDireccion() {
  const id = /^#distrito\/([\w-]+)/.exec(location.hash)?.[1]
  return id && DISTRITO.sectores.some((s) => s.def.id === id) ? id : null
}

export function Distrito() {
  const d = DISTRITO
  const [seleccion, setSeleccion] = useState<string | null>(sectorDeLaDireccion)
  useEffect(() => {
    const oir = () => {
      const id = sectorDeLaDireccion()
      if (id) setSeleccion(id)
    }
    addEventListener('hashchange', oir)
    return () => removeEventListener('hashchange', oir)
  }, [])
  const [luz, setLuz] = useState<Luz>(() => (document.documentElement.classList.contains('dark') ? 'noche' : 'dia'))
  const [planta, setPlanta] = useState(false)
  const [general, setGeneral] = useState(0)
  const elegido = d.sectores.find((s) => s.def.id === seleccion) ?? null
  const elegir = useCallback((id: string | null) => {
    setSeleccion(id)
    // la dirección lleva el sector, para poder compartirlo
    history.replaceState(null, '', id ? `#distrito/${id}` : '#distrito')
    if (!id) setGeneral((g) => g + 1)
  }, [])
  const area = elegido && AREAS.find((a) => a.id === elegido.def.area)

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div className="max-w-[70ch]">
          <p className="mb-1 text-[11.5px] font-semibold tracking-[0.1em] text-tinta-tenue uppercase">Minera Escondida · Región de Antofagasta</p>
          <h1 id="distrito-titulo" className="ancha text-[1.6rem] leading-tight font-bold tracking-[-0.01em] sm:text-[1.9rem]">
            El distrito en 3D
          </h1>
          <p className="mt-1 text-[14.5px] leading-relaxed text-tinta-suave">
La mina como se ve desde el satélite, puesta sobre su relieve real: los dos rajos, las concentradoras, las pilas y el tranque de
            relaves. Elige un sector para ir a él y ver cómo va contra el plan.
          </p>
        </div>
        <p className="inline-flex items-center gap-2 rounded-md border border-alerta/40 bg-alerta-tinte px-2.5 py-1.5 text-[12.5px] text-tinta-suave">
          <span className="font-bold tracking-[0.08em] text-alerta">DEMO</span>
          Cifras ilustrativas · corte {CORTE.texto}
        </p>
      </div>

      <div className="grid overflow-hidden rounded-lg border bg-superficie sombra-suave lg:h-[min(82vh,56rem)] lg:min-h-[38rem] lg:grid-cols-[20rem_minmax(0,1fr)]">
        <Lista sectores={d.sectores} cobre={d.cobreFino} seleccion={seleccion} alElegir={elegir} className="order-2 border-t lg:order-1 lg:border-t-0 lg:border-r" />

        <div className="relative order-1 h-[68vh] min-h-[26rem] overflow-hidden lg:order-2 lg:h-auto" data-escenario style={{ background: FONDOS[luz] }}>
          <Escenario3D sectores={d.sectores} seleccion={seleccion} luz={luz} planta={planta} general={general} alElegir={elegir} />

          <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-start justify-between gap-2">
            <nav data-tapa aria-label="Dónde estás" className="pointer-events-auto flex items-center gap-1 rounded-md border bg-superficie/92 px-2.5 py-1.5 text-[12.5px] backdrop-blur">
              <button type="button" onClick={() => elegir(null)} className={cn('font-medium', elegido ? 'text-tinta-suave hover:text-tinta' : 'text-tinta')}>
                Escondida
              </button>
              {elegido && (
                <>
                  <span className="text-tinta-tenue">/</span>
                  <span className="text-tinta-suave">{area?.nombre}</span>
                  <span className="text-tinta-tenue">/</span>
                  <span className="font-semibold">{elegido.def.nombre}</span>
                </>
              )}
            </nav>
            <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
              <Segmentos etiqueta="Luz" opciones={LUCES} valor={luz} alCambiar={setLuz} />
              <Segmentos
                etiqueta="Cámara"
                opciones={[
                  { id: '3d', texto: '3D', icono: Box },
                  { id: 'planta', texto: 'Planta', icono: Plano },
                ]}
                valor={planta ? 'planta' : '3d'}
                alCambiar={(v) => setPlanta(v === 'planta')}
              />
              <button
                type="button"
                onClick={() => elegir(null)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-superficie/92 px-2.5 text-[12.5px] font-medium backdrop-blur hover:bg-hundida"
              >
                <Maximize2 className="size-3.5" aria-hidden />
                Vista general
              </button>
            </div>
          </div>

          {elegido && <Ficha s={elegido} alCerrar={() => elegir(null)} className="absolute top-14 right-3 bottom-3 hidden w-[22rem] xl:flex" />}

          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-3">
            <TarjetaGrafico s={elegido} cobre={d.cobreFino} className="pointer-events-auto w-full max-w-[31rem]" />
            <Leyenda className={cn('pointer-events-auto hidden md:block', elegido && 'xl:hidden')} />
          </div>
        </div>
      </div>

      {elegido && <Ficha s={elegido} alCerrar={() => elegir(null)} className="mt-3 xl:hidden" />}

      <p className="mt-3 max-w-[90ch] text-[12.5px] leading-relaxed text-tinta-tenue">
        Foto: Sentinel-2, 18 de diciembre de 2026, 10 m por píxel (contiene datos modificados de Copernicus Sentinel 2026). Relieve:
        Copernicus GLO-30, tomado entre 2011 y 2015, con la altura exagerada 1,5 veces. La mina cambió desde
        entonces: los rajos se rehicieron siguiendo los bancos y los caminos de la foto, y su profundidad es estimada. Los edificios, las
        piscinas y los embalses están sobre su huella en la foto; sus alturas y lo que tienen adentro son ilustrativos, igual que el color del
        desierto más allá de la foto. Equipos, planes y cifras son DEMO: no son datos de
        la compañía.
      </p>
    </div>
  )
}

/** El color de fondo mientras carga la escena. */
const FONDOS: Record<Luz, string> = {
  dia: 'linear-gradient(180deg, #d9e5ee 0%, #eef0ef 55%, #f3efe8 100%)',
  atardecer: 'linear-gradient(180deg, #5b6386 0%, #c98b7a 55%, #f0c59a 100%)',
  noche: 'linear-gradient(180deg, #070b14 0%, #121a29 60%, #1b2232 100%)',
}

function Segmentos<T extends string>({
  etiqueta,
  opciones,
  valor: actual,
  alCambiar,
}: {
  etiqueta: string
  opciones: { id: T; texto: string; icono: typeof Sun }[]
  valor: T
  alCambiar: (v: T) => void
}) {
  return (
    <div data-tapa role="radiogroup" aria-label={etiqueta} className="inline-flex h-8 items-center rounded-md border bg-superficie/92 p-0.5 backdrop-blur">
      {opciones.map(({ id, texto, icono: Icono }) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={actual === id}
          onClick={() => alCambiar(id)}
          className={cn(
            'inline-flex h-full items-center gap-1 rounded-[5px] px-2 text-[12.5px] text-tinta-suave hover:text-tinta',
            actual === id && 'bg-hundida font-semibold text-tinta',
          )}
        >
          <Icono className="size-3.5" aria-hidden />
          {texto}
        </button>
      ))}
    </div>
  )
}

function Lista({
  sectores,
  cobre,
  seleccion,
  alElegir,
  className,
}: {
  sectores: SectorDemo[]
  cobre: Kpi
  seleccion: string | null
  alElegir: (id: string | null) => void
  className?: string
}) {
  return (
    <nav aria-label="Sectores del distrito" className={cn('min-h-0 overflow-y-auto bg-superficie p-3', className)}>
      <button
        type="button"
        aria-pressed={seleccion === null}
        onClick={() => alElegir(null)}
        className={cn('mb-3 w-full rounded-md border p-3 text-left hover:bg-hundida/60', seleccion === null && 'border-acento ring-2 ring-acento/25')}
      >
        <span className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[12px] font-semibold tracking-[0.06em] text-tinta-tenue uppercase">
            <Mountain className="size-3.5 text-acento" aria-hidden />
            Distrito completo
          </span>
          <PastillaEstado estado={cobre.estado} />
        </span>
        <span className="mt-1.5 block">
          <span className="ancha cifras text-[20px] font-bold">{porcentaje(cobre.cumplimiento)}</span>
          <span className="ml-1.5 text-[12.5px] text-tinta-suave">del plan de cobre fino</span>
        </span>
        <span className="cifras block text-[12px] text-tinta-tenue">
          {valor(cobre, cobre.realMes)} de {valor(cobre, cobre.planMes)} en diciembre, al día {CORTE.dia}
        </span>
      </button>

      {AREAS.map((a) => {
        const lista = sectores.filter((s) => s.def.area === a.id)
        if (!lista.length) return null
        return (
          <div key={a.id} className="mb-3 last:mb-0">
            <h3 className="mb-1.5 px-1 text-[11px] font-semibold tracking-[0.1em] text-tinta-tenue uppercase">{a.nombre}</h3>
            <ul className="space-y-1.5">
              {lista.map((s) => (
                <li key={s.def.id}>
                  <TarjetaSector s={s} elegido={s.def.id === seleccion} alElegir={() => alElegir(s.def.id === seleccion ? null : s.def.id)} />
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}

function TarjetaSector({ s, elegido, alElegir }: { s: SectorDemo; elegido: boolean; alElegir: () => void }) {
  const k = s.kpi
  const novedad = s.alertas[0]?.equipo ?? s.equipos.find((e) => e.estado !== 'operativo')?.codigo
  return (
    <button
      type="button"
      aria-pressed={elegido}
      onClick={alElegir}
      className={cn(
        'grid w-full grid-cols-[4.25rem_minmax(0,1fr)] items-center gap-2.5 rounded-md border border-l-[3px] p-1.5 pr-2.5 text-left transition-colors hover:bg-hundida/60',
        elegido && 'bg-acento-tinte/60 ring-2 ring-acento/30',
      )}
      style={{ borderLeftColor: COLOR_ESTADO[k.estado] }}
    >
      <img src={`./distrito/miniaturas/${s.def.id}.webp`} alt="" loading="lazy" className="h-12 w-[4.25rem] rounded-[4px] object-cover" />
      <span className="min-w-0">
        <span className="block truncate text-[13px] leading-tight font-semibold">{s.def.nombre}</span>
        <span className="mt-0.5 flex items-baseline gap-1.5 text-[12px]">
          <span className="cifras font-semibold" style={{ color: COLOR_ESTADO[k.estado] }}>
            {porcentaje(k.cumplimiento)}
          </span>
          <span className="truncate text-tinta-tenue">{k.nombre.toLowerCase()}</span>
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-tinta-suave">
          <Punto color={COLOR_ESTADO[k.estado]} className="size-1.5" />
          {ESTADOS[k.estado].texto}
          {novedad && <span className="truncate text-tinta-tenue">· {novedad}</span>}
        </span>
      </span>
    </button>
  )
}

function TarjetaGrafico({ s, cobre, className }: { s: SectorDemo | null; cobre: Kpi; className?: string }) {
  const k = s?.kpi ?? cobre
  const titulo = s ? `${k.nombre} · ${s.def.corto}` : 'Cobre fino del distrito'
  const dibujar = useCallback((ancho: number) => meses(ancho, k), [k])
  return (
    <figure data-tapa className={cn('m-0 rounded-lg border bg-superficie/95 px-3 pt-2.5 pb-1 shadow-[0_4px_20px_rgb(0_0_0/0.08)] backdrop-blur', className)}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <span className="text-[12.5px] font-semibold">
          {titulo} <span className="font-normal text-tinta-tenue">· {k.unidad} por mes</span>
        </span>
        <span className="cifras text-[11.5px] text-tinta-tenue">
          dic. al {CORTE.dia}: <strong className="font-semibold text-tinta">{valor(k, k.realMes)}</strong> de {valor(k, k.planMes)} ·{' '}
          <span style={{ color: COLOR_ESTADO[k.estado] }} className="font-semibold">
            {porcentaje(k.cumplimiento)}
          </span>
        </span>
      </figcaption>
      <Grafico dibujar={dibujar} etiqueta={`${titulo}: lo real y el plan de cada mes de 2026`} />
      <p className="-mt-0.5 mb-1 flex items-center gap-3 text-[11px] text-tinta-tenue">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2.5 w-2 rounded-[1.5px] bg-dato" aria-hidden /> Real
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-[2px] w-3 bg-tinta" aria-hidden /> Plan
        </span>
        <span>Diciembre, a la fecha</span>
      </p>
    </figure>
  )
}

function Leyenda({ className }: { className?: string }) {
  return (
    <div data-tapa className={cn('rounded-lg border bg-superficie/92 px-3 py-2 text-[11.5px] sombra-suave backdrop-blur', className)}>
      <p className="mb-1 font-semibold tracking-[0.06em] text-tinta-tenue uppercase">Contra el plan</p>
      {(Object.keys(ESTADOS) as (keyof typeof ESTADOS)[]).map((e) => (
        <p key={e} className="flex items-center gap-1.5 text-tinta-suave">
          <Punto color={COLOR_ESTADO[e]} />
          <span className="font-medium text-tinta">{ESTADOS[e].texto}</span> {ESTADOS[e].umbral}
        </p>
      ))}
    </div>
  )
}
