// El diagrama completo del proceso, del rajo al puerto: cada etapa con su símbolo, su variable principal a la hora que se
// mira y cuántos equipos tienen novedad; los flujos avanzan en su sentido y llevan el color de lo que transportan.
import { NB, numero } from '../lib/formato'
import { type Area, CORRIENTES, type Corriente, equipoEn, ETAPA, ETAPAS_PROCESO, type Etapa, lectura, TRAMOS, type Tramo } from './datos'
import { COLOR_CORRIENTE, SimboloEtapa } from './simbolos'

export const ANCHO = 1240
export const ALTO = 700
/** La mitad del ancho y del alto de la caja de cada etapa (símbolo y rótulos). */
const MEDIO_X = 58
const MEDIO_Y = 44

export type Caja = [x: number, y: number, w: number, h: number]
export const COMPLETA: Caja = [0, 0, ANCHO, ALTO]

/** La parte del diagrama que ocupa un área, con aire alrededor y las proporciones del dibujo. */
export function cajaDe(area: Area): Caja {
  const e = ETAPAS_PROCESO.filter((x) => x.area === area)
  const [x0, x1] = [Math.min(...e.map((v) => v.x)) - 90, Math.max(...e.map((v) => v.x)) + 90]
  const [y0, y1] = [Math.min(...e.map((v) => v.y)) - 80, Math.max(...e.map((v) => v.y)) + 100]
  const w = Math.max(x1 - x0, ((y1 - y0) * ANCHO) / ALTO)
  const h = (w * ALTO) / ANCHO
  return [(x0 + x1) / 2 - w / 2, (y0 + y1) / 2 - h / 2, w, h]
}

/** El diagrama completo. `caja` es la parte que se ve: al pasar a un área, se acerca hasta ella. */
export function Diagrama({ caja, h, elegida, alElegir }: { caja: Caja; h: number; elegida: string | null; alElegir: (id: string | null) => void }) {
  return (
    <svg viewBox={caja.join(' ')} className="block h-auto w-full min-w-[56rem] text-tinta" style={{ aspectRatio: `${ANCHO} / ${ALTO}` }} role="group" aria-label="Diagrama del proceso">
      <defs>
        {(Object.keys(CORRIENTES) as Corriente[]).map((c) => (
          <marker key={c} id={`flecha-${c}`} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={COLOR_CORRIENTE[c]} />
          </marker>
        ))}
      </defs>

      {/* las dos zonas: la faena en la cordillera y la costa */}
      <g className="text-tinta-tenue">
        <rect x="10" y="44" width="1220" height="396" rx="10" fill="var(--fondo)" fillOpacity={0.5} stroke="var(--linea)" />
        <text x="24" y="66" fontSize="12" fontWeight="600" letterSpacing="1.4" fill="currentColor">
          FAENA ESCONDIDA · 3.100 M S. N. M.
        </text>
        <rect x="10" y="466" width="680" height="226" rx="10" fill="var(--fondo)" fillOpacity={0.5} stroke="var(--linea)" />
        <text x="98" y="488" fontSize="12" fontWeight="600" letterSpacing="1.4" fill="currentColor">
          ÓXIDOS Y BAJA LEY · CÁTODOS
        </text>
        <rect x="790" y="466" width="440" height="226" rx="10" fill="var(--acento-tinte)" fillOpacity={0.35} stroke="var(--linea)" />
        <text x="806" y="488" fontSize="12" fontWeight="600" letterSpacing="1.4" fill="currentColor">
          COSTA · ANTOFAGASTA
        </text>
      </g>

      {TRAMOS.map((t, i) => {
        const a = ETAPA.get(t.desde)!
        const b = ETAPA.get(t.hasta)!
        return <Flujo key={i} t={t} a={a} b={b} />
      })}

      {ETAPAS_PROCESO.map((e) => (
        <Nodo key={e.id} e={e} h={h} elegida={e.id === elegida} alElegir={() => alElegir(e.id === elegida ? null : e.id)} />
      ))}
    </svg>
  )
}

/** El trazado de un flujo: sale por el lado de la etapa que mira hacia donde va y entra por el que mira de donde viene. */
function trazado(t: Tramo, a: Etapa, b: Etapa) {
  const puntos: [number, number][] = [[a.x, a.y], ...(t.por ?? []), [b.x, b.y]]
  const borde = (desde: [number, number], hacia: [number, number]): [number, number] => {
    const dx = hacia[0] - desde[0]
    const dy = hacia[1] - desde[1]
    if (Math.abs(dx) >= Math.abs(dy)) return [desde[0] + Math.sign(dx) * MEDIO_X, desde[1]]
    return [desde[0], desde[1] + Math.sign(dy) * (dy > 0 ? MEDIO_Y + 34 : MEDIO_Y)]
  }
  puntos[0] = borde(puntos[0], puntos[1])
  puntos[puntos.length - 1] = borde(puntos[puntos.length - 1], puntos[puntos.length - 2])
  return puntos
}

