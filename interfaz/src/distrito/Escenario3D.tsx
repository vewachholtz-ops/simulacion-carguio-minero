// El relieve 3D en la página: carga la grilla y las texturas una sola vez, arma la escena y pone encima las etiquetas de los
// sectores, de los equipos y de las partes del equipo que se mira (botones de verdad, que siguen a su punto y se ocultan si
// un cerro los tapa o si chocan con otro más importante). Todo se puede tocar: un equipo, o el suelo de un sector. Hay dos
// lugares, la mina y el puerto, cada uno con su relieve. Sin WebGL, muestra el plano del distrito con los sectores encima.
import { Mountain, Ship } from 'lucide-react'
import { type PointerEvent, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { cn } from '../lib/utiles'
import { type Equipo, ESTADOS_EQUIPO, type SectorDemo } from './demo'
import type { Parte } from './equipos'
import { type Ancla, type EnPantalla, EscenaDistrito, LUGARES_ESCENA, type Luz, type NombreLugar, type Tocado, type Vista } from './escena'
import { construirInstalaciones, type Instalaciones } from './instalaciones'
import lugares from './lugares.json'
import { construirPuerto } from './puerto'
import { type DefRajo, type RajoTallado, tallarRajos } from './rajos'
import { aEscena, cargarRelieve, type Relieve, yBorde } from './relieve'
import type { TexturasTerreno } from './terreno'
import { COLOR_EQUIPO, COLOR_ESTADO, Punto } from './ui'

const BASE: Record<NombreLugar, string> = { mina: './distrito/', puerto: './distrito/puerto/' }

type Recursos = Promise<{ relieve: Relieve; texturas: TexturasTerreno; rajos: RajoTallado[] }>
const recursos = new Map<NombreLugar, Recursos>()

function cargar(lugar: NombreLugar): Recursos {
  const listos = recursos.get(lugar)
  if (listos) return listos
  const nuevos = (async () => {
    const cargador = new THREE.TextureLoader()
    const base = BASE[lugar]
    const [relieve, color, normales, entorno, entornoNormales] = await Promise.all([
      cargarRelieve(base),
      ...['color', 'normales', 'entorno', 'entorno-normales'].map((x) => cargador.loadAsync(`${base}${x}.webp`)),
    ])
    // los rajos se afinan una vez: la cota de la escena (etiquetas, equipos) ya sale de esa grilla
    const defs = lugar === 'mina' ? (lugares.areas.filter((a) => a.tipo === 'rajo') as unknown as DefRajo[]) : []
    return { relieve, texturas: { color, normales, entorno, entornoNormales }, rajos: tallarRajos(relieve, defs) }
  })()
  recursos.set(lugar, nuevos)
  nuevos.catch(() => recursos.delete(lugar))
  return nuevos
}

/** Hacia dónde queda el otro lugar, en el borde del encuadre: su etiqueta lleva hasta allá. */
const SALIDA: Record<NombreLugar, { x: number; z: number }> = { mina: { x: -8700, z: -2600 }, puerto: { x: 1500, z: 1500 } }

const ORDEN = { 'bajo-plan': 0, atencion: 1, 'en-plan': 2 } as const
/** La ficha tapa la derecha del escenario en pantallas anchas: 23rem más su margen. */
export const ANCHO_FICHA = 23 * 16 + 24
const ANCHA = typeof window === 'undefined' ? ({ matches: false } as MediaQueryList) : window.matchMedia('(min-width: 1280px)')

/** Lo que dice la etiqueta de un sector, según qué se esté mirando. */
export interface Rotulo {
  texto: string
  color: string
}

export interface Parada {
  vista: Vista
  sector?: string
  equipo?: string
}

export function Escenario3D({
  lugar,
  sectores: todos,
  rotulos,
  seleccion,
  equipo: codigo,
  rombos,
  luz,
  planta,
  general,
  zoom,
  parada,
  alElegir,
  alElegirEquipo,
  alListo,
}: {
  /** Qué relieve se ve. Al cambiar, la escena se arma de nuevo. */
  lugar: NombreLugar
  sectores: SectorDemo[]
  rotulos: Map<string, Rotulo>
  seleccion: string | null
  /** El código del equipo que se mira de cerca. */
  equipo: string | null
  /** Marcar todos los equipos con un rombo del color de su estado. */
  rombos: boolean
  luz: Luz
  planta: boolean
  /** Cambia cada vez que se pide volver a la vista general. */
  general: number
  /** Cambia cada vez que se pide acercar (positivo) o alejar (negativo). */
  zoom: { n: number; factor: number }
  /** La parada del recorrido, si se está haciendo. */
  parada: Parada | null
  alElegir: (id: string | null) => void
  alElegirEquipo: (codigo: string | null) => void
  /** Avisa si el lugar ya se ve, o si todavía está cargando o la cámara va en camino: el recorrido espera. */
  alListo: (listo: boolean) => void
}) {
  const brujula = useRef<HTMLDivElement>(null)
  const caja = useRef<HTMLDivElement>(null)
  const escena = useRef<EscenaDistrito | null>(null)
  const inst = useRef<Instalaciones | null>(null)
  const relieve = useRef<Relieve | null>(null)
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'sin-webgl' | 'error'>('cargando')
  /** Sube cada vez que queda lista una escena: al cambiar de lugar es otra, y todo se le aplica de nuevo. */
  const [version, setVersion] = useState(0)
  const [error, setError] = useState('')
  const etiquetas = useRef(new Map<string, HTMLElement>())
  const [conLugar, setConLugar] = useState<Equipo[]>([])
  const [partes, setPartes] = useState<Parte[]>([])
  const [bajoCursor, setBajoCursor] = useState<{ equipo: Equipo; x: number; y: number } | null>(null)
  const sectores = useMemo(() => todos.filter((s) => s.def.lugar === lugar), [todos, lugar])
  /** Los sectores del otro lugar: una sola etiqueta en el borde, que lleva hasta allá. */
  const afuera = lugar === 'mina' ? todos.find((s) => s.def.lugar !== lugar) : undefined
  const equipos = useMemo(() => new Map(sectores.flatMap((s) => s.equipos.map((e) => [e.codigo, e] as const))), [sectores])
  const elegido = codigo ? equipos.get(codigo) : undefined
  const deFlota = !!elegido?.flota

  const prioridad = useMemo(() => new Map(sectores.map((s) => [s.def.id, ORDEN[s.kpi.estado]])), [sectores])
  const anclasFijas = useRef<Ancla[]>([])
  const antes = useRef<{ sector: string | null; equipo: string | null }>({ sector: null, equipo: null })

  useEffect(() => {
    let vivo = true
    const el = caja.current
    if (!el) return
    setEstado('cargando')
    setPartes([])
    setBajoCursor(null)
    antes.current = { sector: null, equipo: null }
    cargar(lugar)
      .then(({ relieve: r, texturas, rajos }) => {
        if (!vivo) return
        relieve.current = r
        try {
          escena.current = new EscenaDistrito(el, r, texturas, rajos, LUGARES_ESCENA[lugar])
        } catch {
          setEstado('sin-webgl')
          return
        }
        const construir = lugar === 'mina' ? construirInstalaciones : construirPuerto
        const i = construir(
          r,
          sectores.flatMap((s) => s.equipos),
        )
        inst.current = i
        escena.current.agregar(i)
        const puestos = [...i.montaje.equipos.values()]
        anclasFijas.current = [
          // en el puerto hay un solo sector: sus equipos se nombran solos
          ...(lugar === 'mina' ? sectores : []).map((s) => {
            const { x, z } = aEscena(r, s.def.lon, s.def.lat)
            return { id: s.def.id, x, z, alto: 20, ojo: yBorde(r, x, z, s.def.radioM) + 40 }
          }),
          { id: 'afuera', ...SALIDA[lugar], alto: 60 },
          ...puestos.map((e) => ({ id: `e:${e.codigo}`, x: e.ancla.x, y: e.ancla.y, z: e.ancla.z })),
        ]
        escena.current.ponerAnclas(anclasFijas.current)
        setConLugar(puestos.map((e) => e.equipo))
        setEstado('listo')
        setVersion((v) => v + 1)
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
      inst.current = null
    }
  }, [sectores, lugar])

  // si no se pudo cargar también se avisa: el recorrido sigue con sus textos
  useEffect(() => alListo(estado !== 'cargando'), [estado, alListo])

  // si la tipografía llega después que el relieve, los nombres cambian de ancho: se acomodan de nuevo
  useEffect(() => {
    if (version) void document.fonts?.ready.then(() => escena.current?.pedir())
  }, [version])

  // las etiquetas siguen a su punto en cada cuadro, sin pasar por React
  useEffect(() => {
    const e = escena.current
    if (!e || !version) return
    const conFicha = (seleccion || codigo) && !parada
    const anchoLibre = () => (caja.current?.clientWidth ?? 0) - (conFicha && ANCHA.matches ? ANCHO_FICHA : 0) - 4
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
      // primero las partes del equipo que se mira; después los equipos del sector (los que tienen algo, antes); al final los sectores
      const turno = (id: string) => {
        if (id.startsWith('p:')) return 0
        if (id === `e:${codigo}`) return 1
        if (id.startsWith('e:')) return equipos.get(id.slice(2))?.estado === 'operativo' ? 3 : 2
        if (id === 'afuera') return 9
        return 4 + (prioridad.get(id) ?? 3)
      }
      const orden = [...lista].sort((a, b) => turno(a.id) - turno(b.id) || a.distancia - b.distancia)
      const deCerca = !!codigo || lista.some((p) => p.id === seleccion && p.distancia < 9000)
      const borde = anchoLibre()
      const poner = (el: HTMLElement, p: EnPantalla, ver: boolean) => {
        el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`
        // las de más abajo van encima: así su cartel tapa el palito de las de más arriba
        el.style.zIndex = String(Math.round(p.y))
        el.style.opacity = ver ? '1' : '0'
        el.style.pointerEvents = ver ? 'auto' : 'none'
        el.style.visibility = ver ? 'visible' : 'hidden'
      }
      for (const p of orden) {
        const el = etiquetas.current.get(p.id)
        if (!el) continue
        const chip = el.lastElementChild as HTMLElement | null
        const ancho = chip?.offsetWidth ?? 0
        const alto = chip?.offsetHeight ?? 0
        const tallo = Number(el.dataset.tallo ?? 0)
        const marco = new DOMRect(p.x - ancho / 2, p.y - alto - tallo, ancho, alto)
        const cabe = marco.top > 4 && marco.left > 4 && marco.right < borde
        if (p.id.startsWith('p:')) {
          const ver = p.visible && cabe && !choca(marco)
          poner(el, p, ver)
          if (ver) ocupadas.push(marco)
          continue
        }
        if (p.id.startsWith('r:')) {
          // los rombos son chicos: no compiten con nadie
          poner(el, p, p.visible && p.x < borde && !(codigo && p.id === `r:${codigo}`))
          continue
        }
        if (p.id.startsWith('e:')) {
          // al mirar un equipo, los vecinos solo dejan su nombre si están lejos del centro
          const ver = p.visible && el.dataset.sector === seleccion && p.id !== `e:${codigo}` && p.distancia < (codigo ? 700 : 9000) && !parada && cabe && !choca(marco)
          poner(el, p, ver)
          if (ver) ocupadas.push(marco)
          continue
        }
        // de cerca, el nombre del sector elegido sobra: lo dicen la ficha y el camino de arriba
        const ver = p.visible && cabe && !(deCerca && p.id === seleccion) && !(p.id === 'afuera' && parada) && !codigo && !(parada && p.distancia < 6000) && !choca(marco)
        poner(el, p, ver)
        if (ver) ocupadas.push(marco)
      }
    })
  }, [version, seleccion, codigo, prioridad, equipos, parada])

  // las anclas: las fijas, los rombos y las partes del equipo elegido
  useEffect(() => {
    const e = escena.current
    const i = inst.current
    if (!e || !i || !version) return
    const puesto = codigo ? i.montaje.equipos.get(codigo) : undefined
    const v = new THREE.Vector3()
    e.ponerAnclas([
      ...anclasFijas.current.map((a) => {
        const q = a.id.startsWith('e:') ? i.montaje.equipos.get(a.id.slice(2)) : undefined
        return q ? { ...a, x: q.ancla.x, y: q.ancla.y, z: q.ancla.z } : a
      }),
      ...(rombos ? [...i.montaje.equipos.values()].map((q) => ({ id: `r:${q.codigo}`, x: q.ancla.x, y: q.ancla.y + 3, z: q.ancla.z })) : []),
      ...(puesto?.modelo && partes.length
        ? puesto.modelo.partes.map((p, k) => ({
            id: `p:${k}`,
            ...v.set(...p.en).applyMatrix4(puesto.matriz),
            // las que van en algo que se mueve lo siguen
            viva: p.sigue && ((q: THREE.Vector3) => void p.sigue!.localToWorld(q.set(...p.en))),
          }))
        : []),
    ])
  }, [version, rombos, partes, codigo])

  /** Cuánto tapa la tarjeta del recorrido, abajo. */
  const altoTarjeta = () => {
    const t = caja.current?.closest('[data-escenario]')?.querySelector<HTMLElement>('[data-recorrido]')
    return t && caja.current ? caja.current.getBoundingClientRect().bottom - t.getBoundingClientRect().top : 0
  }

  // la ficha tapa la derecha en pantallas anchas, y la tarjeta del recorrido, abajo: lo elegido queda al centro de lo visible
  useEffect(() => {
    const e = escena.current
    if (!e || !version) return
    const aplicar = () => (parada ? e.tapar(0, altoTarjeta()) : e.tapar((seleccion || codigo) && ANCHA.matches ? ANCHO_FICHA : 0))
    aplicar()
    ANCHA.addEventListener('change', aplicar)
    return () => ANCHA.removeEventListener('change', aplicar)
  }, [seleccion, codigo, version, parada])

  // volar a lo elegido: el equipo si hay uno, si no el sector
  useEffect(() => {
    const e = escena.current
    const r = relieve.current
    if (!e || !r || !version) return
    const previo = antes.current
    antes.current = { sector: seleccion, equipo: codigo }
    const s = sectores.find((x) => x.def.id === seleccion)
    const punto = s && aEscena(r, s.def.lon, s.def.lat)
    const enMina = lugar === 'mina'
    e.marcar(s && enMina && punto && !codigo ? { ...punto, radio: s.def.radioM } : null, '#ffffff')
    if (parada) {
      setPartes([])
      e.marcarEquipo(null)
      return
    }
    if (codigo && deFlota && punto) {
      setPartes([])
      e.marcarEquipo(null)
      e.seguirCamion(seleccion!, punto.x, punto.z)
      return
    }
    if (codigo) {
      const puesto = e.enfocar(codigo)
      e.marcarEquipo(puesto)
      setPartes(puesto?.modelo?.partes ?? [])
      return
    }
    setPartes([])
    e.marcarEquipo(null)
    if (!s || !punto || (previo.sector === seleccion && !previo.equipo)) return
    if (enMina) e.volarA(punto.x, punto.z, s.def.radioM)
    else e.vistaGeneral(!!previo.sector)
  }, [seleccion, codigo, deFlota, version, sectores, parada, lugar])

  useEffect(() => {
    const e = escena.current
    const r = relieve.current
    if (!parada || !e || !r || !version) return
    alListo(false)
    e.alLlegar(() => alListo(true))
    if (parada.equipo) {
      const puesto = inst.current?.montaje.detallar(parada.equipo)
      if (puesto?.modelo) {
        const c = puesto.centro.clone().applyMatrix4(puesto.matriz)
        const v = puesto.modelo.vista
        const escala = new THREE.Vector3().setFromMatrixScale(puesto.matriz).x
        // más lejos, para que quepa entero en lo que deja libre la tarjeta
        const alto = caja.current?.clientHeight ?? 1
        const lejos = 1 + 0.75 * (alto / Math.max(alto * 0.4, alto - altoTarjeta()) - 1)
        e.volarVista({ x: c.x, y: c.y, z: c.z, distancia: v.distancia * escala * lejos, azimut: (puesto.giro * 180) / Math.PI + v.azimut, altura: v.altura, dura: 3400 }, 0.035)
        return
      }
    }
    e.volarVista(parada.vista, 0.02)
  }, [parada, version, alListo])

  useEffect(() => {
    if (version) escena.current?.ponerLuz(luz)
  }, [luz, version])

  useEffect(() => {
    if (version) escena.current?.verDesdeArriba(planta)
  }, [planta, version])

  useEffect(() => {
    if (general) escena.current?.vistaGeneral()
  }, [general])

  useEffect(() => {
    if (zoom.n) escena.current?.acercar(zoom.factor)
  }, [zoom])

  // ---- tocar la escena: un equipo, o el suelo de un sector
  const apretado = useRef<{ x: number; y: number; t: number } | null>(null)
  const enLienzo = (ev: PointerEvent) => {
    const b = caja.current!.getBoundingClientRect()
    return [ev.clientX - b.x, ev.clientY - b.y] as const
  }
  const buscar = (ev: PointerEvent): Tocado => {
    const [x, y] = enLienzo(ev)
    return escena.current?.tocar(x, y) ?? null
  }
  const sectorEn = (x: number, z: number) => {
    const r = relieve.current
    if (!r) return null
    return (
      sectores
        .map((s) => ({ s, d: Math.hypot(aEscena(r, s.def.lon, s.def.lat).x - x, aEscena(r, s.def.lon, s.def.lat).z - z) }))
        .filter(({ s, d }) => d < s.def.radioM)
        .sort((a, b) => a.s.def.radioM - b.s.def.radioM)[0]?.s.def.id ?? null
    )
  }
  const soltar = (ev: PointerEvent) => {
    const a = apretado.current
    apretado.current = null
    if (!a || parada || Math.hypot(ev.clientX - a.x, ev.clientY - a.y) > 6 || performance.now() - a.t > 600) return
    const t = buscar(ev)
    if (!t) return
    if ('equipo' in t) return alElegirEquipo(t.equipo.codigo)
    const id = sectorEn(t.x, t.z)
    if (id && id !== seleccion) alElegir(id)
  }
  const ultimoPaso = useRef(0)
  const pasar = (ev: PointerEvent) => {
    // se busca a lo más 12 veces por segundo, y no mientras se arrastra ni con el dedo
    if (ev.pointerType !== 'mouse' || ev.buttons || performance.now() - ultimoPaso.current < 80) return
    ultimoPaso.current = performance.now()
    const t = buscar(ev)
    const el = caja.current!
    const q = t && 'equipo' in t && t.equipo.codigo !== codigo ? t.equipo.equipo : null
    el.style.cursor = q || (t && !('equipo' in t) && sectorEn(t.x, t.z) && !seleccion) ? 'pointer' : 'grab'
    const [x, y] = enLienzo(ev)
    setBajoCursor((antes) => (q ? { equipo: q, x, y } : antes ? null : antes))
  }

  // ---- la rueda y el arrastre también mueven la cámara cuando parten sobre una etiqueta
  const capa = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = capa.current
    if (!el) return
    let desde: globalThis.PointerEvent | null = null
    const rueda = (ev: WheelEvent) => {
      ev.preventDefault()
      escena.current?.lienzo.dispatchEvent(new WheelEvent('wheel', ev))
    }
    const bajar = (ev: globalThis.PointerEvent) => (desde = ev)
    const mover = (ev: globalThis.PointerEvent) => {
      if (!desde || ev.pointerId !== desde.pointerId || Math.hypot(ev.clientX - desde.clientX, ev.clientY - desde.clientY) < 5) return
      // el lienzo se queda con el puntero: lo que sigue le llega directo, y soltar ya no cuenta como tocar la etiqueta
      escena.current?.lienzo.dispatchEvent(new window.PointerEvent('pointerdown', desde))
      desde = null
    }
    const subir = () => (desde = null)
    el.addEventListener('wheel', rueda, { passive: false })
    el.addEventListener('pointerdown', bajar)
    el.addEventListener('pointermove', mover)
    el.addEventListener('pointerup', subir)
    return () => {
      el.removeEventListener('wheel', rueda)
      el.removeEventListener('pointerdown', bajar)
      el.removeEventListener('pointermove', mover)
      el.removeEventListener('pointerup', subir)
    }
  }, [])

  if (estado === 'sin-webgl') return <PlanoSinWebgl lugar={lugar} sectores={sectores} seleccion={seleccion} alElegir={alElegir} />

  const guardar = (id: string) => (el: HTMLElement | null) => {
    if (el) etiquetas.current.set(id, el)
    else etiquetas.current.delete(id)
  }

  return (
    <div className="absolute inset-0">
      <div
        ref={caja}
        className="absolute inset-0"
        role="img"
        aria-label={lugar === 'mina' ? 'El distrito Escondida en 3D: relieve real con los rajos, las plantas, las pilas y el tranque de relaves. Los sectores y los equipos se eligen en la lista.' : 'Puerto Coloso en 3D: el muelle con un barco cargando, las plantas en su terraza y los cerros de la costa. Los equipos se eligen en la lista.'}
        onPointerDown={(ev) => (apretado.current = { x: ev.clientX, y: ev.clientY, t: performance.now() })}
        onPointerUp={soltar}
        onPointerMove={pasar}
        onPointerLeave={() => setBajoCursor(null)}
      />
      {estado === 'listo' && (
        <div data-tapa title="El norte" className="absolute top-28 left-3 hidden size-9 sm:grid place-items-center rounded-full border bg-superficie/92 backdrop-blur lg:top-[8.6rem] xl:top-[6.4rem]">
          <div ref={brujula} className="flex flex-col items-center leading-none text-tinta">
            <svg viewBox="0 0 10 9" className="h-2 w-2.5 fill-falla" aria-hidden>
              <path d="M5 0 10 9 5 7 0 9z" />
            </svg>
            <span className="text-[10.5px] font-bold">N</span>
          </div>
        </div>
      )}
      <div ref={capa} className="pointer-events-none absolute inset-0 isolate overflow-hidden [&>*]:touch-none" aria-hidden>
        {sectores.map((s) => {
          const r = rotulos.get(s.def.id)
          return (
            <button key={s.def.id} ref={guardar(s.def.id)} data-tallo="26" type="button" tabIndex={-1} onClick={() => alElegir(s.def.id === seleccion ? null : s.def.id)} className="group absolute top-0 left-0 opacity-0 transition-opacity duration-200" style={{ willChange: 'transform' }}>
              {/* el tallo baja hasta el punto del terreno */}
              <span className="absolute top-0 left-0 h-[26px] w-px -translate-y-[26px] bg-tinta/55" />
              <span className="absolute top-0 left-0 size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-superficie" style={{ background: r?.color ?? COLOR_ESTADO[s.kpi.estado] }} />
              <span className={cn('absolute bottom-[26px] left-0 flex -translate-x-1/2 items-center gap-1.5 rounded-md border bg-superficie/95 px-2 py-1 text-[12px] leading-none font-semibold whitespace-nowrap shadow-[0_1px_2px_rgb(0_0_0/0.12)] backdrop-blur transition-colors group-hover:border-acento', s.def.id === seleccion && 'border-acento ring-2 ring-acento/30')}>
                <Punto color={r?.color ?? COLOR_ESTADO[s.kpi.estado]} className="size-1.5" />
                {s.def.corto}
                <span className="font-normal text-tinta-tenue tabular-nums">{r?.texto}</span>
              </span>
            </button>
          )
        })}
        <button ref={guardar('afuera')} data-tallo="26" type="button" tabIndex={-1} onClick={() => alElegir(afuera?.def.id ?? null)} className="group absolute top-0 left-0 opacity-0 transition-opacity duration-200" style={{ willChange: 'transform' }}>
          <span className="absolute top-0 left-0 h-[26px] w-px -translate-y-[26px] bg-tinta/55" />
          <span className="absolute bottom-[26px] left-0 flex -translate-x-1/2 items-center gap-1.5 rounded-md border border-acento bg-acento px-2 py-1 text-[12px] leading-none font-semibold whitespace-nowrap text-sobre-acento shadow-[0_1px_4px_rgb(0_0_0/0.25)] group-hover:brightness-110">
            {lugar === 'mina' ? <Ship className="size-3.5" aria-hidden /> : <Mountain className="size-3.5" aria-hidden />}
            {lugar === 'mina' ? 'Puerto Coloso' : 'Volver a la mina'}
            <span className="font-normal opacity-85">a 170 km</span>
          </span>
        </button>
        {conLugar.map((e) => (
          <button key={e.codigo} ref={guardar(`e:${e.codigo}`)} data-sector={e.sector} data-tallo="12" type="button" tabIndex={-1} onClick={() => alElegirEquipo(e.codigo)} className="group absolute top-0 left-0 opacity-0 transition-opacity duration-200" style={{ willChange: 'transform' }}>
            <span className="absolute top-0 left-0 h-[12px] w-px -translate-y-[12px] bg-tinta/45" />
            <span className="absolute bottom-[12px] left-0 flex -translate-x-1/2 items-center gap-1.5 rounded-md border bg-superficie/95 px-1.5 py-1 text-[11.5px] leading-none font-medium whitespace-nowrap shadow-[0_1px_2px_rgb(0_0_0/0.15)] transition-colors group-hover:border-acento group-hover:text-acento-hondo">
              <Punto color={COLOR_EQUIPO[e.estado]} className="size-1.5" />
              {e.corto}
            </span>
          </button>
        ))}
        {rombos &&
          conLugar.map((e) => (
            <button key={e.codigo} ref={guardar(`r:${e.codigo}`)} type="button" tabIndex={-1} title={`${e.corto} · ${ESTADOS_EQUIPO[e.estado]}`} onClick={() => alElegirEquipo(e.codigo)} className="absolute top-0 left-0 opacity-0" style={{ willChange: 'transform' }}>
              <span className={cn('absolute -top-[7px] -left-[5px] block size-2.5 rotate-45 rounded-[2px] border border-white/85 shadow-[0_1px_3px_rgb(0_0_0/0.45)]', e.estado === 'falla' && 'animate-pulse')} style={{ background: COLOR_EQUIPO[e.estado] }} />
            </button>
          ))}
        {partes.map((p, k) => (
          <span key={`${codigo}-${p.nombre}`} ref={guardar(`p:${k}`)} data-tallo="34" className="group absolute top-0 left-0 opacity-0 transition-opacity duration-300 hover:!z-[9999]" style={{ willChange: 'transform' }}>
            <span className="absolute top-0 left-0 h-[34px] w-px -translate-y-[34px] bg-white shadow-[0_0_2px_rgb(0_0_0/0.6)]" />
            <span className="absolute top-0 left-0 size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-white bg-acento shadow-[0_0_3px_rgb(0_0_0/0.5)]" />
            <span data-parte className="absolute bottom-[34px] left-0 max-w-[15rem] -translate-x-1/2 cursor-help rounded-md bg-[#10201e]/88 px-2 py-1 text-[12px] leading-tight font-semibold whitespace-nowrap text-white shadow-[0_2px_8px_rgb(0_0_0/0.3)] backdrop-blur group-hover:whitespace-normal">
              {p.nombre}
              <span className="hidden w-[13rem] pt-1 text-[11.5px] leading-snug font-normal text-white/85 group-hover:block">{p.texto}</span>
            </span>
          </span>
        ))}
      </div>
      {bajoCursor && !parada && (
        <div className="pointer-events-none absolute z-10 w-max max-w-[16rem] rounded-md border bg-superficie/97 px-2.5 py-2 text-[12.5px] shadow-[0_6px_22px_rgb(0_0_0/0.18)]" style={{ left: Math.min(bajoCursor.x + 16, (caja.current?.clientWidth ?? 9999) - 260), top: bajoCursor.y + 14 }}>
          <p className="flex items-center gap-2 font-semibold">
            <Punto color={COLOR_EQUIPO[bajoCursor.equipo.estado]} />
            {bajoCursor.equipo.corto}
            <span className="font-mono text-[11px] font-normal text-tinta-tenue">{bajoCursor.equipo.codigo}</span>
          </p>
          <p className="mt-0.5 text-tinta-suave">{bajoCursor.equipo.nota ?? ESTADOS_EQUIPO[bajoCursor.equipo.estado]}</p>
          <p className="mt-0.5 text-[11.5px] text-acento">Clic para verlo de cerca</p>
        </div>
      )}
      {estado !== 'listo' && (
        <div className="absolute inset-0 grid place-items-center text-[13.5px] text-tinta-suave" role="status">
          {estado === 'cargando' ? (lugar === 'mina' ? 'Cargando el relieve de la mina…' : 'Bajando a la costa, 170 km…') : `No se pudo cargar el relieve: ${error}`}
        </div>
      )}
    </div>
  )
}

/** Sin WebGL: el plano del distrito (la misma textura del relieve) con los sectores encima. */
function PlanoSinWebgl({ lugar, sectores, seleccion, alElegir }: { lugar: NombreLugar; sectores: SectorDemo[]; seleccion: string | null; alElegir: (id: string | null) => void }) {
  const [r, setR] = useState<Relieve | null>(null)
  useEffect(() => {
    cargarRelieve(BASE[lugar]).then(setR, () => undefined)
  }, [lugar])
  return (
    <div className="absolute inset-0 grid place-items-center overflow-hidden bg-hundida p-4">
      <div className="relative h-full max-h-full" style={{ aspectRatio: r ? `${r.ladoX} / ${r.ladoZ}` : '2 / 3' }}>
        <img src={`${BASE[lugar]}color.webp`} alt="Plano del distrito" className="absolute inset-0 size-full rounded-md object-cover" />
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
