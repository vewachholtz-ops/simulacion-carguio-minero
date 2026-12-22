// El plano detallado de un área: cada equipo con su dibujo, su nombre y su estado a la hora que se mira, y entre ellos lo que
// corre. Si un equipo está detenido, su dibujo se queda quieto y lo que entra y sale de él se apaga.
import { EQUIPO } from '../distrito/demo'
import { COLOR_EQUIPO } from '../distrito/ui'
import { NB, numero } from '../lib/formato'
import { cn } from '../lib/utiles'
import { type Corriente, equipoEn, ETAPA, lectura } from './datos'
import { DibujoPieza } from './piezas'
import { camino, type FlujoPlano, MEDIDA, type NodoPlano, type Plano, type Punto } from './planos'
import { COLOR_CORRIENTE } from './simbolos'

export const ANCHO_PLANO = 1240

/** Cómo se dibuja cada corriente: el grosor de la cañería y el trazo que avanza por dentro. */
const TRAZO: Record<Corriente, { grueso: number; ancho: number; guion: string; punta?: 'round' }> = {
  mineral: { grueso: 9, ancho: 5, guion: '0.1 12', punta: 'round' },
  pulpa: { grueso: 5, ancho: 2.2, guion: '8 4' },
  concentrado: { grueso: 7, ancho: 2.8, guion: '14 10' },
  relave: { grueso: 6, ancho: 2.4, guion: '12 5 2 5' },
  agua: { grueso: 4.5, ancho: 2.6, guion: '0.1 6', punta: 'round' },
  solucion: { grueso: 4.5, ancho: 2.2, guion: '6 6' },
}

/** El mismo camino, sin sus primeros tantos puntos de largo. */
function recortar(p: Punto[], cuanto: number): Punto[] {
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b] = [p[i], p[i + 1]]
    const largo = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (largo > cuanto) return [[a[0] + ((b[0] - a[0]) / largo) * cuanto, a[1] + ((b[1] - a[1]) / largo) * cuanto], ...p.slice(i + 1)]
    cuanto -= largo
  }
  return p
}

/** Lo que una cañería comparte con otra donde se juntan o se separan: ahí el trazo que avanza es de una sola. */
const COMPARTIDO = 21
function sinCompartir(f: FlujoPlano, p: Punto[]): Punto[] {
  const q = f.desde ? recortar(p, COMPARTIDO) : p
  return f.hasta ? recortar([...q].reverse(), COMPARTIDO).reverse() : q
}

/** Un trazo de puntos con las esquinas redondeadas. */
function redondo(p: Punto[], r = 9) {
  let d = `M${p[0].join(' ')}`
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]]
    const [u, v] = [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1])]
    const q = Math.min(r, u / 2, v / 2)
    if (q < 0.5) {
      d += ` L${b.join(' ')}`
      continue
    }
    d += ` L${b[0] - ((b[0] - a[0]) / u) * q} ${b[1] - ((b[1] - a[1]) / u) * q} Q${b.join(' ')} ${b[0] + ((c[0] - b[0]) / v) * q} ${b[1] + ((c[1] - b[1]) / v) * q}`
  }
  return `${d} L${p[p.length - 1].join(' ')}`
}

