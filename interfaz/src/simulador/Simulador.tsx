// El simulador: un turno simulado entero al tiro (el mismo modelo del barrido) y reproducido en 3D dentro del rajo Escondida
// Norte, con la bitácora de las palas y el chancador y los controles de la flota. Cambiar algo vuelve a simular el turno y deja
// el reloj donde estaba, para comparar la mina en el mismo minuto.
import { Maximize2, Minus, Pause, Play, Plus, RotateCcw, Shuffle, Truck } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Boton } from '../componentes/ui'
import type { Luz } from '../distrito/escena'
import { Acercar, BotonFlotante, FONDOS, LUCES, Opciones } from '../distrito/flotantes'
import { camionesEquilibrio, cambiar, useEscenario } from '../lib/escenario'
import { hora, minutos, NB, numero, pct, th } from '../lib/formato'
import { cn } from '../lib/utiles'
import { factorAcoplamiento, PARAMETROS, simular } from '../modelo/simulacion'
import { COLOR_CAMION } from '../turno3d/escenario'
import { type Mirada, Turno3D } from '../turno3d/Turno3D'
import { Bitacora, filasBitacora } from './Bitacora'
import { preparar } from './estado'
import { palas as ubicarPalas } from './geometria'
import { Mapa } from './Mapa'
import { MinaEnPantalla } from './MinaEnPantalla'

