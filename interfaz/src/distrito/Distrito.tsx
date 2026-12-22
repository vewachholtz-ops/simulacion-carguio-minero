// La vista principal: el distrito completo en 3D a pantalla llena. A la izquierda, los sectores; sobre el mapa, qué mirar (la
// producción o la mantención), los equipos, el recorrido y la luz; a la derecha, la ficha del sector o del equipo elegido. Todo
// lee del mismo modelo DEMO (demo.ts).
import { Box, ChevronLeft, ChevronRight, Diamond, Info, Map as Plano, Maximize2, Minus, Moon, Mountain, Pause, Play, Plus, Route, Sun, Sunset, Wrench, X } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Grafico } from '../componentes/Grafico'
import { NB, numero } from '../lib/formato'
import { cn } from '../lib/utiles'
import { MANTENCION_SECTOR, type ResumenMantencion } from '../mantencion/datos'
import { CORTE, DISTRITO, EQUIPO, ESTADOS, ESTADOS_EQUIPO, type EstadoEquipo, type Kpi, type SectorDemo } from './demo'
import { Escenario3D, type Parada, type Rotulo } from './Escenario3D'
import type { Luz } from './escena'
import { Ficha } from './Ficha'
import { FichaEquipo } from './FichaEquipo'
import { meses } from './grafico'
import { RECORRIDO } from './recorrido'
import { AREAS } from './sectores'
import { COLOR_EQUIPO, COLOR_ESTADO, PastillaEstado, Punto, porcentaje, valor } from './ui'

const LUCES: { id: Luz; texto: string; icono: typeof Sun }[] = [
  { id: 'dia', texto: 'Día', icono: Sun },
  { id: 'atardecer', texto: 'Tarde', icono: Sunset },
  { id: 'noche', texto: 'Noche', icono: Moon },
]
type Modo = 'produccion' | 'mantencion'
/** Cuánto se queda el recorrido en cada parada desde que llega la cámara, en milisegundos. */
const PAUSA = 10_000

/** La mitad de cada encuadre, en metros: para pasar de los píxeles de la foto a la escena. */
const MITAD = { mina: { lado: [9050, 14_000] }, puerto: { lado: [6110, 6360] } } as const

/** Lo que pide la dirección: #distrito/rajo-norte, #distrito/chancado/CH-01 o #recorrido. */
function deLaDireccion() {
  const [, id, codigo] = /^#distrito\/([\w-]+)(?:\/([\w-]+))?/.exec(location.hash) ?? []
  const s = DISTRITO.sectores.find((x) => x.def.id === id)
  return { sector: s?.def.id ?? null, equipo: codigo && s?.equipos.some((e) => e.codigo === codigo) ? codigo : null, recorrido: location.hash.startsWith('#recorrido') }
}

/** Lo que se dice de la mantención de un sector en una línea, y con qué color. */
export function deMantencion(m: ResumenMantencion): Rotulo {
  if (m.fallas) return { texto: `${m.fallas} ${m.fallas === 1 ? 'falla' : 'fallas'}`, color: 'var(--falla)' }
  if (m.vencidas) return { texto: `${m.vencidas} OT ${m.vencidas === 1 ? 'vencida' : 'vencidas'}`, color: 'var(--falla)' }
  if (m.enMantencion) return { texto: `${m.enMantencion} en mantención`, color: 'var(--alerta)' }
  if (m.detenidos) return { texto: `${m.detenidos} ${m.detenidos === 1 ? 'detenido' : 'detenidos'}`, color: 'var(--alerta)' }
  return { texto: 'sin alertas', color: 'var(--acento)' }
}