export function DibujoPlano({ plano, h, elegido, alElegir }: { plano: Plano; h: number; elegido: string | null; alElegir: (codigo: string | null) => void }) {
  const nodo = new Map(plano.nodos.map((n) => [n.id, n]))
  const parado = (id: string) => {
    const e = EQUIPO.get(nodo.get(id)?.codigo ?? '')
    return !!e && equipoEn(e, h).estado !== 'operativo'
  }
  return (
    <svg viewBox={`0 0 ${ANCHO_PLANO} ${plano.alto}`} className="entra-plano block h-auto w-full min-w-[56rem] text-tinta" role="group" aria-label={`Plano de ${plano.titulo.toLowerCase()}`}>
      <defs>
        {(Object.keys(TRAZO) as Corriente[]).map((c) => (
          <marker key={c} id={`punta-${c}`} viewBox="0 0 10 10" refX="7" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto-start-reverse">
            <path d="M0 0.5 L10 5 L0 9.5 z" fill={COLOR_CORRIENTE[c]} />
          </marker>
        ))}
      </defs>
      {plano.zonas.map((z) => (
        <g key={z.texto}>
          <rect x={z.x} y={z.y} width={z.w} height={z.h} rx="10" fill="var(--fondo)" fillOpacity={0.55} stroke="var(--linea)" />
          <text x={z.x + 12} y={z.y + 19} fontSize="12" fontWeight="650" fill="var(--tinta-tenue)">
            {z.texto}
          </text>
        </g>
      ))}
      {plano.flujos.map((f, i) => {
        const [de, a] = [nodo.get(f.de)!, nodo.get(f.a)!]
        const p = camino(f, de, a)
        const d = redondo(p)
        const t = TRAZO[f.c]
        const color = COLOR_CORRIENTE[f.c]
        const quieto = parado(f.de) || parado(f.a)
        const medio: Punto = f.en ?? [(p[0][0] + p[p.length - 1][0]) / 2, (p[0][1] + p[p.length - 1][1]) / 2 - 9]
        return (
          <g key={i} opacity={quieto ? 0.32 : 1} className="transition-opacity duration-500">
            <path d={d} fill="none" stroke={color} strokeWidth={t.grueso} strokeOpacity={0.2} strokeLinejoin="round" />
            <path d={redondo(sinCompartir(f, p))} fill="none" stroke={color} strokeWidth={t.ancho} strokeDasharray={t.guion} strokeLinecap={t.punta} strokeLinejoin="round" className={cn('flujo-animado', quieto && 'quieto')} />
            {/* la que se junta con otra no lleva flecha: la flecha es de la que llega */}
            {!f.hasta && <path d={d} fill="none" stroke="none" strokeWidth={2} markerEnd={`url(#punta-${f.c})`} />}
            {f.texto && (
              <text x={medio[0]} y={medio[1]} fontSize="11.5" textAnchor="middle" fill={color} fontWeight={600} stroke="var(--superficie)" strokeWidth={3.5} paintOrder="stroke">
                {f.texto}
              </text>
            )}
          </g>
        )
      })}
      {plano.nodos.map((n) =>
        n.pieza === 'puerta' ? (
          <Puerta key={n.id} n={n} h={h} sale={plano.flujos.find((f) => f.de === n.id)} entra={plano.flujos.find((f) => f.a === n.id)} />
        ) : (
          <Nodo key={n.id} n={n} h={h} elegido={!!n.codigo && n.codigo === elegido} alElegir={alElegir} />
        ),
      )}
    </svg>
  )
}

/** La lectura que se muestra junto a una pieza. */
function Lectura({ n, h, x, y, ancla }: { n: NodoPlano; h: number; x: number; y: number; ancla: 'middle' | 'start' | 'end' }) {
  const v = n.lee && ETAPA.get(n.lee[0])?.variables[n.lee[1]]
  if (!v) return null
  const { valor, estado } = lectura(v, h)
  const fuera = estado === 'fuera'
  return (
    <text x={x} y={y} fontSize="12" textAnchor={ancla} className="tabular-nums" fill={fuera ? 'var(--falla)' : 'var(--tinta-suave)'} fontWeight={fuera ? 700 : 500} stroke="var(--superficie)" strokeWidth={3} paintOrder="stroke">
      <title>{v.nombre}</title>
      {fuera ? (valor > v.rango[1] ? '▲ ' : '▼ ') : ''}
      {numero(valor, v.decimales)}
      {NB}
      {v.unidad}
    </text>
  )
}