const VELOCIDADES = ['Lenta', 'Normal', 'Rápida']
/** Cuántas veces más rápido que en la realidad: de cerca hace falta más calma para ver algo. */
const VECES: Record<Mirada['a'], number[]> = { todo: [30, 90, 600], pala: [6, 20, 90], chancador: [6, 20, 90], camion: [4, 10, 45] }
const QUIETO = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** `visible`: si es la pestaña que se mira. Si no, el turno queda en pausa y el 3D se suelta, pero el reloj no se pierde. */
export function Simulador({ visible }: { visible: boolean }) {
  const { parametros: p } = useEscenario()
  const [semilla, setSemilla] = useState(1000)
  const [t, setT] = useState(QUIETO ? 180 : 0)
  const [andando, setAndando] = useState(!QUIETO)
  const [velocidad, setVelocidad] = useState(1)
  const [mirada, setMirada] = useState<Mirada>({ a: 'todo' })
  const [luz, setLuz] = useState<Luz>('dia')
  const [zoom, setZoom] = useState({ n: 0, factor: 1 })
  const mtbfGuardado = useRef(p.mtbfPala ?? PARAMETROS.mtbfPala)

  const turno = useMemo(() => simular(p, semilla, true), [p, semilla])
  const registro = turno.registro!
  const posPalas = useMemo(() => ubicarPalas(p.palas), [p.palas])
  const foto = useMemo(() => preparar(p, registro, posPalas), [p, registro, posPalas])
  const filas = useMemo(() => filasBitacora(registro, p.palas), [registro, p.palas])
  const ahora = foto(t)
  // si se sacó la pala o el camión que se miraba, se vuelve a ver todo
  const mira: Mirada = (mirada.a === 'pala' && mirada.k >= p.palas) || (mirada.a === 'camion' && mirada.j >= p.camiones) ? { a: 'todo' } : mirada

  // el reloj: avanza en cada cuadro mientras está andando y se ve en pantalla. El 3D lo lee al día; los números, unas veces
  // por segundo, que es lo que se alcanza a leer
  const minuto = useRef(t)
  const irA = useCallback((m: number) => {
    minuto.current = m
    setT(m)
  }, [])
  const panel = useRef<HTMLDivElement>(null)
  const [aLaVista, setALaVista] = useState(true)
  useEffect(() => {
    const el = panel.current
    if (!el) return
    const o = new IntersectionObserver(([e]) => setALaVista(e.isIntersecting))
    o.observe(el)
    return () => o.disconnect()
  }, [])
  const corre = andando && aLaVista && visible
  const veces = VECES[mira.a][velocidad]
  useEffect(() => {
    if (!corre) return
    let anterior = performance.now()
    let escrito = anterior
    let cuadro = requestAnimationFrame(function paso(ahora) {
      // si la página estuvo ocupada, el turno no salta: sigue desde donde iba
      minuto.current += (Math.min(500, ahora - anterior) / 60_000) * veces
      anterior = ahora
      if (minuto.current >= p.turno) {
        irA(p.turno)
        setAndando(false)
        return
      }
      if (ahora - escrito > 90) {
        escrito = ahora
        setT(minuto.current)
      }
      cuadro = requestAnimationFrame(paso)
    })
    return () => cancelAnimationFrame(cuadro)
  }, [corre, veces, p.turno, irA])

  const efectivas = (t - p.calentamiento) / 60
  const produccion = efectivas > 1 / 6 ? ahora.toneladasEfectivas / efectivas : null
  const palasCargando = ahora.palas.filter((e) => e === 'cargando').length
  const conFallas = p.mtbfPala !== null
  const maxCamiones = Math.max(30, p.camiones, Math.ceil(camionesEquilibrio(p) * 2))
  const opcionesPalas = Array.from({ length: Math.max(3, p.palas) }, (_, i) => String(i + 1))
  const enPalabras = `El rajo a las ${hora(t)}: ${ahora.cuenta.cargando} camiones cargando, ${ahora.cuenta.viajando} en viaje, ${ahora.cuenta.colaPala} en cola en las palas y ${ahora.cuenta.colaChancador} en el chancador`
  /** El que va cargado y lleva menos camino: el viaje se ve casi entero. */
  const seguirUno = () => {
    let mejor = 0
    let desde = -Infinity
    registro.camiones.forEach((tramos, j) => {
      const s = tramos.find((x) => x.tipo === 'acarreo' && x.inicio <= t && t < x.fin)
      if (s && s.inicio > desde) [mejor, desde] = [j, s.inicio]
    })
    setMirada({ a: 'camion', j: mejor })
  }

  return (
    <div ref={panel} className="lg:grid lg:h-[calc(100dvh-4rem-1px)] lg:min-h-[38rem] lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col lg:min-h-0">
        <div className="relative h-[calc(100dvh-18rem)] min-h-[22rem] overflow-hidden lg:h-auto lg:min-h-0 lg:flex-1" data-escenario style={{ background: FONDOS[luz] }}>
          {visible && (
            <Turno3D
              p={p}
              registro={registro}
              minuto={minuto}
              t={t}
              andando={corre}
              palas={ahora.palas}
              filas={{ palas: ahora.colas, chancador: ahora.cuenta.colaChancador }}
              descargando={ahora.descargando}
              mirada={mira}
              luz={luz}
              zoom={zoom}
              etiqueta={enPalabras}
              alMirar={setMirada}
              respaldo={() => (
                <div className="absolute inset-0 bg-superficie">
                  <Mapa foto={ahora} palas={posPalas} etiqueta={enPalabras} />
                </div>
              )}
            />
          )}
          <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-start justify-between gap-2">
            <div role="group" aria-label="Qué mirar" className="flex min-w-0 flex-wrap items-center gap-1.5">
              <BotonFlotante activo={mira.a === 'todo'} onClick={() => setMirada({ a: 'todo' })} titulo="Ver el rajo entero, con el chancador">
                <Maximize2 className="size-3.5" aria-hidden />
                Todo el rajo
              </BotonFlotante>
              {Array.from({ length: p.palas }, (_, k) => (
                <BotonFlotante key={k} activo={mira.a === 'pala' && mira.k === k} onClick={() => setMirada({ a: 'pala', k })} titulo={`Ver de cerca la pala ${k + 1}`}>
                  Pala {k + 1}
                </BotonFlotante>
              ))}
              <BotonFlotante activo={mira.a === 'chancador'} onClick={() => setMirada({ a: 'chancador' })} titulo="Ver de cerca dónde vacían">
                Chancador
              </BotonFlotante>
              <BotonFlotante activo={mira.a === 'camion'} onClick={seguirUno} titulo="Ir detrás de un camión cargado. También puedes tocar cualquiera en el 3D">
                <Truck className="size-3.5" aria-hidden />
                Seguir un camión
              </BotonFlotante>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Opciones etiqueta="Luz" opciones={LUCES} valor={luz} alCambiar={setLuz} />
              <Acercar alAcercar={(factor) => setZoom((z) => ({ n: z.n + 1, factor }))} />
            </div>
          </div>
          <div className="pointer-events-none absolute inset-x-3 bottom-2.5 flex flex-wrap items-end justify-between gap-2">
            <Marcas />
            <p className="rounded bg-superficie/80 px-1.5 py-0.5 text-[11px] text-tinta-suave backdrop-blur">
              <span className="font-semibold text-tinta">Terreno real, operación de ejemplo</span>
              <span className="hidden md:inline"> · Rajo Escondida Norte · Foto Sentinel-2, relieve Copernicus</span>
            </p>
          </div>
        </div>

        <div className="space-y-3 border-t bg-superficie px-4 pt-3 pb-3 sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <Boton
              variante="principal"
              tamano="icono"
              className="size-9"
              aria-label={andando ? 'Pausar' : 'Reproducir el turno'}
              onClick={() => {
                if (!andando && t >= p.turno) irA(0)
                setAndando((a) => !a)
              }}
            >
              {andando ? <Pause aria-hidden /> : <Play aria-hidden />}
            </Boton>
            <Boton variante="fantasma" tamano="icono" className="size-9" aria-label="Volver al inicio del turno" onClick={() => irA(0)}>
              <RotateCcw aria-hidden />
            </Boton>
            <label className="flex min-w-48 flex-1 items-center gap-3">
              <span className="sr-only">Minuto del turno</span>
              <input type="range" min={0} max={p.turno} step={0.5} value={t} onChange={(e) => irA(Number(e.target.value))} aria-valuetext={hora(t)} className="w-full" />
            </label>
            <span className="cifras w-10 text-right text-[12px] text-tinta-tenue" title="Cuántas veces más rápido que en la realidad">
              ×{veces}
            </span>
            <Segmentos etiqueta="Velocidad" opciones={VELOCIDADES.map((v) => ({ valor: v, texto: v }))} valor={VELOCIDADES[velocidad]} alElegir={(v) => setVelocidad(VELOCIDADES.indexOf(v))} />
          </div>
          <Bitacora filas={filas} turno={p.turno} calentamiento={p.calentamiento} t={t} alBuscar={irA} />
        </div>
      </div>

      <aside className="flex min-h-0 flex-col gap-4 border-t bg-superficie p-5 lg:overflow-y-auto lg:border-t-0 lg:border-l" aria-label="Despacho">
        <div>
          <h1 id="turno-titulo" className="ancha text-[18px] leading-tight font-bold">
            Un turno en el rajo
          </h1>
          <div className="mt-2">
            <MinaEnPantalla />
          </div>
        </div>
        <div className="border-t pt-4">
          <p className="text-[12.5px] text-tinta-tenue">Hora del turno</p>
          <p className="ancha cifras text-[2.1rem] leading-none font-bold tracking-tight" aria-live="off">
            {hora(t)}
          </p>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
            <Lectura nombre="Al chancador" valor={`${numero(ahora.toneladas)}${NB}t`} />
            <Lectura nombre="Producción" valor={produccion === null ? '—' : th(produccion)} nota={produccion === null ? `desde las ${hora(p.calentamiento + 10)}` : undefined} />
            <Lectura nombre="En cola en palas" valor={String(ahora.cuenta.colaPala)} />
            <Lectura nombre="En cola en chancador" valor={String(ahora.cuenta.colaChancador)} />
            <Lectura nombre="Palas cargando" valor={`${palasCargando} de ${p.palas}`} />
            <Lectura nombre="Camiones en viaje" valor={String(ahora.cuenta.viajando)} />
          </dl>
        </div>

        <div className="space-y-3.5 border-t pt-4">
          <Campo nombre="Camiones" detalle={`acoplamiento ${numero(factorAcoplamiento(p), 2)}`}>
            <div className="flex items-center gap-2">
              <Boton tamano="icono" aria-label="Un camión menos" disabled={p.camiones <= 1} onClick={() => cambiar({ parametros: { camiones: p.camiones - 1 } })}>
                <Minus aria-hidden />
              </Boton>
              <input type="range" min={1} max={maxCamiones} value={p.camiones} onChange={(e) => cambiar({ parametros: { camiones: Number(e.target.value) } })} className="w-full" aria-label="Camiones" />
              <Boton tamano="icono" aria-label="Un camión más" disabled={p.camiones >= maxCamiones} onClick={() => cambiar({ parametros: { camiones: p.camiones + 1 } })}>
                <Plus aria-hidden />
              </Boton>
              <span className="ancha cifras w-8 text-right text-[1.35rem] font-bold">{p.camiones}</span>
            </div>
            <a href="#flota" className="mt-1 inline-block text-[12.5px] font-medium text-acento hover:underline">
              ¿Cuántos convienen?
            </a>
          </Campo>
          <Campo nombre="Palas">
            <Segmentos etiqueta="Palas" opciones={opcionesPalas.map((n) => ({ valor: n, texto: n }))} valor={String(p.palas)} alElegir={(v) => cambiar({ parametros: { palas: Number(v) } })} ancho />
          </Campo>
          <Campo nombre="Fallas de las palas" detalle={conFallas ? `una cada ${numero(p.mtbfPala! / 60, 0)}${NB}h en promedio` : undefined}>
            <Segmentos
              etiqueta="Fallas de las palas"
              opciones={[
                { valor: 'si', texto: 'Con fallas' },
                { valor: 'no', texto: 'Sin fallas' },
              ]}
              valor={conFallas ? 'si' : 'no'}
              alElegir={(v) => {
                if (p.mtbfPala !== null) mtbfGuardado.current = p.mtbfPala
                cambiar({ parametros: { mtbfPala: v === 'si' ? mtbfGuardado.current : null } })
              }}
              ancho
            />
          </Campo>
          <Boton variante="contorno" tamano="sm" className="w-full justify-center" onClick={() => setSemilla((s) => s + 1)}>
            <Shuffle aria-hidden />
            Simular otro turno
          </Boton>
        </div>

        <div className="mt-auto border-t pt-4">
          <p className="text-[13px] font-semibold">Este turno, completo</p>
          <p className="mb-2 text-[12px] text-tinta-tenue">
            {p.calentamiento > 0 ? `Sin contar los primeros ${numero(p.calentamiento)}${NB}min. ` : ''}Turno n.º {semilla - 999}.
          </p>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
            <Lectura nombre="Producción" valor={th(turno.produccionTH)} />
            <Lectura nombre="Palas cargando" valor={pct(turno.utilizacionPalas)} />
            <Lectura nombre="Espera en pala" valor={minutos(turno.esperaPala)} />
            <Lectura nombre="Ciclo medio" valor={Number.isFinite(turno.cicloMedio) ? minutos(turno.cicloMedio) : '—'} />
          </dl>
        </div>
      </aside>
    </div>
  )
}