export function Distrito() {
  const d = DISTRITO
  const [{ sector: seleccion, equipo }, setElegido] = useState(() => {
    const { sector, equipo: e } = deLaDireccion()
    return { sector, equipo: e }
  })
  const [parada, setParada] = useState<number | null>(() => (deLaDireccion().recorrido ? 0 : null))
  const [andando, setAndando] = useState(true)
  const [listo, setListo] = useState(false)
  const [modo, setModo] = useState<Modo>('produccion')
  const [rombos, setRombos] = useState(false)
  const [luz, setLuz] = useState<Luz>('dia')
  const [planta, setPlanta] = useState(false)
  const [general, setGeneral] = useState(0)
  const [zoom, setZoom] = useState({ n: 0, factor: 1 })
  const [acerca, setAcerca] = useState(false)

  useEffect(() => {
    const oir = () => {
      const { sector, equipo: e, recorrido } = deLaDireccion()
      if (recorrido) setParada((p) => p ?? 0)
      else if (sector) {
        setParada(null)
        setElegido({ sector, equipo: e })
      }
    }
    addEventListener('hashchange', oir)
    return () => removeEventListener('hashchange', oir)
  }, [])

  const elegido = d.sectores.find((s) => s.def.id === seleccion) ?? null
  const deEquipo = elegido?.equipos.find((e) => e.codigo === equipo) ?? null
  // la dirección lleva lo que se mira, para poder compartirlo
  const ir = useCallback((sector: string | null, e: string | null) => {
    setElegido({ sector, equipo: e })
    history.replaceState(null, '', `#distrito${sector ? `/${sector}` : ''}${e ? `/${e}` : ''}`)
    if (!sector) setGeneral((g) => g + 1)
  }, [])
  const elegir = useCallback((id: string | null) => ir(id, null), [ir])
  const elegirEquipo = useCallback((codigo: string | null) => ir(codigo ? EQUIPO.get(codigo)!.sector : seleccion, codigo), [ir, seleccion])
  const area = elegido && AREAS.find((a) => a.id === elegido.def.area)

  // ---- el recorrido
  const empezar = () => {
    setPlanta(false)
    setAndando(true)
    setElegido({ sector: null, equipo: null })
    setParada(0)
    history.replaceState(null, '', '#recorrido')
  }
  const terminar = useCallback(() => {
    setParada(null)
    ir(null, null)
  }, [ir])
  useEffect(() => {
    // el tiempo de cada parada corre recién cuando la cámara llegó y el lugar se ve
    if (parada === null || !andando || !listo) return
    const t = setTimeout(() => (parada + 1 < RECORRIDO.length ? setParada(parada + 1) : setAndando(false)), PAUSA)
    return () => clearTimeout(t)
  }, [parada, andando, listo])
  const enParada = parada === null ? null : RECORRIDO[parada]
  /** La mina o el puerto: según lo elegido o la parada del recorrido. */
  const lugar = d.sectores.find((s) => s.def.id === (enParada ? enParada.sector : seleccion))?.def.lugar ?? 'mina'
  const paradaEscena = useMemo((): Parada | null => {
    if (!enParada) return null
    const { en, ...v } = enParada.vista ?? { en: [905, 1400] as [number, number], distancia: 20_000, azimut: 64, altura: 43 }
    const { lado } = MITAD[lugar]
    return { sector: enParada.sector, equipo: enParada.equipo, vista: { ...v, x: en[0] * 10 - lado[0], z: en[1] * 10 - lado[1] } }
  }, [enParada, lugar])

  const rotulos = useMemo(
    () =>
      new Map(
        d.sectores.map((s): [string, Rotulo] => [
          s.def.id,
          modo === 'produccion' ? { texto: `${numero(s.kpi.cumplimiento * 100)}${NB}%`, color: COLOR_ESTADO[s.kpi.estado] } : deMantencion(MANTENCION_SECTOR.get(s.def.id)!),
        ]),
      ),
    [d, modo],
  )

  /** Las flechas de la ficha: el equipo que sigue en el mismo sector. */
  const seguir = (paso: number) => {
    if (!elegido || !deEquipo) return
    const n = elegido.equipos.length
    ir(elegido.def.id, elegido.equipos[(elegido.equipos.indexOf(deEquipo) + paso + n) % n].codigo)
  }
  const cerrar = () => elegir(null)
  const ficha = (className: string) =>
    elegido && (deEquipo ? <FichaEquipo e={deEquipo} s={elegido} alVolver={() => ir(elegido.def.id, null)} alCerrar={cerrar} alSeguir={seguir} className={className} /> : <Ficha s={elegido} modo={modo} alCerrar={cerrar} alElegirEquipo={elegirEquipo} className={className} />)

  return (
    <div className="lg:grid lg:h-[calc(100dvh-4rem-1px)] lg:min-h-[34rem] lg:grid-cols-[19rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
      {/* la lista va dos veces (al costado o abajo, según el ancho): el título, una sola */}
      <h1 id="distrito-titulo" className="sr-only">
        Minera Escondida, gemelo 3D
      </h1>
      {/* en una pantalla mediana la ficha no cabe sobre el 3D: toma el lugar de la lista, y al cerrarla la lista vuelve */}
      <Lista d={d} modo={modo} seleccion={seleccion} alElegir={elegir} className={cn('hidden border-r', elegido && parada === null ? 'xl:block' : 'lg:block')} />
      {parada === null && ficha('m-3 hidden min-h-0 lg:flex xl:hidden')}

      <div className="relative h-[calc(100dvh-7.4rem)] min-h-[30rem] overflow-hidden lg:h-auto lg:min-h-0" data-escenario style={{ background: FONDOS[luz] }}>
        <Escenario3D
          lugar={lugar}
          sectores={d.sectores}
          rotulos={rotulos}
          seleccion={seleccion}
          equipo={equipo}
          rombos={rombos && parada === null}
          luz={luz}
          planta={planta}
          general={general}
          zoom={zoom}
          parada={paradaEscena}
          alElegir={elegir}
          alElegirEquipo={elegirEquipo}
          alListo={setListo}
        />

        {parada === null && (
          <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 flex-col items-start gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <Segmentos
                  etiqueta="Qué mirar"
                  opciones={[
                    { id: 'produccion', texto: 'Producción', icono: Mountain },
                    { id: 'mantencion', texto: 'Mantención', icono: Wrench },
                  ]}
                  valor={modo}
                  alCambiar={setModo}
                  conTexto
                />
                <Boton activo={rombos} onClick={() => setRombos((v) => !v)} titulo="Marcar todos los equipos con el color de su estado">
                  <Diamond className={cn('size-3.5', rombos && 'fill-current')} aria-hidden />
                  Equipos
                </Boton>
                <Boton onClick={empezar} titulo="Un paseo guiado, del rajo al cobre puro" destacado>
                  <Route className="size-3.5" aria-hidden />
                  Recorrido
                </Boton>
              </div>
              <nav data-tapa aria-label="Dónde estás" className={cn('pointer-events-auto max-w-full items-center gap-1 truncate rounded-md border bg-superficie/92 px-2.5 py-1 text-[12.5px] backdrop-blur', elegido ? 'flex' : 'hidden')}>
                <button type="button" onClick={cerrar} className="text-tinta-suave hover:text-tinta hover:underline">
                  Escondida
                </button>
                <span className="text-tinta-tenue">/</span>
                <span className="hidden text-tinta-suave sm:inline">{area?.nombre}</span>
                <span className="hidden text-tinta-tenue sm:inline">/</span>
                <button type="button" onClick={() => elegir(seleccion)} className={cn(deEquipo ? 'text-tinta-suave hover:text-tinta hover:underline' : 'font-semibold')}>
                  {elegido?.def.corto}
                </button>
                {deEquipo && (
                  <>
                    <span className="text-tinta-tenue">/</span>
                    <span className="truncate font-semibold">{deEquipo.corto}</span>
                  </>
                )}
              </nav>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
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
              <div data-tapa className="pointer-events-auto hidden h-8 items-center rounded-md border bg-superficie/92 backdrop-blur sm:inline-flex">
                <button type="button" aria-label="Acercar" title="Acercar" onClick={() => setZoom((z) => ({ n: z.n + 1, factor: 0.6 }))} className="inline-flex h-full w-8 items-center justify-center text-tinta-suave hover:text-tinta">
                  <Plus className="size-4" aria-hidden />
                </button>
                <span className="h-4 w-px bg-linea" />
                <button type="button" aria-label="Alejar" title="Alejar" onClick={() => setZoom((z) => ({ n: z.n + 1, factor: 1.65 }))} className="inline-flex h-full w-8 items-center justify-center text-tinta-suave hover:text-tinta">
                  <Minus className="size-4" aria-hidden />
                </button>
              </div>
              {lugar === 'puerto' && !deEquipo ? (
                <Boton onClick={cerrar} titulo="Volver a la mina, 170 km cerro arriba" destacado>
                  <Mountain className="size-3.5" aria-hidden />
                  Volver a la mina
                </Boton>
              ) : (
                <Boton onClick={() => elegir(lugar === 'puerto' ? seleccion : null)} titulo={lugar === 'puerto' ? 'Ver todo el puerto' : 'Volver a ver todo el distrito'}>
                  <Maximize2 className="size-3.5" aria-hidden />
                  Vista general
                </Boton>
              )}
            </div>
          </div>
        )}

        {parada === null && ficha('absolute top-14 right-3 bottom-8 hidden w-[23rem] xl:flex')}

        {parada === null && !deEquipo && (
          <div className="pointer-events-none absolute inset-x-3 bottom-8 hidden items-end justify-between gap-3 sm:flex">
            <TarjetaGrafico s={elegido} cobre={d.cobreFino} className="pointer-events-auto w-full max-w-[31rem]" />
            <Leyenda modo={modo} rombos={rombos} className={cn('pointer-events-auto hidden md:block', elegido && 'xl:hidden')} />
          </div>
        )}

        {enParada && parada !== null && <TarjetaRecorrido n={parada} andando={andando} corre={andando && listo} alIr={setParada} alAndar={setAndando} alSalir={terminar} />}

        <p data-tapa className="absolute bottom-1.5 left-3 flex items-center gap-1.5 rounded bg-superficie/80 px-1.5 py-0.5 text-[11px] text-tinta-suave backdrop-blur">
          <span className="font-bold tracking-[0.06em] text-alerta">DEMO</span>
          <span className="hidden sm:inline">Cifras ilustrativas · </span>
          Foto Sentinel-2, relieve Copernicus
          <button type="button" onClick={() => setAcerca(true)} className="inline-flex items-center gap-0.5 font-medium text-acento hover:underline">
            <Info className="size-3" aria-hidden />
            Qué es real
          </button>
        </p>
      </div>

      <div className="space-y-3 p-3 lg:hidden">{parada === null && ficha('')}</div>
      <Lista d={d} modo={modo} seleccion={seleccion} alElegir={(id) => (elegir(id), scrollTo({ top: 0, behavior: 'smooth' }))} className="border-t lg:hidden" />
      {acerca && <Acerca alCerrar={() => setAcerca(false)} />}
    </div>
  )
}

