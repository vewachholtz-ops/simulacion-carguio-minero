// El relieve 3D en la página: carga la grilla y las texturas una sola vez, arma la escena y pone encima las etiquetas
// de los sectores (botones de verdad, que siguen a su punto del terreno y se ocultan si un cerro las tapa o si chocan
// con otra más importante). Sin WebGL, muestra el plano del distrito con los sectores encima.
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { cn } from '../lib/utiles'
import type { SectorDemo } from './demo'
import { type EnPantalla, EscenaDistrito, type Luz } from './escena'
import { construirInstalaciones, type AnclaEquipo } from './instalaciones'
import lugares from './lugares.json'
import { type DefRajo, type RajoTallado, tallarRajos } from './rajos'
import { aEscena, cargarRelieve, type Relieve, yBorde } from './relieve'
import type { TexturasTerreno } from './terreno'
import { COLOR_EQUIPO, COLOR_ESTADO, Punto } from './ui'

const BASE = './distrito/'

let recursos: Promise<{ relieve: Relieve; texturas: TexturasTerreno; rajos: RajoTallado[] }> | null = null

function cargar() {
  recursos ??= (async () => {
    const cargador = new THREE.TextureLoader()
    const [relieve, color, normales, entorno, entornoNormales] = await Promise.all([
      cargarRelieve(BASE),
      ...['color', 'normales', 'entorno', 'entorno-normales'].map((x) => cargador.loadAsync(`${BASE}${x}.webp`)),
    ])
    // los rajos se tallan una vez: la cota de la escena (etiquetas, equipos) ya sale de los bancos
    const defs = lugares.areas.filter((a) => a.tipo === 'rajo') as unknown as DefRajo[]
    const rajos = tallarRajos(relieve, defs)
    return { relieve, texturas: { color, normales, entorno, entornoNormales }, rajos }
  })()
  recursos.catch(() => (recursos = null))
  return recursos
}

const ORDEN = { 'bajo-plan': 0, atencion: 1, 'en-plan': 2 } as const
/** La ficha del sector tapa la derecha del escenario en pantallas anchas: 22rem más su margen. */
const ANCHO_FICHA = 22 * 16 + 24
const ANCHA = typeof window === 'undefined' ? ({ matches: false } as MediaQueryList) : window.matchMedia('(min-width: 1280px)')

