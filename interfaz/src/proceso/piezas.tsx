// Las piezas de los planos detallados, en el mismo trazo de los símbolos del proceso: tinta fina, relleno de papel y color
// solo en lo que corre. Cada una va centrada en el origen y ocupa lo que dice MEDIDA. Las que giran o avanzan se mueven con
// CSS mientras su equipo esté operando.
import type { CSSProperties, ReactNode } from 'react'
import type { Pieza } from './planos'

const T = { stroke: 'currentColor', strokeWidth: 1.4, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }
const P = { fill: 'var(--superficie)', ...T }
const H = { fill: 'var(--hundida)', ...T }
const color = (c: string, o = 0.4) => ({ fill: `var(--flujo-${c})`, fillOpacity: o, stroke: 'none' })
const olas = (x0: number, x1: number, y: number) => {
  const n = Math.round((x1 - x0) / 14)
  return `M${x0} ${y} ${'q3.5 -4 7 0 t7 0 '.repeat(n)}`
}

/** Un tambor acostado con su carga; las rayas del casco avanzan: se ve que gira. */
function Tambor({ mx, my }: { mx: number; my: number }) {
  // el molino SAG y los de bolas son igual de largos, pero no igual de altos: cada uno se recorta con lo suyo
  const id = `tambor-${mx}-${my}`
  return (
    <g>
      <rect x={-mx} y={-my} width={mx * 2} height={my * 2} rx={my * 0.34} {...P} />
      <clipPath id={id}>
        <rect x={-mx + 2} y={-my + 1} width={mx * 2 - 4} height={my * 2 - 2} rx={my * 0.3} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <g className="pieza-gira" style={{ '--paso': `${my * 0.75}px` } as CSSProperties}>
          {Array.from({ length: 8 }, (_, k) => (
            <path key={k} d={`M${-mx} ${-my * 3 + k * my * 0.75} h${mx * 2}`} stroke="currentColor" strokeOpacity={0.16} strokeWidth={1.2} />
          ))}
        </g>
        <path d={`M${-mx} ${my * 0.42} Q0 ${my * 0.02} ${mx} ${my * 0.42} V${my} H${-mx} Z`} {...color('pulpa')} />
      </g>
      <path d={`M${-mx + 8} ${-my} V${my} M${mx - 8} ${-my} V${my}`} {...T} />
      <path d={`M${-mx - 9} -5 h9 M${-mx - 9} 5 h9 M${mx} -5 h9 M${mx} 5 h9`} {...T} />
    </g>
  )
}