/** El color de fondo mientras carga la escena. */
const FONDOS: Record<Luz, string> = {
  dia: 'linear-gradient(180deg, #d9e5ee 0%, #eef0ef 55%, #f3efe8 100%)',
  atardecer: 'linear-gradient(180deg, #5b6386 0%, #c98b7a 55%, #f0c59a 100%)',
  noche: 'linear-gradient(180deg, #070b14 0%, #121a29 60%, #1b2232 100%)',
}

function Boton({ activo, destacado, onClick, titulo, children }: { activo?: boolean; destacado?: boolean; onClick: () => void; titulo?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      data-tapa
      title={titulo}
      aria-pressed={activo}
      onClick={onClick}
      className={cn(
        'pointer-events-auto inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[12.5px] font-medium whitespace-nowrap backdrop-blur transition-colors',
        destacado ? 'border-acento bg-acento text-sobre-acento hover:brightness-110' : 'bg-superficie/92 hover:bg-hundida',
        activo && 'border-acento bg-acento-tinte text-acento-hondo',
      )}
    >
      {children}
    </button>
  )
}

function Segmentos<T extends string>({
  etiqueta,
  opciones,
  valor: actual,
  alCambiar,
  conTexto,
}: {
  etiqueta: string
  opciones: { id: T; texto: string; icono: typeof Sun }[]
  valor: T
  alCambiar: (v: T) => void
  /** Siempre con el texto; si no, en pantallas medianas queda solo el ícono. */
  conTexto?: boolean
}) {
  return (
    <div data-tapa role="radiogroup" aria-label={etiqueta} className="pointer-events-auto inline-flex h-8 items-center rounded-md border bg-superficie/92 p-0.5 backdrop-blur">
      {opciones.map(({ id, texto, icono: Icono }) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={actual === id}
          title={texto}
          onClick={() => alCambiar(id)}
          className={cn('inline-flex h-full items-center gap-1 rounded-[5px] px-2 text-[12.5px] text-tinta-suave hover:text-tinta', actual === id && 'bg-hundida font-semibold text-tinta')}
        >
          <Icono className="size-3.5" aria-hidden />
          <span className={cn(!conTexto && 'sr-only 2xl:not-sr-only')}>{texto}</span>
        </button>
      ))}
    </div>
  )
}