function Flujo({ t, a, b }: { t: Tramo; a: Etapa; b: Etapa }) {
  const p = trazado(t, a, b)
  const d = `M${p.map(([x, y]) => `${x} ${y}`).join(' L')}`
  const color = COLOR_CORRIENTE[t.corriente]
  // el rótulo va en la mitad del tramo más largo
  let mejor = 0
  let largo = 0
  for (let i = 0; i < p.length - 1; i++) {
    const l = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1])
    if (l > largo) {
      largo = l
      mejor = i
    }
  }
  const mx = (p[mejor][0] + p[mejor + 1][0]) / 2
  const my = (p[mejor][1] + p[mejor + 1][1]) / 2
  const vertical = Math.abs(p[mejor + 1][1] - p[mejor][1]) > Math.abs(p[mejor + 1][0] - p[mejor][0])
  return (
    <g>
      <path d={d} fill="none" stroke={color} strokeWidth={4} strokeOpacity={0.28} strokeLinejoin="round" />
      <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" markerEnd={`url(#flecha-${t.corriente})`} />
      <path d={d} fill="none" stroke="var(--superficie)" strokeWidth={2} strokeDasharray="4 8" className="flujo-animado" />
      {t.rotulo && (
        <text
          x={vertical ? mx + 8 : mx}
          y={vertical ? my : my - 8}
          fontSize="11.5"
          textAnchor={vertical ? 'start' : 'middle'}
          dominantBaseline={vertical ? 'middle' : 'auto'}
          fill={color}
          fontWeight={600}
          stroke="var(--superficie)"
          strokeWidth={3.5}
          paintOrder="stroke"
        >
          {t.rotulo}
        </text>
      )}
    </g>
  )
}

function Nodo({ e, h, elegida, alElegir }: { e: Etapa; h: number; elegida: boolean; alElegir: () => void }) {
  // manda la variable que esté fuera de rango; si ninguna, la primera
  const lecturas = e.variables.map((v) => ({ v, ...lectura(v, h) }))
  const principal = lecturas.find((l) => l.estado === 'fuera') ?? lecturas[0]
  const novedades = e.equipos.filter((q) => {
    const x = equipoEn(q, h)
    return x.estado !== 'operativo' || x.nota
  }).length
  const fuera = principal?.estado === 'fuera'
  return (
    <g
      transform={`translate(${e.x} ${e.y})`}
      className="nodo cursor-pointer focus:outline-none"
      role="button"
      tabIndex={0}
      aria-pressed={elegida}
      aria-label={`${e.nombre}${principal ? `: ${principal.v.nombre} ${numero(principal.valor, principal.v.decimales)} ${principal.v.unidad}${fuera ? ', fuera de rango' : ''}` : ''}`}
      onClick={alElegir}
      onKeyDown={(ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault()
          alElegir()
        }
      }}
    >
      <rect
        x={-MEDIO_X - 6}
        y={-MEDIO_Y - 6}
        width={(MEDIO_X + 6) * 2}
        height={MEDIO_Y * 2 + 46}
        rx={10}
        fill={elegida ? 'var(--acento-tinte)' : 'var(--superficie)'}
        stroke={elegida ? 'var(--acento)' : 'var(--linea)'}
        strokeWidth={elegida ? 2 : 1}
      />
      <g transform="translate(0 -6) scale(0.86)">
        <SimboloEtapa simbolo={e.simbolo} />
      </g>
      {novedades > 0 && (
        <g transform={`translate(${MEDIO_X - 6} ${-MEDIO_Y + 2})`}>
          <circle r="9" fill="var(--alerta)" />
          <text fontSize="11" textAnchor="middle" dy="3.8" fill="var(--superficie)" fontWeight="700">
            {novedades}
          </text>
        </g>
      )}
      <text y={MEDIO_Y + 6} textAnchor="middle" fontSize="14" fontWeight="650" fill="var(--tinta)">
        {e.corto}
      </text>
      {principal && (
        <text y={MEDIO_Y + 25} textAnchor="middle" fontSize="13" className="tabular-nums" fill={fuera ? 'var(--falla)' : 'var(--tinta-suave)'} fontWeight={fuera ? 700 : 500}>
          {fuera ? (principal.valor > principal.v.rango[1] ? '▲ ' : '▼ ') : ''}
          {numero(principal.valor, principal.v.decimales)}
          {NB}
          {principal.v.unidad}
        </text>
      )}
    </g>
  )
}