export function Escenario3D({
  sectores,
  seleccion,
  luz,
  planta,
  general,
  alElegir,
}: {
  sectores: SectorDemo[]
  seleccion: string | null
  luz: Luz
  planta: boolean
  /** Cambia cada vez que se pide volver a la vista general. */
  general: number
  alElegir: (id: string | null) => void
}) {
  const brujula = useRef<HTMLDivElement>(null)
  const caja = useRef<HTMLDivElement>(null)
  const escena = useRef<EscenaDistrito | null>(null)
  const relieve = useRef<Relieve | null>(null)
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'sin-webgl' | 'error'>('cargando')
  const [error, setError] = useState('')
  const etiquetas = useRef(new Map<string, HTMLButtonElement>())
  const chips = useRef(new Map<string, HTMLElement>())
  const [anclasEquipos, setAnclasEquipos] = useState<AnclaEquipo[]>([])
  const equipo = useMemo(() => new Map(sectores.flatMap((s) => s.equipos.map((e) => [e.codigo, e] as const))), [sectores])

  const prioridad = useMemo(() => {
    const p = new Map<string, number>()
    for (const s of sectores) p.set(s.def.id, ORDEN[s.kpi.estado])
    return p
  }, [sectores])

  useEffect(() => {
    let vivo = true
    const el = caja.current
    if (!el) return
    cargar()
      .then(({ relieve: r, texturas, rajos }) => {
        if (!vivo) return
        relieve.current = r
        try {
          escena.current = new EscenaDistrito(el, r, texturas, rajos)
        } catch {
          setEstado('sin-webgl')
          return
        }
        const inst = construirInstalaciones(
          r,
          sectores.flatMap((s) => s.equipos.map((e) => ({ codigo: e.codigo, sector: e.sector }))),
        )
        escena.current.agregar(inst)
        escena.current.ponerAnclas([
          ...sectores.map((s) => {
            const { x, z } = aEscena(r, s.def.lon, s.def.lat)
            return { id: s.def.id, x, z, alto: 20, ojo: yBorde(r, x, z, s.def.radioM) + 40 }
          }),
          ...inst.anclas.map((a) => ({ id: `e:${a.codigo}`, x: a.x, y: a.y, z: a.z })),
        ])
        setAnclasEquipos(inst.anclas)
        setEstado('listo')
      })
      .catch((e: unknown) => {
        if (!vivo) return
        setError(e instanceof Error ? e.message : String(e))
        setEstado('error')
      })
    return () => {
      vivo = false
      escena.current?.liberar()
      escena.current = null
    }
  }, [sectores])

  // las etiquetas siguen a su punto en cada cuadro, sin pasar por React
  useEffect(() => {
    const e = escena.current
    if (!e || estado !== 'listo') return
    const anchoLibre = () => (caja.current?.clientWidth ?? 0) - (seleccion && ANCHA.matches ? ANCHO_FICHA : 0) - 4
    return e.alDibujar((lista: EnPantalla[]) => {
      // las tarjetas y los botones que van encima del mapa también ocupan lugar
      const marcoCaja = caja.current?.getBoundingClientRect()
      const ocupadas: DOMRect[] = marcoCaja
        ? [...(caja.current?.closest('[data-escenario]')?.querySelectorAll('[data-tapa]') ?? [])].map((t) => {
            const b = t.getBoundingClientRect()
            return new DOMRect(b.x - marcoCaja.x, b.y - marcoCaja.y, b.width, b.height)
          })
        : []
      if (brujula.current) brujula.current.style.transform = `rotate(${e.azimut}rad)`
      const choca = (c: DOMRect) =>
        ocupadas.some((o) => !(c.right < o.left - 4 || c.left > o.right + 4 || c.bottom < o.top - 3 || c.top > o.bottom + 3))
      // primero los equipos del sector elegido (los que tienen algo, antes); después los sectores, de peor a mejor
      const turno = (id: string) => (id.startsWith('e:') ? (equipo.get(id.slice(2))?.estado === 'operativo' ? 1 : 0) : 2 + (prioridad.get(id) ?? 3))
      const orden = [...lista].sort((a, b) => turno(a.id) - turno(b.id) || a.distancia - b.distancia)
      const deCerca = lista.some((p) => p.id === seleccion && p.distancia < 9000)
      for (const p of orden) {
        if (p.id.startsWith('e:')) {
          const chip = chips.current.get(p.id)
          if (!chip) continue
          const c = chip.firstElementChild as HTMLElement | null
          const ancho = c?.offsetWidth ?? 0
          const alto = c?.offsetHeight ?? 0
          const marco = new DOMRect(p.x - ancho / 2, p.y - alto, ancho, alto)
          const ver =
            p.visible && chip.dataset.sector === seleccion && p.distancia < 9000 && marco.left > 4 && marco.right < anchoLibre() && !choca(marco)
          chip.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`
          chip.style.opacity = ver ? '1' : '0'
          if (ver) ocupadas.push(marco)
          continue
        }
        const el = etiquetas.current.get(p.id)
        if (!el) continue
        const chip = el.lastElementChild as HTMLElement | null
        const ancho = chip?.offsetWidth ?? 0
        const alto = chip?.offsetHeight ?? 0
        const marco = new DOMRect(p.x - ancho / 2, p.y - alto - 26, ancho, alto)
        // la etiqueta entera tiene que caber: ni cortada arriba ni debajo de la ficha del sector
        const cabe = marco.top > 4 && marco.left > 4 && marco.right < anchoLibre()
        // de cerca, el nombre del sector elegido sobra: lo dicen la ficha y el camino de arriba
        const ver = p.visible && cabe && !choca(marco) && !(deCerca && p.id === seleccion)
        el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`
        // las de más abajo van encima: así su cartel tapa el palito de las de más arriba
        el.style.zIndex = String(Math.round(p.y))
        el.style.opacity = ver ? '1' : '0'
        el.style.pointerEvents = ver ? 'auto' : 'none'
        if (ver) ocupadas.push(marco)
      }
    })
  }, [estado, seleccion, prioridad, equipo])

  useEffect(() => {
    const e = escena.current
    const r = relieve.current
    if (!e || !r || estado !== 'listo') return
    const s = sectores.find((x) => x.def.id === seleccion)
    if (!s) {
      e.marcar(null, '')
      return
    }
    const { x, z } = aEscena(r, s.def.lon, s.def.lat)
    e.marcar({ x, z, radio: s.def.radioM }, '#ffffff')
    e.volarA(x, z, s.def.radioM)
  }, [seleccion, estado, sectores])

  useEffect(() => {
    if (estado === 'listo') escena.current?.ponerLuz(luz)
  }, [luz, estado])

  // en pantallas anchas la ficha tapa la derecha de la vista: el sector elegido queda al centro de lo visible
  useEffect(() => {
    const e = escena.current
    if (!e || estado !== 'listo') return
    const ancha = matchMedia('(min-width: 1280px)')
    const aplicar = () => e.tapar(seleccion && ancha.matches ? ANCHO_FICHA : 0)
    aplicar()
    ancha.addEventListener('change', aplicar)
    return () => ancha.removeEventListener('change', aplicar)
  }, [seleccion, estado])

  useEffect(() => {
    if (estado === 'listo') escena.current?.verDesdeArriba(planta)
  }, [planta, estado])

  useEffect(() => {
    if (general && estado === 'listo') escena.current?.vistaGeneral()
  }, [general, estado])

  if (estado === 'sin-webgl') return <PlanoSinWebgl sectores={sectores} seleccion={seleccion} alElegir={alElegir} />

  return (
    <div className="absolute inset-0">
      <div
        ref={caja}
        className="absolute inset-0"
        role="img"
        aria-label="El distrito Escondida en 3D: relieve real con los rajos, las plantas, las pilas y el tranque de relaves. Los sectores se eligen en la lista."
      />
      {estado === 'listo' && (
        <div
          data-tapa
          title="El norte"
          className="absolute top-32 left-3 grid size-9 place-items-center rounded-full border bg-superficie/92 backdrop-blur sm:top-14"
        >
          <div ref={brujula} className="flex flex-col items-center leading-none text-tinta">
            <svg viewBox="0 0 10 9" className="h-2 w-2.5 fill-falla" aria-hidden>
              <path d="M5 0 10 9 5 7 0 9z" />
            </svg>
            <span className="text-[10.5px] font-bold">N</span>
          </div>
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 isolate overflow-hidden" aria-hidden>
        {sectores.map((s) => (
          <button
            key={s.def.id}
            ref={(el) => {
              if (el) etiquetas.current.set(s.def.id, el)
              else etiquetas.current.delete(s.def.id)
            }}
            type="button"
            tabIndex={-1}
            onClick={() => alElegir(s.def.id === seleccion ? null : s.def.id)}
            className="absolute top-0 left-0 opacity-0 transition-opacity duration-200"
            style={{ willChange: 'transform' }}
          >
            {/* el tallo baja hasta el punto del terreno */}
            <span className="absolute top-0 left-0 h-[26px] w-px -translate-y-[26px] bg-tinta/55" />
            <span className="absolute top-0 left-0 size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-superficie" style={{ background: COLOR_ESTADO[s.kpi.estado] }} />
            <span
              className={cn(
                'absolute bottom-[26px] left-0 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-md border bg-superficie/95 px-2 py-1 text-[12px] leading-none font-semibold shadow-[0_1px_2px_rgb(0_0_0/0.12)] backdrop-blur',
                s.def.id === seleccion && 'border-acento ring-2 ring-acento/30',
              )}
            >
              <Punto color={COLOR_ESTADO[s.kpi.estado]} className="size-1.5" />
              {s.def.corto}
              <span className="font-normal text-tinta-tenue tabular-nums">{Math.round(s.kpi.cumplimiento * 100)}%</span>
            </span>
          </button>
        ))}
        {anclasEquipos.map((a) => {
          const e = equipo.get(a.codigo)
          if (!e) return null
          return (
            <span
              key={a.codigo}
              ref={(el) => {
                if (el) chips.current.set(`e:${a.codigo}`, el)
                else chips.current.delete(`e:${a.codigo}`)
              }}
              data-sector={a.sector}
              className="absolute top-0 left-0 opacity-0 transition-opacity duration-200"
              style={{ willChange: 'transform' }}
            >
              <span
                className="absolute bottom-1 left-0 flex -translate-x-1/2 items-center gap-1 rounded border bg-superficie/95 px-1.5 py-[3px] font-mono text-[10.5px] leading-none font-semibold whitespace-nowrap shadow-[0_1px_2px_rgb(0_0_0/0.15)]"
                title={e.nota ?? e.nombre}
              >
                <Punto color={COLOR_EQUIPO[e.estado]} className="size-1.5" />
                {e.codigo}
              </span>
            </span>
          )
        })}
      </div>
      {estado !== 'listo' && (
        <div className="absolute inset-0 grid place-items-center text-[13.5px] text-tinta-suave">
          {estado === 'cargando' ? 'Cargando el relieve…' : `No se pudo cargar el relieve: ${error}`}
        </div>
      )}
    </div>
  )
}

/** Sin WebGL: el plano del distrito (la misma textura del relieve) con los sectores encima. */
function PlanoSinWebgl({ sectores, seleccion, alElegir }: { sectores: SectorDemo[]; seleccion: string | null; alElegir: (id: string | null) => void }) {
  const [r, setR] = useState<Relieve | null>(null)
  useEffect(() => {
    cargarRelieve(BASE).then(setR, () => undefined)
  }, [])
  return (
    <div className="absolute inset-0 grid place-items-center overflow-hidden bg-hundida p-4">
      <div className="relative h-full max-h-full" style={{ aspectRatio: r ? `${r.ladoX} / ${r.ladoZ}` : '2 / 3' }}>
        <img src={`${BASE}color.webp`} alt="Plano del distrito" className="absolute inset-0 size-full rounded-md object-cover" />
        {r &&
          sectores.map((s) => {
            const { x, z } = aEscena(r, s.def.lon, s.def.lat)
            return (
              <button
                key={s.def.id}
                type="button"
                onClick={() => alElegir(s.def.id === seleccion ? null : s.def.id)}
                className={cn('absolute -translate-x-1/2 -translate-y-1/2 rounded-md border bg-superficie/95 px-1.5 py-0.5 text-[11.5px] font-semibold', s.def.id === seleccion && 'border-acento')}
                style={{ left: `${(x / r.ladoX + 0.5) * 100}%`, top: `${(z / r.ladoZ + 0.5) * 100}%` }}
              >
                {s.def.corto}
              </button>
            )
          })}
      </div>
    </div>
  )
}