/** Qué dice el color de cada camión en el 3D. */
function Marcas() {
  const punto = (color: string) => <span aria-hidden className="inline-block size-2.5 rounded-full border-2 border-[#0c1614]" style={{ background: color }} />
  return (
    <ul className="hidden flex-wrap gap-x-3.5 gap-y-1 rounded-md border bg-superficie/92 px-2.5 py-1.5 text-[12px] text-tinta-suave backdrop-blur sm:flex" aria-label="El color de cada camión">
      {(
        [
          ['vacio', 'Vuelve vacío'],
          ['cargado', 'Va cargado'],
          ['en-cola', 'En la fila'],
          ['cargando', 'Cargando o vaciando'],
        ] as const
      ).map(([k, texto]) => (
        <li key={k} className="flex items-center gap-1.5">
          {punto(COLOR_CAMION[k])}
          {texto}
        </li>
      ))}
    </ul>
  )
}

function Lectura({ nombre, valor, nota }: { nombre: string; valor: string; nota?: string }) {
  return (
    <div>
      <dt className="text-[12px] leading-tight text-tinta-tenue">{nombre}</dt>
      <dd className="angosta cifras text-[1.2rem] leading-snug font-semibold">
        {valor}
        {nota && <span className="ml-1.5 text-[11.5px] font-normal text-tinta-tenue">{nota}</span>}
      </dd>
    </div>
  )
}

function Campo({ nombre, detalle, children }: { nombre: string; detalle?: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-medium">{nombre}</span>
        {detalle && <span className="text-[12px] text-tinta-tenue">{detalle}</span>}
      </div>
      {children}
    </div>
  )
}

export function Segmentos({
  etiqueta,
  opciones,
  valor,
  alElegir,
  ancho,
}: {
  etiqueta: string
  opciones: { valor: string; texto: string }[]
  valor: string
  alElegir: (v: string) => void
  ancho?: boolean
}) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className={cn('inline-flex rounded-md border bg-hundida/60 p-0.5', ancho && 'flex w-full')}>
      {opciones.map((o) => (
        <button
          key={o.valor}
          role="radio"
          aria-checked={valor === o.valor}
          onClick={() => alElegir(o.valor)}
          className={cn(
            'h-7 rounded-[5px] px-2.5 text-[13px] text-tinta-suave transition-colors hover:text-tinta',
            ancho && 'flex-1',
            valor === o.valor && 'bg-superficie font-medium text-tinta shadow-[0_0_0_1px_var(--linea)]',
          )}
        >
          {o.texto}
        </button>
      ))}
    </div>
  )
}
