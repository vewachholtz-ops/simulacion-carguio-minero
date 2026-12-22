// El proceso del rajo al puerto. De lejos, el diagrama completo; al elegir un área se acerca hasta ella y se abre su plano
// detallado, con cada equipo. Una línea de tiempo deja ver cualquier hora de los últimos 7 días, y al lado se explica qué
// está moviendo las variables o cómo está lo que se eligió.
import { useCallback, useEffect, useRef, useState } from 'react'
import { EQUIPO } from '../distrito/demo'
import { cn } from '../lib/utiles'
import { AREAS_PROCESO, type Area, CORRIENTES, type Corriente, CORTE_PROCESO, ETAPA, HORA_CORTE } from './datos'
import { type Caja, cajaDe, COMPLETA, Diagrama } from './Diagrama'
import { LineaDeTiempo } from './LineaDeTiempo'
import { desvios, PanelArea, PanelCausas, PanelEquipo, PanelEtapa } from './Paneles'
import { DibujoPlano } from './Plano'
import { PLANO, PLANO_DE } from './planos'
import { COLOR_CORRIENTE } from './simbolos'

interface Mirada {
  area: Area | 'todo'
  etapa: string | null
  equipo: string | null
}

/** Lo que pide la dirección: #proceso/molienda (un área), #proceso/ciclones (una etapa) o #proceso/CI-03 (un equipo). */
function deLaDireccion(): Mirada {
  const id = /^#proceso\/([\w-]+)/.exec(location.hash)?.[1] ?? ''
  if (PLANO_DE.has(id)) return { area: PLANO_DE.get(id)!, etapa: null, equipo: id }
  // hay áreas y etapas con el mismo nombre: manda el área
  if (PLANO.has(id as Area)) return { area: id as Area, etapa: null, equipo: null }
  return { area: 'todo', etapa: ETAPA.has(id) ? id : null, equipo: null }
}

const MENOS = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** La parte del diagrama que se ve, que se mueve hasta `meta` en medio segundo. */
function useCaja(meta: Caja) {
  const [caja, setCaja] = useState(meta)
  const actual = useRef(meta)
  const [x, y, w, alto] = meta
  useEffect(() => {
    const hasta: Caja = [x, y, w, alto]
    const desde = actual.current
    const poner = (c: Caja) => {
      actual.current = c
      setCaja(c)
    }
    if (desde.every((v, i) => Math.abs(v - hasta[i]) < 0.5)) return
    if (MENOS()) return poner(hasta)
    let id = 0
    const inicio = performance.now()
    const paso = (t: number) => {
      const k = Math.min(1, (t - inicio) / 520)
      const s = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2
      poner(k < 1 ? (desde.map((v, i) => v + (hasta[i] - v) * s) as Caja) : hasta)
      if (k < 1) id = requestAnimationFrame(paso)
    }
    id = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(id)
  }, [x, y, w, alto])
  return { caja, quieta: caja.every((v, i) => Math.abs(v - meta[i]) < 0.5) }
}