function Lista({ d, modo, seleccion, alElegir, className }: { d: typeof DISTRITO; modo: Modo; seleccion: string | null; alElegir: (id: string | null) => void; className?: string }) {
  const cobre = d.cobreFino
  const total = useMemo(() => {
    const m = [...MANTENCION_SECTOR.values()]
    const suma = (k: keyof ResumenMantencion) => m.reduce((a, x) => a + x[k], 0)
    return { fallas: suma('fallas'), enMantencion: suma('enMantencion'), detenidos: suma('detenidos'), vencidas: suma('vencidas'), real: suma('real'), presupuesto: suma('presupuesto') }
  }, [])
  return (
    <nav aria-label="Sectores del distrito" className={cn('min-h-0 overflow-y-auto bg-superficie p-3', className)}>
      <div className="mb-3 px-1">
        <p className="ancha text-[18px] leading-tight font-bold">Minera Escondida</p>
        <p className="text-[12px] text-tinta-tenue">Gemelo 3D · corte {CORTE.texto}</p>
      </div>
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
          {modo === 'produccion' && <PastillaEstado estado={cobre.estado} />}
        </span>
        {modo === 'produccion' ? (
          <>
            <span className="mt-1.5 block">
              <span className="ancha cifras text-[20px] font-bold">{porcentaje(cobre.cumplimiento)}</span>
              <span className="ml-1.5 text-[12.5px] text-tinta-suave">del plan de cobre fino</span>
            </span>
            <span className="cifras block text-[12px] text-tinta-tenue">
              {valor(cobre, cobre.realMes)} de {valor(cobre, cobre.planMes)} en diciembre, al día {CORTE.dia}
            </span>
          </>
        ) : (
          <>
            <span className="mt-1.5 block">
              <span className="ancha cifras text-[20px] font-bold">{total.fallas + total.enMantencion + total.detenidos}</span>
              <span className="ml-1.5 text-[12.5px] text-tinta-suave">equipos fuera de servicio</span>
            </span>
            <span className="cifras block text-[12px] text-tinta-tenue">
              {total.vencidas} OT vencidas · gasto {total.real >= total.presupuesto ? '+' : ''}
              {numero((total.real / total.presupuesto - 1) * 100, 1)}
              {NB}% contra el presupuesto
            </span>
          </>
        )}
      </button>

      {AREAS.map((a) => {
        const lista = d.sectores.filter((s) => s.def.area === a.id)
        if (!lista.length) return null
        return (
          <div key={a.id} className="mb-3 last:mb-0">
            <h2 className="mb-1.5 px-1 text-[11px] font-semibold tracking-[0.1em] text-tinta-tenue uppercase">{a.nombre}</h2>
            <ul className="space-y-1.5">
              {lista.map((s) => (
                <li key={s.def.id}>
                  <TarjetaSector s={s} modo={modo} elegido={s.def.id === seleccion} alElegir={() => alElegir(s.def.id === seleccion ? null : s.def.id)} />
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}

function TarjetaSector({ s, modo, elegido, alElegir }: { s: SectorDemo; modo: Modo; elegido: boolean; alElegir: () => void }) {
  const k = s.kpi
  const m = MANTENCION_SECTOR.get(s.def.id)!
  const de = deMantencion(m)
  const color = modo === 'produccion' ? COLOR_ESTADO[k.estado] : de.color
  const conNovedad = s.equipos.filter((e) => e.estado !== 'operativo' || e.nota)
  return (
    <button
      type="button"
      aria-pressed={elegido}
      onClick={alElegir}
      className={cn('grid w-full grid-cols-[4rem_minmax(0,1fr)] items-center gap-2.5 rounded-md border border-l-[3px] p-1.5 pr-2.5 text-left transition-colors hover:bg-hundida/60', elegido && 'bg-acento-tinte/60 ring-2 ring-acento/30')}
      style={{ borderLeftColor: color }}
    >
      <img src={`./distrito/miniaturas/${s.def.id}.webp`} alt="" loading="lazy" className="h-12 w-16 rounded-[4px] object-cover" />
      <span className="min-w-0">
        <span className="block truncate text-[13px] leading-tight font-semibold">{s.def.nombre}</span>
        <span className="mt-0.5 flex items-baseline gap-1.5 text-[12px]">
          {modo === 'produccion' ? (
            <>
              <span className="cifras font-semibold" style={{ color }}>
                {porcentaje(k.cumplimiento)}
              </span>
              <span className="truncate text-tinta-tenue">{k.nombre.toLowerCase()}</span>
            </>
          ) : (
            <span className="font-semibold" style={{ color }}>
              {de.texto}
            </span>
          )}
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-tinta-suave">
          {modo === 'produccion' ? (
            <>
              <Punto color={color} className="size-1.5" />
              <span className="shrink-0">{ESTADOS[k.estado].texto}</span>
              {conNovedad[0] && <span className="truncate text-tinta-tenue">· {conNovedad[0].corto}</span>}
            </>
          ) : (
            <span className="cifras truncate text-tinta-tenue">
              ${numero(m.real)}
              {NB}MM de ${numero(m.presupuesto)}
            </span>
          )}
        </span>
      </span>
    </button>
  )
}

function TarjetaGrafico({ s, cobre, className }: { s: SectorDemo | null; cobre: Kpi; className?: string }) {
  const k = s?.kpi ?? cobre
  const titulo = s ? `${k.nombre} · ${s.def.corto}` : 'Cobre fino del distrito'
  const irAlMes = useCallback((mes: number) => (location.hash = `#calendario/2026-${String(mes).padStart(2, '0')}`), [])
  const dibujar = useCallback((ancho: number) => meses(ancho, k, irAlMes), [k, irAlMes])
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
        <span>Toca un mes para ver su mantención</span>
      </p>
    </figure>
  )
}

function Leyenda({ modo, rombos, className }: { modo: Modo; rombos: boolean; className?: string }) {
  const deEquipos = rombos || modo === 'mantencion'
  return (
    <div data-tapa className={cn('rounded-lg border bg-superficie/92 px-3 py-2 text-[11.5px] sombra-suave backdrop-blur', className)}>
      <p className="mb-1 font-semibold tracking-[0.06em] text-tinta-tenue uppercase">{deEquipos ? 'Equipos' : 'Contra el plan'}</p>
      {deEquipos
        ? (Object.keys(ESTADOS_EQUIPO) as EstadoEquipo[]).map((e) => (
            <p key={e} className="flex items-center gap-1.5 text-tinta-suave">
              <span aria-hidden className="inline-block size-2 rotate-45 rounded-[1.5px]" style={{ background: COLOR_EQUIPO[e] }} />
              {ESTADOS_EQUIPO[e]}
            </p>
          ))
        : (Object.keys(ESTADOS) as (keyof typeof ESTADOS)[]).map((e) => (
            <p key={e} className="flex items-center gap-1.5 text-tinta-suave">
              <Punto color={COLOR_ESTADO[e]} />
              <span className="font-medium whitespace-nowrap text-tinta">{ESTADOS[e].texto}</span>
              <span className="whitespace-nowrap">{ESTADOS[e].umbral}</span>
            </p>
          ))}
    </div>
  )
}

function TarjetaRecorrido({ n, andando, corre, alIr, alAndar, alSalir }: { n: number; andando: boolean; /** Si el tiempo de la parada está corriendo. */ corre: boolean; alIr: (n: number) => void; alAndar: (si: boolean) => void; alSalir: () => void }) {
  const p = RECORRIDO[n]
  const e = p.equipo ? EQUIPO.get(p.equipo) : undefined
  const s = DISTRITO.sectores.find((x) => x.def.id === p.sector)
  const ultima = n === RECORRIDO.length - 1
  useEffect(() => {
    const oir = (ev: KeyboardEvent) => {
      if (ev.key === 'ArrowRight' && !ultima) alIr(n + 1)
      else if (ev.key === 'ArrowLeft' && n) alIr(n - 1)
      else if (ev.key === 'Escape') alSalir()
    }
    addEventListener('keydown', oir)
    return () => removeEventListener('keydown', oir)
  }, [n, ultima, alIr, alSalir])
  return (
    <section data-tapa data-recorrido aria-label="Recorrido guiado" className="absolute inset-x-3 bottom-9 mx-auto max-w-[40rem] rounded-xl border bg-superficie/96 p-4 shadow-[0_12px_40px_rgb(0_0_0/0.22)] backdrop-blur sm:p-5">
      <div className="mb-3 flex gap-1" aria-hidden>
        {RECORRIDO.map((x, i) => (
          <button key={x.id} type="button" tabIndex={-1} title={x.titulo} onClick={() => alIr(i)} className="group h-3 flex-1 py-1">
            <span className="block h-full overflow-hidden rounded-full bg-hundida group-hover:bg-linea">
              <span key={i === n ? `${n}-${corre}` : i} className={cn('block h-full rounded-full bg-acento', (i > n || (i === n && andando && !corre)) && 'w-0', i === n && corre && !ultima && 'avance-parada')} style={i === n && corre && !ultima ? { animationDuration: `${PAUSA}ms` } : undefined} />
            </span>
          </button>
        ))}
      </div>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11.5px] font-semibold tracking-[0.08em] text-tinta-tenue uppercase">
            {n + 1} de {RECORRIDO.length}
            {s && ` · ${s.def.corto}`}
          </p>
          <h2 className="ancha text-[20px] leading-tight font-bold">{p.titulo}</h2>
        </div>
        <button type="button" onClick={alSalir} aria-label="Salir del recorrido" className="-mt-1 -mr-1.5 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-tinta-tenue hover:bg-hundida hover:text-tinta">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <p className="mt-1.5 text-[14.5px] leading-relaxed text-tinta-suave" aria-live="polite">
        {p.texto}
      </p>
      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <button type="button" disabled={!n} onClick={() => alIr(n - 1)} className="inline-flex h-9 items-center gap-1 rounded-md border px-3 text-[13px] font-medium hover:bg-hundida disabled:opacity-40">
          <ChevronLeft className="size-4" aria-hidden />
          Anterior
        </button>
        <button type="button" onClick={() => (ultima ? alSalir() : alIr(n + 1))} className="inline-flex h-9 items-center gap-1 rounded-md bg-acento px-3.5 text-[13px] font-semibold text-sobre-acento hover:brightness-110">
          {ultima ? 'Terminar' : 'Siguiente'}
          {!ultima && <ChevronRight className="size-4" aria-hidden />}
        </button>
        {!ultima && (
          <button type="button" onClick={() => alAndar(!andando)} className="inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-[13px] text-tinta-suave hover:bg-hundida hover:text-tinta">
            {andando ? <Pause className="size-3.5" aria-hidden /> : <Play className="size-3.5" aria-hidden />}
            {andando ? 'Pausar' : 'Seguir solo'}
          </button>
        )}
        {e && (
          <a href={`#distrito/${e.sector}/${e.codigo}`} className="ml-auto text-[13px] font-medium text-acento hover:underline">
            Ver su ficha
          </a>
        )}
      </div>
    </section>
  )
}

/** Qué es real y qué es ilustrativo, con el crédito de las fuentes. */
function Acerca({ alCerrar }: { alCerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialogo.current?.showModal()
  }, [])
  return (
    <dialog ref={dialogo} onClose={alCerrar} onClick={(e) => e.target === dialogo.current && dialogo.current.close()} aria-labelledby="acerca-titulo" className="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-xl border bg-superficie p-0 text-tinta shadow-2xl backdrop:bg-black/45">
      <div className="space-y-3.5 p-6 text-[14px] leading-relaxed text-tinta-suave">
        <div className="flex items-start justify-between gap-4">
          <h2 id="acerca-titulo" className="ancha text-[20px] leading-tight font-bold text-tinta">
            Qué es real y qué no
          </h2>
          <button type="button" onClick={() => dialogo.current?.close()} aria-label="Cerrar" className="-mt-1 -mr-2 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-tinta-tenue hover:bg-hundida hover:text-tinta">
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <p>
          <strong className="font-semibold text-tinta">Reales:</strong> las fotos (Sentinel-2, 10 m por píxel: la mina el 18 de diciembre de 2026 y el puerto el 6), el relieve de la mina, del puerto y de todo lo que los rodea (Copernicus GLO-30, tomado
          entre 2011 y 2015; en la mina, con la altura exagerada 1,5 veces) y el lugar de los edificios, las piscinas, los estanques y el muelle que se ven en las fotos.
        </p>
        <p>
          <strong className="font-semibold text-tinta">Estimados:</strong> los rajos cambiaron desde que se tomó el relieve, así que se rehicieron siguiendo los bancos y los caminos de la foto; su profundidad es aproximada. De cerca, los bancos se dibujan
          cada 15 m de altura.
        </p>
        <p>
          <strong className="font-semibold text-tinta">Ilustrativos:</strong> los equipos por dentro, qué hay en cada edificio, las alturas, el recorrido de los camiones, el barco y el color del terreno más allá de las fotos. Los nombres de equipos, planes, cifras, órdenes de
          trabajo y personas son DEMO: no son datos de la compañía ni tienen relación con ella.
        </p>
        <p className="border-t pt-3 text-[12.5px] text-tinta-tenue">
          Contiene datos modificados de Copernicus Sentinel 2026. Relieve: © DLR e.V. 2010-2014 y © Airbus Defence and Space GmbH 2014-2018, provisto bajo COPERNICUS por la Unión Europea y la ESA.
        </p>
      </div>
    </dialog>
  )
}