/** Por dónde entra o sale lo que viene de otra área. */
function Puerta({ n, h, sale, entra }: { n: NodoPlano; h: number; sale?: FlujoPlano; entra?: FlujoPlano }) {
  const l = sale ? (sale.lados ?? ['d', 'i'])[0] : (entra?.lados ?? ['d', 'i'])[1]
  // el texto va del lado contrario al flujo; pegado al borde izquierdo no cabe, y va arriba
  const arriba = sale && l === 'd'
  const [x, y, ancla] = arriba ? ([Math.max(18, n.x - 30), n.y - 14, 'start'] as const) : l === 'i' ? ([n.x + 10, n.y + 4, 'start'] as const) : ([n.x - 10, n.y + 4, 'end'] as const)
  return (
    <g>
      <text x={x} y={y} fontSize="12.5" fontWeight="600" textAnchor={ancla} fill="var(--tinta)" stroke="var(--superficie)" strokeWidth={3} paintOrder="stroke">
        {n.texto}
      </text>
      <Lectura n={n} h={h} x={x} y={y + 16} ancla={ancla} />
    </g>
  )
}

function Nodo({ n, h, elegido, alElegir }: { n: NodoPlano; h: number; elegido: boolean; alElegir: (codigo: string | null) => void }) {
  const e = n.codigo ? EQUIPO.get(n.codigo) : undefined
  const { estado, nota } = e ? equipoEn(e, h) : { estado: 'operativo' as const, nota: undefined }
  const k = n.escala ?? 1
  const [mx, my] = MEDIDA[n.pieza].map((v) => v * k)
  const nombre = e?.corto.replace('Perforadora', 'Perf.') ?? n.texto
  const enY = n.arriba ? -my - 7 : my + 14
  const conNovedad = estado !== 'operativo' || !!nota
  const chico = mx < 32
  const dibujo = (
    <>
      <rect
        x={-mx - 9}
        y={-my - (n.arriba ? 24 : 9)}
        width={mx * 2 + 18}
        height={my * 2 + (n.lee ? 45 : 30)}
        rx={8}
        className="fondo-nodo"
        fill={elegido ? 'var(--acento-tinte)' : 'transparent'}
        stroke={elegido ? 'var(--acento)' : 'transparent'}
        strokeWidth={1.6}
      />
      <g transform={`scale(${k})`} className={cn(estado !== 'operativo' && 'pieza-quieta')}>
        <DibujoPieza pieza={n.pieza} />
      </g>
      {conNovedad && (
        <g transform={`translate(${mx + 1} ${-my - 1})`}>
          <circle r="7.5" fill={estado === 'operativo' ? 'var(--alerta)' : COLOR_EQUIPO[estado]} stroke="var(--superficie)" strokeWidth={1.6} className={cn(estado === 'falla' && 'animate-pulse')} />
          <text fontSize="10.5" textAnchor="middle" dy="3.6" fill="var(--superficie)" fontWeight="800">
            !
          </text>
        </g>
      )}
      <text y={enY} textAnchor="middle" fontSize={chico ? 11 : 12.5} fontWeight={e ? 650 : 500} fill={e ? 'var(--tinta)' : 'var(--tinta-suave)'} stroke="var(--superficie)" strokeWidth={3} paintOrder="stroke">
        {nombre}
      </text>
      <Lectura n={n} h={h} x={0} y={n.arriba ? my + 15 : my + 29} ancla="middle" />
    </>
  )
  if (!e) return <g transform={`translate(${n.x} ${n.y})`}>{dibujo}</g>
  const elegir = () => alElegir(elegido ? null : e.codigo)
  return (
    <g
      transform={`translate(${n.x} ${n.y})`}
      role="button"
      tabIndex={0}
      aria-pressed={elegido}
      aria-label={`${e.corto}, ${estado === 'operativo' ? (nota ? 'operativo con aviso' : 'operativo') : estado}`}
      className="nodo cursor-pointer focus:outline-none"
      onClick={elegir}
      onKeyDown={(ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault()
          elegir()
        }
      }}
    >
      <title>{`${e.corto} · ${e.nombre}${nota ? `: ${nota}` : ''}`}</title>
      {dibujo}
    </g>
  )
}