export function Proceso() {
  const [{ area, etapa, equipo }, setMirada] = useState(deLaDireccion)
  const [h, setH] = useState(HORA_CORTE)
  useEffect(() => {
    const oir = () => location.hash.startsWith('#proceso') && setMirada(deLaDireccion())
    addEventListener('hashchange', oir)
    return () => removeEventListener('hashchange', oir)
  }, [])
  // la dirección lleva lo que se mira, para poder compartirlo
  const mirar = useCallback((m: Mirada) => {
    setMirada(m)
    history.replaceState(null, '', `#proceso${m.equipo ? `/${m.equipo}` : m.etapa ? `/${m.etapa}` : m.area !== 'todo' ? `/${m.area}` : ''}`)
  }, [])
  const lienzo = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  /** Si lo elegido se acaba de tocar: en el celular, su ficha queda más abajo y hay que ir a ella. */
  const tocado = useRef(false)
  const alArea = (a: Area | 'todo') => mirar({ area: a, etapa: null, equipo: null })
  const alEtapa = (id: string | null) => {
    tocado.current = !!id
    mirar({ area: 'todo', etapa: id, equipo: null })
  }
  const alEquipo = (codigo: string | null) => {
    tocado.current = !!codigo
    mirar({ area: codigo ? (PLANO_DE.get(codigo) ?? area) : area, etapa: null, equipo: codigo })
  }

  const { caja, quieta } = useCaja(area === 'todo' ? COMPLETA : cajaDe(area))
  const plano = area !== 'todo' && quieta ? PLANO.get(area) : undefined
  const abierto = !!plano
  // si el plano no cabe a lo ancho y lo elegido quedó afuera, se corre hasta él
  useEffect(() => {
    const c = lienzo.current
    const p = c?.querySelector('[aria-pressed="true"]')
    if (!c || !p || c.scrollWidth <= c.clientWidth) return
    const [a, b] = [p.getBoundingClientRect(), c.getBoundingClientRect()]
    if (a.left >= b.left && a.right <= b.right) return
    c.scrollTo({ left: c.scrollLeft + a.left + a.width / 2 - b.left - b.width / 2, behavior: MENOS() ? 'auto' : 'smooth' })
  }, [equipo, etapa, abierto])
  useEffect(() => {
    if (!tocado.current) return
    tocado.current = false
    if (!matchMedia('(min-width: 1280px)').matches) panel.current?.scrollIntoView({ block: 'nearest', behavior: MENOS() ? 'auto' : 'smooth' })
  }, [equipo, etapa])
  const { fuera } = desvios(h)
  const e = equipo ? EQUIPO.get(equipo) : undefined
  const deEtapa = etapa ? ETAPA.get(etapa) : undefined

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div className="max-w-[72ch]">
          <h2 id="proceso-titulo" className="ancha text-[1.6rem] leading-tight font-bold tracking-[-0.01em] sm:text-[1.9rem]">
            El proceso, del rajo al puerto
          </h2>
          <p className="mt-1 text-[14.5px] leading-relaxed text-tinta-suave">Elige un área para abrir su plano, toca un equipo para ver cómo está, o dale play a la semana para ver cuándo empezó cada problema.</p>
        </div>
        <p className="inline-flex items-center gap-2 rounded-md border border-alerta/40 bg-alerta-tinte px-2.5 py-1.5 text-[12.5px] text-tinta-suave">
          <span className="font-bold tracking-[0.08em] text-alerta">DEMO</span>
          Cifras y equipos ilustrativos · corte {CORTE_PROCESO}
        </p>
      </div>

      <div role="tablist" aria-label="Áreas del proceso" className="mb-3 flex flex-wrap gap-1.5">
        {AREAS_PROCESO.map((a) => (
          <button
            key={a.id}
            role="tab"
            type="button"
            aria-selected={area === a.id}
            onClick={() => alArea(a.id)}
            className={cn('h-8 rounded-md border px-3 text-[13px] text-tinta-suave hover:bg-hundida hover:text-tinta', area === a.id && 'border-acento bg-acento-tinte font-semibold text-acento-hondo')}
          >
            {a.nombre}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="min-w-0 rounded-lg border bg-superficie sombra-suave">
          <LineaDeTiempo h={h} alMover={setH} />
          <div ref={lienzo} className="overflow-x-auto">
            {plano ? <DibujoPlano key={plano.area} plano={plano} h={h} elegido={equipo} alElegir={alEquipo} /> : <Diagrama caja={caja} h={h} elegida={etapa} alElegir={alEtapa} />}
          </div>
          <Leyenda fuera={fuera} />
        </div>
        <div ref={panel} className="min-w-0 scroll-mt-32 scroll-mb-4">
          {e ? (
            <PanelEquipo e={e} h={h} area={area === 'todo' ? undefined : area} alCerrar={() => alArea(area)} />
          ) : deEtapa ? (
            <PanelEtapa e={deEtapa} h={h} alCerrar={() => alEtapa(null)} alArea={() => alArea(deEtapa.area)} alEquipo={alEquipo} />
          ) : area !== 'todo' ? (
            <PanelArea plano={PLANO.get(area)!} h={h} alEquipo={alEquipo} alVolver={() => alArea('todo')} />
          ) : (
            <PanelCausas h={h} alEtapa={alEtapa} alEquipo={alEquipo} />
          )}
        </div>
      </div>
    </div>
  )
}

function Leyenda({ fuera }: { fuera: number }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-2.5 text-[12px] text-tinta-suave">
      {(Object.keys(CORRIENTES) as Corriente[]).map((c) => (
        <span key={c} className="inline-flex items-center gap-1.5">
          <span className="inline-block h-[3px] w-5 rounded-full" style={{ background: COLOR_CORRIENTE[c] }} aria-hidden />
          {CORRIENTES[c]}
        </span>
      ))}
      <span className="font-semibold text-falla">▲▼ fuera de rango{fuera ? ` (${fuera} a esta hora)` : ''}</span>
    </div>
  )
}