const PIEZAS: Record<Pieza, () => ReactNode> = {
  pala: () => (
    <g>
      <rect x="-27" y="12" width="28" height="7" rx="3.5" {...H} />
      <rect x="-25" y="-8" width="24" height="19" rx="2" fill="var(--equipo)" {...T} />
      <rect x="-7" y="-5" width="6" height="7" {...P} />
      <path d="M-2 4 L22 -17 M10 -6 L20 8 M22 -17 L20 4" fill="none" {...T} />
      <path d="M15 5 h11 l-2 10 h-8 z" {...P} />
    </g>
  ),
  camion: () => (
    <g>
      <path d="M-30 -14 L8 -17 L14 -2 L-22 2 Z" fill="var(--equipo)" {...T} />
      <path d="M-24 -14 Q-10 -26 6 -16 Z" {...color('mineral', 0.75)} />
      <path d="M8 -4 H26 V8 H-24 V2" fill="none" {...T} />
      <rect x="14" y="-8" width="11" height="11" {...P} />
      {[-16, 16].map((x) => (
        <circle key={x} cx={x} cy="10" r="7" {...H} />
      ))}
    </g>
  ),
  perforadora: () => (
    <g>
      <path d="M4 -22 h8 V14 h-8 Z M4 -14 l8 -8 M4 -4 l8 -10 M4 6 l8 -10" fill="none" {...T} />
      <rect x="-16" y="0" width="20" height="13" rx="1.5" fill="var(--equipo)" {...T} />
      <rect x="-18" y="14" width="26" height="6" rx="3" {...H} />
      <path d="M8 14 V22" {...T} strokeDasharray="2 2" />
    </g>
  ),
  cargador: () => (
    <g>
      <path d="M-22 -6 H4 V6 H-22 Z" fill="var(--equipo)" {...T} />
      <rect x="-8" y="-14" width="10" height="9" {...P} />
      <path d="M4 0 L16 4 M14 -4 V9 H24 L20 -4 Z" fill="none" {...T} />
      {[-14, 2].map((x) => (
        <circle key={x} cx={x} cy="8" r="6" {...H} />
      ))}
    </g>
  ),
  bulldozer: () => (
    <g>
      <rect x="-20" y="2" width="30" height="11" rx="5.5" {...H} />
      <path d="M-18 -6 H8 V4 H-18 Z" fill="var(--equipo)" {...T} />
      <rect x="-14" y="-13" width="11" height="8" {...P} />
      <path d="M8 2 L16 4 M16 -6 Q21 3 18 12" fill="none" {...T} strokeWidth={2} />
    </g>
  ),
  motoniveladora: () => (
    <g>
      <path d="M-26 -4 H-6 V5 H-26 Z" fill="var(--equipo)" {...T} />
      <rect x="-10" y="-12" width="10" height="11" {...P} />
      <path d="M0 -2 L24 -4 M6 -2 L2 9 M14 -3 L20 9" fill="none" {...T} />
      {[-21, -10, 24].map((x) => (
        <circle key={x} cx={x} cy="7" r="5" {...H} />
      ))}
    </g>
  ),
  torre: () => (
    <g>
      <path d="M-14 -26 H14 V26 H-14 Z M-14 0 H14" {...P} />
      <path d="M-8 -14 L8 -8 M8 10 L-8 16" {...T} />
    </g>
  ),
  chancador: () => (
    <g>
      <path d="M-34 -30 L34 -30 L17 16 L-17 16 Z" {...P} />
      <path d="M-29 -28 L29 -28 L25 -18 L-25 -18 Z" {...color('mineral', 0.55)} />
      <path className="pieza-tiembla" d="M0 -20 L12 10 L-12 10 Z" {...H} />
      <path d="M-10 16 V26 M10 16 V26" {...T} />
      <circle cx="28" cy="10" r="6" {...H} />
      <path d="M14 10 H22" {...T} />
    </g>
  ),
  correa: () => (
    <g>
      <path d="M-52 -8 H52 A8 8 0 0 1 52 8 H-52 A8 8 0 0 1 -52 -8 Z" {...P} />
      <circle cx="-52" cy="0" r="5" {...H} />
      <circle cx="52" cy="0" r="5" {...H} />
      {[-34, -17, 0, 17, 34].map((x) => (
        <circle key={x} cx={x} cy="4" r="2" {...H} strokeWidth={1} />
      ))}
      <path className="flujo-animado" d="M-46 -11 H48" stroke="var(--flujo-mineral)" strokeWidth={6} strokeLinecap="round" strokeDasharray="0.1 12" fill="none" />
    </g>
  ),
  acopio: () => (
    <g>
      <path d="M-48 24 L0 -26 L48 24 Z" {...color('mineral', 0.32)} />
      <path d="M-48 24 L0 -26 L48 24 Z" fill="none" {...T} />
      <path d="M-18 -4 l3 3 M6 4 l3 3 M-26 14 l3 3 M18 12 l3 3 M-4 14 l3 3 M-2 -12 l3 3" {...T} strokeOpacity={0.5} />
      <path d="M-26 24 v5 h12 v-5 M-6 24 v5 h12 v-5 M14 24 v5 h12 v-5" fill="none" {...T} />
    </g>
  ),
  sag: () => (
    <g>
      <Tambor mx={36} my={28} />
      <rect x="-9" y="-31" width="18" height="62" rx="3" {...H} />
      <path d="M-50 -14 L-38 -3" {...T} />
      <path d="M-24 34 h12 M12 34 h12" {...T} strokeWidth={2.4} />
    </g>
  ),
  harnero: () => (
    <g className="pieza-tiembla">
      <path d="M-28 -10 L28 2 L28 12 L-28 0 Z" {...P} />
      <path d="M-28 -5 L28 7" stroke="var(--flujo-pulpa)" strokeWidth={2} strokeDasharray="3 3" />
      <path d="M-20 4 v10 M20 12 v6" {...T} />
    </g>
  ),
  cajon: () => (
    <g>
      <path d="M-17 -18 H17 V8 L8 20 H-8 L-17 8 Z" {...P} />
      <path d="M-15.5 -6 H15.5 V7 L7 18 H-7 L-15.5 7 Z" {...color('pulpa', 0.5)} />
    </g>
  ),
  bomba: () => (
    <g>
      <circle r="13" {...P} />
      <g className="pieza-rota">
        <path d="M0 -9 L7 6 L-7 6 Z" {...H} />
      </g>
      <path d="M0 -13 H16 V-6" fill="none" {...T} />
      <path d="M-12 14 H12" {...T} strokeWidth={2} />
    </g>
  ),
  bateria: () => (
    <g>
      <path d="M-40 -28 H40 V-22 H-40 Z" {...H} />
      {[-30, -15, 0, 15, 30].map((x) => (
        <g key={x}>
          <path d={`M${x - 6} -18 H${x + 6} V-8 L${x + 2} 18 H${x - 2} L${x - 6} -8 Z`} {...P} />
          <path d={`M${x - 5} -9 H${x + 5} L${x + 1.6} 16 H${x - 1.6} Z`} {...color('pulpa', 0.45)} />
        </g>
      ))}
      <path d="M-38 24 L38 24 L32 31 H-32 Z" {...P} />
    </g>
  ),
  bolas: () => (
    <g>
      <Tambor mx={36} my={18} />
      <path d="M16 -20 V20 M21 -20 V20" {...T} />
    </g>
  ),
  banco: () => (
    <g>
      {[-66, -33, 0, 33, 66].map((x) => (
        <g key={x}>
          <rect x={x - 15} y="-12" width="30" height="36" {...P} />
          <rect x={x - 14} y="0" width="28" height="23" {...color('pulpa', 0.3)} />
          <path d={`M${x - 14} -12 q3.5 -6 7 0 q3.5 -6 7 0 q3.5 -6 7 0 q3.5 -6 7 0 V-4 H${x - 14} Z`} {...color('concentrado', 0.55)} />
          <path d={`M${x} -26 V14 M${x - 7} 14 H${x + 7}`} {...T} />
          <rect x={x - 4} y="-28" width="8" height="7" {...H} />
          <g className="pieza-burbujas">
            <circle cx={x - 7} cy="16" r="1.4" {...T} fill="none" strokeWidth={0.9} />
            <circle cx={x + 8} cy="10" r="1.7" {...T} fill="none" strokeWidth={0.9} />
          </g>
        </g>
      ))}
    </g>
  ),
  columnas: () => (
    <g>
      {[-28, -9, 10, 29].map((x) => (
        <g key={x}>
          <rect x={x - 7} y="-36" width="14" height="70" rx="2" {...P} />
          <rect x={x - 6} y="-35" width="12" height="12" {...color('concentrado', 0.6)} />
          <rect x={x - 6} y="-22" width="12" height="55" {...color('pulpa', 0.28)} />
        </g>
      ))}
    </g>
  ),
  espesador: () => (
    <g>
      <path d="M-56 -14 H56 V2 L6 24 H-6 L-56 2 Z" {...P} />
      <path d="M-54 -8 H54 V-1 H-54 Z" {...color('agua', 0.35)} />
      <path d="M-54 1 L-6 23 H6 L54 1 Z" {...color('concentrado', 0.22)} />
      <path d="M0 -24 V16" {...T} />
      <path className="pieza-rastra" d="M-38 6 L0 16 L38 6" fill="none" {...T} />
      <rect x="-7" y="-27" width="14" height="7" {...H} />
    </g>
  ),
  ducto: () => (
    <g>
      <path d="M-56 -14 C-20 -14 -20 14 14 14 H56" fill="none" stroke="var(--flujo-concentrado)" strokeOpacity={0.3} strokeWidth={9} strokeLinecap="round" />
      <path className="flujo-animado" d="M-56 -14 C-20 -14 -20 14 14 14 H56" fill="none" stroke="var(--flujo-concentrado)" strokeWidth={2.4} strokeDasharray="9 7" />
      <path d="M-56 -19 C-18 -19 -16 9 14 9 H56 M-56 -9 C-22 -9 -24 19 14 19 H56" fill="none" {...T} />
    </g>
  ),
  arenas: () => (
    <g>
      {[-18, 0, 18].map((x) => (
        <path key={x} d={`M${x - 6} -26 H${x + 6} V-17 L${x + 2} 0 H${x - 2} L${x - 6} -17 Z`} {...P} />
      ))}
      <path d="M-34 26 L-6 4 H6 L34 26 Z" {...color('relave', 0.55)} />
      <path d="M-34 26 L-6 4 H6 L34 26 Z" fill="none" {...T} />
    </g>
  ),
  tranque: () => (
    <g>
      <path d="M-130 56 L-104 -30 L-84 -30 L-70 -12 H112 L130 56 Z" {...color('relave', 0.42)} />
      <path d="M-130 56 L-104 -30 L-84 -30 L-70 -12 H112 L130 56 Z" fill="none" {...T} />
      <path d="M-104 -30 L-120 56 M-94 -30 L-104 56 M-84 -30 L-86 56" {...T} strokeOpacity={0.35} />
      <path d="M-6 -12 H104 L92 12 Q52 24 14 10 Z" {...color('agua', 0.6)} />
      <path d={olas(4, 88, -4)} fill="none" stroke="var(--superficie)" strokeWidth={1.4} strokeOpacity={0.8} />
    </g>
  ),
  barcaza: () => (
    <g>
      <path d="M-26 2 H26 L20 12 H-20 Z" fill="var(--equipo)" {...T} />
      <rect x="-16" y="-10" width="12" height="12" {...P} />
      <circle cx="8" cy="-4" r="6" {...P} />
      <path d={olas(-26, 26, 15)} fill="none" stroke="var(--flujo-agua)" strokeWidth={1.4} />
    </g>
  ),
  piscina: () => (
    <g>
      <path d="M-66 -14 H66 L52 16 H-52 Z" {...P} />
      <path d="M-62 -7 H62 L51 15 H-51 Z" {...color('agua', 0.5)} />
      <path d={olas(-48, 48, 0)} fill="none" stroke="var(--superficie)" strokeWidth={1.4} />
    </g>
  ),
  pila: () => (
    <g>
      <path d="M-104 30 L-84 2 H-62 L-48 -26 H48 L62 2 H84 L104 30 Z" {...color('mineral', 0.32)} />
      <path d="M-104 30 L-84 2 H-62 L-48 -26 H48 L62 2 H84 L104 30 Z" fill="none" {...T} />
      <path className="flujo-animado vertical" d="M-34 -22 V26 M-10 -22 V26 M14 -22 V26 M38 -22 V26" stroke="var(--flujo-solucion)" strokeWidth={1.6} strokeDasharray="3 7" fill="none" />
    </g>
  ),
  apilador: () => (
    <g>
      <path d="M-58 14 L52 -20 M-58 20 L52 -14" {...T} />
      <path className="flujo-animado" d="M-54 11 L50 -21" stroke="var(--flujo-mineral)" strokeWidth={5} strokeLinecap="round" strokeDasharray="0.1 11" fill="none" />
      {[-40, -6, 28].map((x) => (
        <g key={x}>
          <path d={`M${x} ${11 - x * 0.31} V20`} {...T} />
          <circle cx={x} cy="22" r="4" {...H} />
        </g>
      ))}
    </g>
  ),
  riego: () => (
    <g>
      <path d="M-24 -6 H24" stroke="var(--flujo-solucion)" strokeWidth={3} strokeLinecap="round" />
      <path d="M-24 -10 H24 M-24 -2 H24" {...T} />
      <g className="pieza-gotas">
        {[-18, -6, 6, 18].map((x) => (
          <path key={x} d={`M${x} 3 q-3 5 0 7 q3 -2 0 -7`} {...color('solucion', 0.9)} />
        ))}
      </g>
    </g>
  ),
  sx: () => (
    <g>
      {[-32, 32].map((x) => (
        <g key={x}>
          <rect x={x - 28} y="-18" width="16" height="36" {...P} />
          <g className="pieza-rota" style={{ transformOrigin: `${x - 20}px 6px` }}>
            <path d={`M${x - 26} 6 h12`} {...T} strokeWidth={2} />
          </g>
          <path d={`M${x - 20} -24 V6`} {...T} />
          <rect x={x - 12} y="-10" width="40" height="28" {...P} />
          <path d={`M${x - 11} -8 h38 v8 h-38 z`} fill="var(--alerta)" fillOpacity={0.4} />
          <path d={`M${x - 11} 0 h38 v17 h-38 z`} {...color('solucion', 0.4)} />
        </g>
      ))}
    </g>
  ),
  ew: () => (
    <g>
      <rect x="-70" y="-12" width="140" height="40" {...P} />
      <rect x="-69" y="-4" width="138" height="31" {...color('agua', 0.3)} />
      {Array.from({ length: 12 }, (_, i) => -60 + i * 10.9).map((x, i) => (
        <rect key={x} x={x - 2} y="-20" width="4" height="42" fill={i % 2 ? 'var(--flujo-concentrado)' : 'var(--tinta-suave)'} fillOpacity={0.85} stroke="none" />
      ))}
      <path d="M-70 -20 H70 M-70 -28 H70" {...T} />
    </g>
  ),
  catodos: () => (
    <g>
      {[0, 1, 2, 3, 4].map((k) => (
        <path key={k} d={`M-22 ${16 - k * 7} L-6 ${22 - k * 7} L22 ${14 - k * 7} L6 ${8 - k * 7} Z`} fill="var(--flujo-concentrado)" fillOpacity={0.6 + k * 0.08} {...T} strokeWidth={1} />
      ))}
    </g>
  ),
  rectificador: () => (
    <g>
      <rect x="-38" y="-20" width="76" height="40" rx="2" {...P} />
      <path d="M-28 0 q5 -12 10 0 t10 0 M8 -5 H30 M8 5 H30" fill="none" {...T} />
      <path d="M-3 -12 L-3 12" {...T} strokeDasharray="2 3" />
    </g>
  ),
  filtro: () => (
    <g>
      <path d="M-34 -28 H34 V-20 H-34 Z M-34 20 H34 V28 H-34 Z" {...H} />
      <path d="M-30 -20 V20 M30 -20 V20" {...T} strokeWidth={2.2} />
      <g className="pieza-prensa">
        {[-15, -9, -3, 3, 9, 15].map((y) => (
          <rect key={y} x="-24" y={y - 2} width="48" height="4" {...P} strokeWidth={1.1} />
        ))}
      </g>
      <path d="M-24 -12 H24 M-24 0 H24 M-24 12 H24" stroke="var(--flujo-concentrado)" strokeWidth={1.6} />
    </g>
  ),
  bodega: () => (
    <g>
      <path d="M-58 26 L0 -14 L58 26 Z" {...color('concentrado', 0.55)} />
      <path d="M-72 28 V-10 L0 -32 L72 -10 V28" fill="none" {...T} />
      <path d="M-72 28 H72" {...T} />
      <path d="M-60 -10 H60" {...T} strokeDasharray="4 3" />
      <rect x="-6" y="-16" width="12" height="7" fill="var(--equipo)" {...T} />
    </g>
  ),
  cargadorBarcos: () => (
    <g>
      <path d="M-34 38 L-22 -6 H0 L12 38 M-28 16 H6" fill="none" {...T} strokeWidth={2} />
      <path d="M-24 -6 L-10 -38 L2 -6" fill="none" {...T} />
      <path d="M-40 -8 L42 -22 M-40 -3 L42 -17" {...T} strokeWidth={1.8} />
      <path d="M-10 -38 L38 -21" {...T} />
      <path className="flujo-animado" d="M-36 -8 L40 -21" stroke="var(--flujo-concentrado)" strokeWidth={4} strokeLinecap="round" strokeDasharray="0.1 9" fill="none" />
      <path d="M36 -16 H46 V2 H36 Z" fill="var(--equipo)" {...T} />
      <circle cx="-30" cy="38" r="3.4" {...H} />
      <circle cx="8" cy="38" r="3.4" {...H} />
    </g>
  ),
  barco: () => (
    <g>
      <path d="M-82 -4 H78 L62 22 H-70 Z" {...P} />
      <path d="M-76 10 H70 L62 22 H-70 Z" fill="var(--falla)" fillOpacity={0.35} />
      {[-34, -4, 26].map((x) => (
        <path key={x} d={`M${x - 12} -4 V-9 H${x + 12} V-4`} {...H} />
      ))}
      <path d="M-46 -6 Q-34 -15 -22 -6 Z" {...color('concentrado', 0.8)} />
      <path d="M-78 -4 V-26 H-58 V-4 M-78 -18 H-58 M-72 -26 V-31 H-66 V-26" {...P} />
      <path d={olas(-84, 84, 28)} fill="none" stroke="var(--flujo-agua)" strokeWidth={1.5} />
    </g>
  ),
  osmosis: () => (
    <g>
      <path d="M-46 -28 V28 M-16 -28 V28 M16 -28 V28 M46 -28 V28" {...T} strokeWidth={2} />
      {[-21, -10, 1, 12, 23].map((y) => (
        <g key={y}>
          <rect x="-58" y={y - 4} width="116" height="8" rx="4" {...P} />
          <path d={`M-52 ${y} H52`} stroke="var(--flujo-agua)" strokeWidth={2} strokeOpacity={0.55} />
        </g>
      ))}
    </g>
  ),
  estanque: () => (
    <g>
      <path d="M-34 -20 V20 A34 7 0 0 0 34 20 V-20" {...P} />
      <path d="M-33 -4 V20 A33 6.4 0 0 0 33 20 V-4 A33 6 0 0 1 -33 -4 Z" {...color('agua', 0.45)} />
      <ellipse cy="-20" rx="34" ry="6.5" {...P} />
    </g>
  ),
  mar: () => (
    <g fill="none" stroke="var(--flujo-agua)" strokeWidth={2} strokeLinecap="round">
      <path d={olas(-52, 52, -10)} />
      <path d={olas(-52, 52, 0)} strokeOpacity={0.7} />
      <path d={olas(-52, 52, 10)} strokeOpacity={0.45} />
    </g>
  ),
  impulsion: () => (
    <g>
      <path d="M-58 12 H58" stroke="var(--flujo-agua)" strokeWidth={6} strokeOpacity={0.4} strokeLinecap="round" />
      {[-42, -14, 14, 42].map((x) => (
        <g key={x}>
          <circle cx={x} cy="-2" r="10" {...P} />
          <g className="pieza-rota" style={{ transformOrigin: `${x}px -2px` }}>
            <path d={`M${x} -9 L${x + 6} 3 H${x - 6} Z`} {...H} />
          </g>
          <path d={`M${x} 8 V12`} {...T} />
        </g>
      ))}
      <path d="M-58 8 H58 M-58 16 H58" {...T} />
    </g>
  ),
  puerta: () => null,
}

export function DibujoPieza({ pieza }: { pieza: Pieza }) {
  return <>{PIEZAS[pieza]()}</>
}
