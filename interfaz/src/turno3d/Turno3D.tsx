// El turno en 3D: carga el rajo, le pone las palas y los camiones de la simulación, y deja volar a cada pala, al chancador o
// detrás de un camión. Los nombres van encima, en HTML, y se pueden tocar. Sin WebGL se ve el mapa plano.
import { type CSSProperties, type PointerEvent, type ReactNode, type RefObject, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { type EnPantalla, EscenaDistrito, type Luz } from '../distrito/escena'
import type { Relieve } from '../distrito/relieve'
import { cn } from '../lib/utiles'
import type { Parametros, Registro } from '../modelo/simulacion'
import type { EstadoPala } from '../simulador/estado'
import { cargarTurno, construirTurno, LUGAR_TURNO, type Turno } from './escenario'
import { type Haciendo, Plan } from './plan'
import { delCamion, PUESTOS, type Rutas, trazarRutas } from './puestos'

/** Lo que mira la cámara: todo el rajo, una pala, el chancador o un camión que se sigue. */
export type Mirada = { a: 'todo' } | { a: 'pala'; k: number } | { a: 'chancador' } | { a: 'camion'; j: number }

const HACE_PALA: Record<EstadoPala, string> = { libre: 'espera un camión', cargando: 'cargando', falla: 'en falla', reparacion: 'en reparación' }
const HACE_CAMION: Record<Haciendo, string> = { vacio: 'vuelve vacío', cargado: 'va cargado', 'en-cola': 'en la fila', cargando: 'cargando', vaciando: 'vaciando' }

export function Turno3D({
  p,
  registro,
  minuto,
  t,
  andando,
  palas,
  filas,
  descargando,
  mirada,
  luz,
  zoom,
  etiqueta,
  alMirar,
  respaldo,
}: {
  p: Parametros
  registro: Registro
  /** El minuto del turno, al día en cada cuadro; `t` es el mismo, pero solo cambia unas veces por segundo. */
  minuto: RefObject<number>
  t: number
  andando: boolean
  palas: EstadoPala[]
  /** Cuántos esperan en cada pala y en el chancador. */
  filas: { palas: number[]; chancador: number }
  descargando: boolean
  mirada: Mirada
  luz: Luz
  zoom: { n: number; factor: number }
  etiqueta: string
  alMirar: (m: Mirada) => void
  /** Lo que se muestra si no hay WebGL. */
  respaldo: () => ReactNode
}) {
  const caja = useRef<HTMLDivElement>(null)
  const escena = useRef<EscenaDistrito | null>(null)
  const turno = useRef<Turno | null>(null)
  const relieve = useRef<Relieve | null>(null)
  const plan = useRef<Plan | null>(null)
  const rutas = useRef<{ palas: number; r: Rutas } | null>(null)
  const nombres = useRef(new Map<string, HTMLElement>())
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'sin-webgl' | 'error'>('cargando')

  useEffect(() => {
    let vivo = true
    const el = caja.current!
    cargarTurno()
      .then(({ relieve: r, texturas, rajos }) => {
        if (!vivo) return
        try {
          escena.current = new EscenaDistrito(el, r, texturas, rajos, LUGAR_TURNO)
        } catch {
          return setEstado('sin-webgl')
        }
        relieve.current = r
        turno.current = construirTurno(r, () => minuto.current)
        escena.current.agregar(turno.current)
        setEstado('listo')
      })
      .catch(() => vivo && setEstado('error'))
    return () => {
      vivo = false
      escena.current?.liberar()
      escena.current = turno.current = plan.current = null
    }
  }, [minuto])

  // otro turno, otra flota u otras palas: se planifica de nuevo
  useEffect(() => {
    const [e, x] = [escena.current, turno.current]
    if (estado !== 'listo' || !e || !x) return
    if (rutas.current?.palas !== p.palas) rutas.current = { palas: p.palas, r: trazarRutas(relieve.current!, x.bahias, p.palas) }
    plan.current = new Plan(p, registro, rutas.current.r)
    x.poner(plan.current)
    e.ponerAnclas([
      ...Array.from({ length: p.palas }, (_, k) => {
        const c = x.centroPala(k)
        return { id: `pala-${k}`, x: c.x, y: c.y + 17, z: c.z }
      }),
      { id: 'chancador', x: x.centroChancador.x, y: x.centroChancador.y + 4, z: x.centroChancador.z },
      { id: 'camion', x: 0, z: 0, viva: (v) => siguiendo.current >= 0 && plan.current?.camiones[siguiendo.current] && v.copy(sobre(plan.current.camiones[siguiendo.current])) },
    ])
    e.ensuciar()
  }, [estado, p, registro])

  useEffect(() => escena.current?.pausar(!andando), [andando, estado])
  // en pausa la escena no se dibuja sola: si la persona mueve el reloj, sí
  useEffect(() => {
    if (!andando) escena.current?.ensuciar()
  }, [t, andando, estado])
  useEffect(() => escena.current?.ponerLuz(luz), [luz, estado])
  useEffect(() => {
    if (zoom.n) escena.current?.acercar(zoom.factor)
  }, [zoom])

  // ---- la cámara
  const siguiendo = useRef(-1)
  const elegida = mirada.a === 'pala' ? `pala-${mirada.k}` : mirada.a === 'camion' ? `camion-${mirada.j}` : mirada.a
  const primera = useRef(true)
  useEffect(() => {
    const [e, x] = [escena.current, turno.current]
    if (estado !== 'listo' || !e || !x) return
    siguiendo.current = mirada.a === 'camion' ? mirada.j : -1
    if (mirada.a === 'todo') {
      if (!primera.current) e.vistaGeneral()
      // de noche, el piso se alumbra donde se trabaja
      const c = Array.from({ length: p.palas }, (_, k) => x.centroPala(k))
      const torre = (a: THREE.Vector3, b = a) => ({ x: (a.x + b.x) / 2 - 30, y: a.y + 45, z: (a.z + b.z) / 2 + 30, alcance: 260 + a.distanceTo(b) * 0.5 })
      e.ponerFocos(c.length < 3 ? c.map((q) => torre(q)) : [torre(c[0], c[1]), torre(c[2])])
    } else if (mirada.a === 'camion') e.seguirA(mirada.j)
    else if (mirada.a === 'chancador') {
      const c = x.centroChancador
      e.volarVista({ x: c.x - 34, y: c.y - 38, z: c.z - 4, distancia: 158, azimut: 208, altura: 25, dura: 2200 }, 0, 60)
    } else if (mirada.k < p.palas) {
      // un poco hacia el lado por donde los camiones se dan vuelta y retroceden
      const [c, p] = [x.centroPala(mirada.k), PUESTOS[mirada.k]]
      const lado = delCamion(p)
      e.volarVista({ x: c.x + lado.x, y: c.y - 7, z: c.z + lado.z, distancia: 142, azimut: THREE.MathUtils.radToDeg(p.rumbo) - 36, altura: 23, dura: 2200 }, 0, 50)
    }
    primera.current = false
    // cuando cambia lo que se mira o cuántas palas hay, no con cada camión que se suma
  }, [elegida, estado, p.palas])

  // los nombres siguen a su lugar en cada cuadro, sin pasar por React
  useEffect(() => {
    if (estado !== 'listo') return
    return escena.current?.alDibujar((lista: EnPantalla[]) => {
      const marco = caja.current?.getBoundingClientRect()
      if (!marco) return
      // los botones que van encima ocupan su lugar; y si dos nombres chocan, el de más atrás sube, con el tallo más largo
      const ocupado = [...(caja.current?.closest('[data-escenario]')?.querySelectorAll('[data-tapa]') ?? [])].map((x) => {
        const b = x.getBoundingClientRect()
        return new DOMRect(b.x - marco.x, b.y - marco.y, b.width, b.height)
      })
      for (const q of [...lista].sort((a, b) => a.distancia - b.distancia)) {
        const el = nombres.current.get(q.id)
        if (!el) continue
        const cartel = el.lastElementChild as HTMLElement
        const [w, h] = [cartel.offsetWidth, cartel.offsetHeight]
        const lugar = [22, 50, 78, 106].map((tallo) => ({ tallo, c: new DOMRect(q.x - w / 2, q.y - tallo - h, w, h) })).find(({ c }) => !ocupado.some((o) => c.right > o.left - 4 && c.left < o.right + 4 && c.bottom > o.top - 4 && c.top < o.bottom + 4))
        const ver = q.visible && !!lugar && lugar.c.top > 4 && lugar.c.left > 4 && lugar.c.right < marco.width - 4
        if (ver) {
          ocupado.push(lugar.c)
          el.style.setProperty('--tallo', `${lugar.tallo}px`)
        }
        el.style.transform = `translate(${Math.round(q.x)}px, ${Math.round(q.y)}px)`
        el.style.opacity = ver ? '1' : '0'
        el.style.pointerEvents = ver ? 'auto' : 'none'
      }
    })
  }, [estado])

  // ---- tocar un camión: se lo sigue
  const apretado = useRef<{ x: number; y: number } | null>(null)
  const bajoElCursor = (ev: PointerEvent) => {
    const b = caja.current!.getBoundingClientRect()
    let mejor = -1
    let d = 16
    plan.current?.camiones.forEach((c, j) => {
      const q = escena.current?.enPantalla(sobre(c))
      const lejos = q ? Math.hypot(q.x - (ev.clientX - b.x), q.y - (ev.clientY - b.y)) : Infinity
      if (lejos < d) [d, mejor] = [lejos, j]
    })
    return mejor
  }
  const soltar = (ev: PointerEvent) => {
    const a = apretado.current
    apretado.current = null
    if (!a || Math.hypot(ev.clientX - a.x, ev.clientY - a.y) > 6) return
    const j = bajoElCursor(ev)
    if (j >= 0) alMirar({ a: 'camion', j })
  }

  if (estado === 'sin-webgl') return <>{respaldo()}</>
  const guardar = (id: string) => (el: HTMLElement | null) => {
    if (el) nombres.current.set(id, el)
    else nombres.current.delete(id)
  }
  const seguido = mirada.a === 'camion' ? plan.current?.camiones[mirada.j] : undefined
  const enFila = (n: number) => (n ? ` · ${n} en fila` : '')

  return (
    <div className="absolute inset-0">
      <div ref={caja} className="absolute inset-0" role="img" aria-label={etiqueta} onPointerDown={(ev) => (apretado.current = { x: ev.clientX, y: ev.clientY })} onPointerUp={soltar} />
      <div className="pointer-events-none absolute inset-0 isolate overflow-hidden" aria-hidden>
        {palas.map((hace, k) => (
          <Nombre key={k} guardar={guardar(`pala-${k}`)} elegido={mirada.a === 'pala' && mirada.k === k} alTocar={() => alMirar({ a: 'pala', k })} color={hace === 'cargando' ? 'bg-acento' : hace === 'libre' ? 'bg-tinta-tenue' : 'bg-falla'}>
            Pala {k + 1}
            <span className="font-normal text-tinta-suave">
              {HACE_PALA[hace]}
              {enFila(filas.palas[k])}
            </span>
          </Nombre>
        ))}
        <Nombre guardar={guardar('chancador')} elegido={mirada.a === 'chancador'} alTocar={() => alMirar({ a: 'chancador' })} color={descargando ? 'bg-acento' : 'bg-tinta-tenue'}>
          Chancador
          <span className="font-normal text-tinta-suave">
            {descargando ? 'recibiendo' : 'libre'}
            {enFila(filas.chancador)}
          </span>
        </Nombre>
        {seguido && mirada.a === 'camion' && (
          <Nombre guardar={guardar('camion')} elegido alTocar={() => alMirar({ a: 'todo' })} color="bg-acento">
            Camión {mirada.j + 1}
            <span className="font-normal text-tinta-suave">{HACE_CAMION[seguido.haciendo]}</span>
          </Nombre>
        )}
      </div>
      {estado !== 'listo' && (
        <div className="absolute inset-0 grid place-items-center text-[13.5px] text-tinta-suave" role="status">
          {estado === 'cargando' ? 'Cargando el rajo…' : 'No se pudo cargar el rajo. Prueba recargando la página.'}
        </div>
      )}
    </div>
  )
}

const V = new THREE.Vector3()
/** Un punto un poco más arriba de un camión, para su nombre y para tocarlo. */
const sobre = (c: { x: number; y: number; z: number }) => V.set(c.x, c.y + 15, c.z)

function Nombre({ guardar, elegido, alTocar, color, children }: { guardar: (el: HTMLElement | null) => void; elegido: boolean; alTocar: () => void; color: string; children: ReactNode }) {
  return (
    <button ref={guardar} type="button" tabIndex={-1} onClick={alTocar} className="group absolute top-0 left-0 opacity-0 transition-opacity duration-200" style={{ willChange: 'transform', '--tallo': '22px' } as CSSProperties}>
      <span className="absolute bottom-0 left-0 h-(--tallo) w-px bg-tinta/55" />
      <span className={cn('absolute bottom-(--tallo) left-0 flex -translate-x-1/2 items-center gap-1.5 rounded-md border bg-superficie/95 px-2 py-1 text-[12px] leading-none font-semibold whitespace-nowrap shadow-[0_1px_3px_rgb(0_0_0/0.2)] backdrop-blur transition-colors group-hover:border-acento', elegido && 'border-acento ring-2 ring-acento/30')}>
        <span className={cn('size-1.5 rounded-full', color)} />
        {children}
      </span>
    </button>
  )
}
