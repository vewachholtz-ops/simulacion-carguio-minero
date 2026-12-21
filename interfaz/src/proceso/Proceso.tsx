// El proceso del rajo al puerto, como un diagrama de flujo: cada etapa con su símbolo, su variable principal y el
// estado de sus equipos; los flujos avanzan en su sentido y llevan el color de lo que transportan. Al elegir una etapa,
// su ficha muestra las variables de los últimos 7 días contra su rango y los equipos, y lleva al mismo sector en 3D.
import { ArrowRight, TriangleAlert, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { DISTRITO } from '../distrito/demo'
import { EstadoDeEquipo } from '../distrito/ui'
import { NB, numero } from '../lib/formato'
import { cn } from '../lib/utiles'
import { AREAS_PROCESO, type Area, CORRIENTES, CORTE_PROCESO, type Corriente, ETAPA, ETAPAS_PROCESO, type Etapa, TRAMOS, type Tramo, type Variable } from './datos'
import { COLOR_CORRIENTE, SimboloEtapa } from './simbolos'

const ANCHO = 1240
const ALTO = 700
/** La mitad del ancho y del alto de la caja de cada etapa (símbolo y rótulos). */
const MEDIO_X = 58
const MEDIO_Y = 44

export function Proceso() {
  const [area, setArea] = useState<Area | 'todo'>('todo')
  const [elegida, setElegida] = useState<string | null>('ciclones')
  const etapa = elegida ? ETAPA.get(elegida) : undefined
  const fuera = ETAPAS_PROCESO.reduce((n, e) => n + e.variables.filter((v) => v.estado === 'fuera').length, 0)
  const total = ETAPAS_PROCESO.reduce((n, e) => n + e.variables.length, 0)

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div className="max-w-[72ch]">
          <p className="mb-1 text-[11.5px] font-semibold tracking-[0.1em] text-tinta-tenue uppercase">Del rajo al puerto</p>
          <h2 id="proceso-titulo" className="ancha text-[1.6rem] leading-tight font-bold tracking-[-0.01em] sm:text-[1.9rem]">
            El proceso
          </h2>
          <p className="mt-1 text-[14.5px] leading-relaxed text-tinta-suave">
            Cómo pasa el mineral de los rajos a concentrado y a cátodos, con la variable principal de cada etapa al corte y sus equipos. Elige una
            etapa para ver sus últimos 7 días.
          </p>
        </div>
        <p className="inline-flex items-center gap-2 rounded-md border border-alerta/40 bg-alerta-tinte px-2.5 py-1.5 text-[12.5px] text-tinta-suave">
          <span className="font-bold tracking-[0.08em] text-alerta">DEMO</span>
          {fuera} de {total} variables fuera de rango · corte {CORTE_PROCESO}
        </p>
      </div>

      <div role="tablist" aria-label="Áreas del proceso" className="mb-3 flex flex-wrap gap-1.5">
        {AREAS_PROCESO.map((a) => (
          <button
            key={a.id}
            role="tab"
            type="button"
            aria-selected={area === a.id}
            onClick={() => setArea(a.id)}
            className={cn(
              'h-8 rounded-md border px-3 text-[13px] text-tinta-suave hover:bg-hundida hover:text-tinta',
              area === a.id && 'border-acento bg-acento-tinte font-semibold text-acento-hondo',
            )}
          >
            {a.nombre}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="overflow-x-auto rounded-lg border bg-superficie sombra-suave">
          <Diagrama area={area} elegida={elegida} alElegir={setElegida} />
          <Leyenda />
        </div>
        {etapa ? (
          <FichaEtapa e={etapa} alCerrar={() => setElegida(null)} />
        ) : (
          <div className="grid place-items-center rounded-lg border border-dashed p-6 text-center text-[13.5px] text-tinta-tenue">Elige una etapa del diagrama.</div>
        )}
      </div>
    </div>
  )
}

function Diagrama({ area, elegida, alElegir }: { area: Area | 'todo'; elegida: string | null; alElegir: (id: string | null) => void }) {
  const activa = (e: Etapa) => area === 'todo' || e.area === area
  return (
    <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} className="block h-auto w-full min-w-[56rem] text-tinta" role="group" aria-label="Diagrama del proceso">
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
        const encendido = activa(a) || activa(b)
        return <Flujo key={i} t={t} a={a} b={b} tenue={!encendido} />
      })}

      {ETAPAS_PROCESO.map((e) => (
        <Nodo key={e.id} e={e} tenue={!activa(e)} elegida={e.id === elegida} alElegir={() => alElegir(e.id === elegida ? null : e.id)} />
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

function Flujo({ t, a, b, tenue }: { t: Tramo; a: Etapa; b: Etapa; tenue: boolean }) {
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
    <g opacity={tenue ? 0.2 : 1} className="transition-opacity">
      <path d={d} fill="none" stroke={color} strokeWidth={4} strokeOpacity={0.28} strokeLinejoin="round" />
      <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" markerEnd={`url(#flecha-${t.corriente})`} />
      <path d={d} fill="none" stroke="var(--superficie)" strokeWidth={2} strokeDasharray="4 8" className={tenue ? undefined : 'flujo-animado'} />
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

function Nodo({ e, tenue, elegida, alElegir }: { e: Etapa; tenue: boolean; elegida: boolean; alElegir: () => void }) {
  const principal = e.variables[0]
  const novedades = e.equipos.filter((q) => q.estado !== 'operativo' || q.nota).length
  const fuera = principal?.estado === 'fuera'
  return (
    <g
      transform={`translate(${e.x} ${e.y})`}
      opacity={tenue ? 0.25 : 1}
      className="cursor-pointer transition-opacity focus:outline-none"
      role="button"
      tabIndex={0}
      aria-pressed={elegida}
      aria-label={`${e.nombre}${principal ? `: ${principal.nombre} ${numero(principal.valor, principal.decimales)} ${principal.unidad}${fuera ? ', fuera de rango' : ''}` : ''}`}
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
          {fuera ? '▲ ' : ''}
          {numero(principal.valor, principal.decimales)}
          {NB}
          {principal.unidad}
        </text>
      )}
    </g>
  )
}

function Leyenda() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-2.5 text-[12px] text-tinta-suave">
      {(Object.keys(CORRIENTES) as Corriente[]).map((c) => (
        <span key={c} className="inline-flex items-center gap-1.5">
          <span className="inline-block h-[3px] w-5 rounded-full" style={{ background: COLOR_CORRIENTE[c] }} aria-hidden />
          {CORRIENTES[c]}
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-grid size-4 place-items-center rounded-full bg-alerta text-[10px] font-bold text-superficie" aria-hidden>
          n
        </span>
        Equipos con novedad
      </span>
      <span className="font-semibold text-falla">▲ fuera de rango</span>
    </div>
  )
}

function FichaEtapa({ e, alCerrar }: { e: Etapa; alCerrar: () => void }) {
  const sector = DISTRITO.sectores.find((s) => s.def.id === e.sector)
  const area = AREAS_PROCESO.find((a) => a.id === e.area)?.nombre
  return (
    <aside aria-label={`Ficha de ${e.nombre}`} className="flex flex-col rounded-lg border bg-superficie sombra-suave">
      <div className="flex items-start gap-3 border-b px-4 pt-3.5 pb-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold tracking-[0.08em] text-tinta-tenue uppercase">{area}</p>
          <h3 className="ancha text-[17px] leading-tight font-bold">{e.nombre}</h3>
        </div>
        <button type="button" onClick={alCerrar} className="-mr-1.5 inline-flex size-8 items-center justify-center rounded-md text-tinta-tenue hover:bg-hundida hover:text-tinta" aria-label="Cerrar la ficha">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <div className="space-y-4 px-4 py-3.5 text-[13.5px]">
        <p className="leading-relaxed text-tinta-suave">{e.descripcion}</p>
        <div>
          <h4 className="mb-2 text-[12px] font-semibold tracking-[0.06em] text-tinta-tenue uppercase">Últimos 7 días, hora a hora</h4>
          <ul className="space-y-3">
            {e.variables.map((v) => (
              <li key={v.nombre}>
                <VariableConSerie v={v} />
              </li>
            ))}
          </ul>
        </div>
        {e.equipos.length > 0 && (
          <div>
            <h4 className="mb-1.5 text-[12px] font-semibold tracking-[0.06em] text-tinta-tenue uppercase">Equipos</h4>
            <ul className="divide-y text-[12.5px]">
              {e.equipos.map((q) => (
                <li key={q.codigo} className="py-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11.5px] font-semibold">{q.codigo}</span>
                    <span className="min-w-0 flex-1 truncate text-tinta-suave">
                      {q.nombre}
                      {q.flota && ` · ${q.flota.operativos} de ${q.flota.total}`}
                    </span>
                    <EstadoDeEquipo estado={q.estado} />
                  </div>
                  {q.nota && (
                    <p className="mt-1 flex gap-1.5 text-[12px] leading-snug text-tinta-suave">
                      <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-alerta" aria-hidden />
                      {q.nota}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        {sector && (
          <a
            href={`#distrito/${sector.def.id}`}
            className="flex items-center justify-between gap-2 rounded-md border border-acento/40 bg-acento-tinte px-3 py-2.5 font-medium text-acento-hondo hover:border-acento"
          >
            Ver {sector.def.corto} en el distrito 3D
            <ArrowRight className="size-4" aria-hidden />
          </a>
        )}
      </div>
    </aside>
  )
}

function VariableConSerie({ v }: { v: Variable }) {
  const fuera = v.estado === 'fuera'
  const { linea, banda } = useMemo(() => {
    const w = 300
    const h = 46
    const min = Math.min(...v.serie, v.rango[0])
    const max = Math.max(...v.serie, v.rango[1])
    const margen = (max - min) * 0.12 || 1
    const y = (n: number) => h - ((n - (min - margen)) / (max - min + 2 * margen)) * h
    const x = (i: number) => (i / (v.serie.length - 1)) * w
    return {
      linea: v.serie.map((n, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(n).toFixed(1)}`).join(''),
      banda: { y: y(v.rango[1]), alto: y(v.rango[0]) - y(v.rango[1]) },
    }
  }, [v])
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-tinta-suave">{v.nombre}</span>
        <span className={cn('cifras font-semibold', fuera && 'text-falla')}>
          {numero(v.valor, v.decimales)}
          {NB}
          {v.unidad}
        </span>
      </div>
      <svg viewBox="0 0 300 46" className="mt-1 h-[46px] w-full overflow-visible" preserveAspectRatio="none" aria-hidden>
        <rect x="0" y={banda.y} width="300" height={banda.alto} fill="var(--acento-tinte)" />
        <path d={linea} fill="none" stroke={fuera ? 'var(--falla)' : 'var(--dato)'} strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
      </svg>
      <p className="mt-0.5 text-[11.5px] text-tinta-tenue">
        Rango: {numero(v.rango[0], v.decimales)} a {numero(v.rango[1], v.decimales)}
        {NB}
        {v.unidad}
        {fuera && <span className="font-semibold text-falla"> · fuera de rango</span>}
      </p>
    </div>
  )
}
