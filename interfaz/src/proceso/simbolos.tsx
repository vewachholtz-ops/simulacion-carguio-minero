// Los símbolos del diagrama de proceso, dibujados a mano en SVG con el trazo del resto de Tolva: líneas finas de tinta,
// rellenos de papel y color solo para lo que fluye (mineral, pulpa, concentrado, relave, agua y solución). Cada símbolo
// cabe en una caja de unos 120 x 76 centrada en el origen.
import type { ReactNode } from 'react'
import type { Corriente, Simbolo } from './datos'

export const COLOR_CORRIENTE: Record<Corriente, string> = {
  mineral: 'var(--flujo-mineral)',
  pulpa: 'var(--flujo-pulpa)',
  concentrado: 'var(--flujo-concentrado)',
  relave: 'var(--flujo-relave)',
  agua: 'var(--flujo-agua)',
  solucion: 'var(--flujo-solucion)',
}

const trazo = { stroke: 'currentColor', strokeWidth: 1.4, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }
const papel = { fill: 'var(--superficie)', ...trazo }
const hundido = { fill: 'var(--hundida)', ...trazo }

function Rajo() {
  // un rajo en corte: bancos escalonados y una pala con su camión
  return (
    <g>
      <path d="M-58 -24 L-44 -24 L-38 -14 L-26 -14 L-20 -4 L-8 -4 L-2 6 L10 6 L16 -4 L28 -4 L34 -14 L46 -14 L52 -24 L58 -24" fill="none" {...trazo} />
      <path d="M-58 -24 L-44 -24 L-38 -14 L-26 -14 L-20 -4 L-8 -4 L-2 6 L10 6 L16 -4 L28 -4 L34 -14 L46 -14 L52 -24 L58 -24 L58 30 L-58 30 Z" fill="var(--hundida)" stroke="none" opacity="0.7" />
      <path d="M-58 -24 L-44 -24 L-38 -14 L-26 -14 L-20 -4 L-8 -4 L-2 6 L10 6 L16 -4 L28 -4 L34 -14 L46 -14 L52 -24 L58 -24" fill="none" {...trazo} />
      {/* camión */}
      <path d="M-30 -22 l14 0 l3 -6 l-17 0 z" fill="var(--flujo-mineral)" {...trazo} />
      <rect x="-14" y="-28" width="7" height="6" {...papel} />
      <circle cx="-26" cy="-20" r="2.2" {...hundido} />
      <circle cx="-12" cy="-20" r="2.2" {...hundido} />
      {/* pala */}
      <rect x="0" y="-3" width="13" height="8" {...papel} />
      <path d="M6 -3 L22 -16 M22 -16 l5 4 l-4 5 l-6 -3 z" fill="none" {...trazo} />
    </g>
  )
}

function Chancador() {
  return (
    <g>
      <path d="M-34 -30 L34 -30 L16 14 L-16 14 Z" {...papel} />
      <path d="M0 -22 L12 8 L-12 8 Z" {...hundido} />
      <path d="M-10 14 L-10 22 M10 14 L10 22" {...trazo} />
      <path d="M-50 -38 L-30 -30" {...trazo} />
      <path d="M-30 -38 l-6 -8 l18 0 z" fill="var(--flujo-mineral)" {...trazo} opacity="0.9" />
      <path d="M-26 28 L40 28" {...trazo} strokeDasharray="0.1 5" strokeWidth={2.6} />
    </g>
  )
}

function Acopio() {
  return (
    <g>
      <path d="M-52 26 L0 -22 L52 26 Z" fill="var(--flujo-mineral)" fillOpacity={0.3} {...trazo} />
      <path d="M-58 -34 L-6 -26" {...trazo} strokeDasharray="0.1 5" strokeWidth={2.6} />
      <path d="M0 -24 L0 -32" {...trazo} />
      <path d="M-36 26 L-36 32 M0 26 L0 32 M36 26 L36 32" {...trazo} />
      <path d="M-46 36 L54 36" {...trazo} strokeDasharray="0.1 5" strokeWidth={2.6} />
    </g>
  )
}

function Molino({ r, largo }: { r: number; largo: number }) {
  return (
    <g>
      <rect x={-largo / 2} y={-r} width={largo} height={r * 2} rx={r * 0.35} {...papel} />
      <path d={`M${-largo / 2 + r * 0.4} ${-r} L${-largo / 2 + r * 0.4} ${r} M${largo / 2 - r * 0.4} ${-r} L${largo / 2 - r * 0.4} ${r}`} {...trazo} />
      <path d={`M${-largo / 2} 0 l-${r * 0.6} 0 M${largo / 2} 0 l${r * 0.6} 0`} {...trazo} />
      {/* la carga del molino */}
      <path d={`M${-largo / 2 + r * 0.5} ${r * 0.45} Q0 ${r * 0.05} ${largo / 2 - r * 0.5} ${r * 0.45} L${largo / 2 - r * 0.5} ${r * 0.85} L${-largo / 2 + r * 0.5} ${r * 0.85} Z`} fill="var(--flujo-pulpa)" fillOpacity={0.35} stroke="none" />
    </g>
  )
}

function Sag() {
  return (
    <g>
      <Molino r={26} largo={74} />
      <rect x="44" y="-10" width="14" height="20" {...hundido} />
      <path d="M-44 30 L44 30" {...trazo} />
    </g>
  )
}

function Ciclones() {
  return (
    <g transform="translate(-14 4)">
      <g transform="translate(-22 4) scale(0.6)">
        <Molino r={24} largo={62} />
      </g>
      {[16, 30, 44].map((x) => (
        <g key={x}>
          <path d={`M${x - 5} -26 L${x + 5} -26 L${x + 5} -18 L${x + 1.5} 0 L${x - 1.5} 0 L${x - 5} -18 Z`} {...papel} />
        </g>
      ))}
      <path d="M8 -30 L52 -30" {...trazo} />
      <path d="M10 6 L50 6" {...trazo} strokeDasharray="2 3" />
    </g>
  )
}

function Celdas() {
  return (
    <g>
      {[-45, -15, 15, 45].map((x) => (
        <g key={x}>
          <rect x={x - 14} y={-14} width={28} height={34} {...papel} />
          <path d={`M${x} -24 L${x} 10 M${x - 7} 10 L${x + 7} 10`} {...trazo} />
          <path d={`M${x - 13} -14 q4 -5 8 0 q4 -5 8 0 q4 -5 9 0`} fill="var(--flujo-concentrado)" fillOpacity={0.45} stroke="none" />
        </g>
      ))}
      <path d="M-60 -20 L60 -20" {...trazo} strokeDasharray="1 3" />
    </g>
  )
}

function Columnas() {
  return (
    <g>
      <g transform="translate(-34 6) scale(0.5)">
        <Molino r={22} largo={60} />
      </g>
      {[0, 20, 40].map((x) => (
        <g key={x}>
          <rect x={x - 6} y={-34} width={12} height={60} rx={2} {...papel} />
          <path d={`M${x - 6} -26 L${x + 6} -26`} {...trazo} />
          <rect x={x - 5} y={-33} width={10} height={6} fill="var(--flujo-concentrado)" fillOpacity={0.45} stroke="none" />
        </g>
      ))}
    </g>
  )
}

function Espesador() {
  return (
    <g>
      <path d="M-52 -14 L52 -14 L52 4 L0 24 L-52 4 Z" {...papel} />
      <path d="M-50 -8 L50 -8" stroke="var(--flujo-agua)" strokeWidth={1.4} strokeDasharray="4 3" />
      <path d="M0 -26 L0 18 M-40 6 L40 6" {...trazo} />
      <rect x="-6" y="-32" width="12" height="7" {...hundido} />
      <path d="M0 24 L0 32" {...trazo} />
    </g>
  )
}

function Ducto() {
  return (
    <g>
      <path d="M-50 -20 C-20 -20 -20 20 10 20 L50 20" fill="none" stroke="var(--flujo-concentrado)" strokeWidth={6} strokeLinecap="round" opacity={0.35} />
      <path d="M-50 -20 C-20 -20 -20 20 10 20 L50 20" fill="none" {...trazo} />
      <circle cx="-50" cy="-20" r="5" {...papel} />
      <circle cx="50" cy="20" r="5" {...papel} />
      {/* hacia dónde baja: de la mina a la costa */}
      <path d="M8 -26 L26 -4 M26 -4 l-1.5 -7.5 M26 -4 l-7.3 -2" fill="none" {...trazo} />
    </g>
  )
}

function Puerto() {
  return (
    <g>
      {/* filtro de placas */}
      <rect x="-56" y="-30" width="44" height="26" {...papel} />
      {[-50, -44, -38, -32, -26, -20].map((x) => (
        <path key={x} d={`M${x} -27 L${x} -7`} {...trazo} />
      ))}
      {/* buque */}
      <path d="M-14 14 L58 14 L50 28 L-6 28 Z" {...papel} />
      <rect x="34" y="2" width="12" height="12" {...hundido} />
      <path d="M-8 14 L-8 6 L24 6 L24 14" fill="var(--flujo-concentrado)" fillOpacity={0.45} {...trazo} />
      <path d="M-60 32 q8 -4 16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0" fill="none" stroke="var(--flujo-agua)" strokeWidth={1.3} />
    </g>
  )
}

function Tranque() {
  return (
    <g>
      <path d="M-58 22 L-40 -10 L40 -10 L58 22 Z" fill="var(--flujo-relave)" fillOpacity={0.35} {...trazo} />
      <path d="M-30 -2 Q0 6 30 -2 L24 10 L-24 10 Z" fill="var(--flujo-agua)" fillOpacity={0.55} stroke="none" />
      <path d="M-58 22 L58 22" {...trazo} />
      <rect x="20" y="-22" width="12" height="8" {...hundido} />
      <path d="M26 -14 L26 -4" {...trazo} />
    </g>
  )
}

function Agua() {
  return (
    <g>
      {[-30, -8, 14].map((x) => (
        <rect key={x} x={x - 9} y={-26} width={18} height={40} rx={3} {...papel} />
      ))}
      <path d="M-56 24 q8 -4 16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0" fill="none" stroke="var(--flujo-agua)" strokeWidth={1.4} />
      <path d="M30 -10 L56 -10 M30 4 L56 4" stroke="var(--flujo-agua)" strokeWidth={2.4} />
    </g>
  )
}

function Pila() {
  return (
    <g>
      <path d="M-60 24 L-46 -2 L-30 -2 L-20 -18 L20 -18 L30 -2 L46 -2 L60 24 Z" fill="var(--flujo-mineral)" fillOpacity={0.28} {...trazo} />
      <path d="M-26 -26 L26 -26" stroke="var(--flujo-solucion)" strokeWidth={1.6} />
      {[-18, -6, 6, 18].map((x) => (
        <path key={x} d={`M${x} -24 l0 4`} stroke="var(--flujo-solucion)" strokeWidth={1.4} />
      ))}
      <path d="M-60 30 L60 30" stroke="var(--flujo-solucion)" strokeWidth={1.6} strokeDasharray="3 3" />
    </g>
  )
}

function Sx() {
  return (
    <g>
      {[-30, 14].map((x) => (
        <g key={x}>
          <rect x={x - 6} y={-24} width={12} height={16} {...papel} />
          <path d={`M${x} -32 L${x} -14`} {...trazo} />
          <rect x={x + 6} y={-16} width={30} height={20} {...papel} />
          <path d={`M${x + 7} -8 L${x + 35} -8`} stroke="var(--flujo-solucion)" strokeWidth={1.2} />
        </g>
      ))}
      <path d="M-50 16 L56 16" {...trazo} />
    </g>
  )
}

function Ew() {
  return (
    <g>
      <rect x="-52" y="-16" width="104" height="34" {...papel} />
      {[-40, -28, -16, -4, 8, 20, 32, 44].map((x, i) => (
        <rect key={x} x={x - 2} y={-26} width={4} height={36} fill={i % 2 ? 'var(--flujo-concentrado)' : 'var(--hundida)'} {...trazo} strokeWidth={1} />
      ))}
      <path d="M-52 -2 L52 -2" stroke="var(--flujo-solucion)" strokeWidth={1.2} />
      <path d="M-14 -34 L-14 -26 M14 -34 L14 -26" {...trazo} />
    </g>
  )
}

const SIMBOLOS: Record<Simbolo, () => ReactNode> = {
  rajo: Rajo,
  chancador: Chancador,
  acopio: Acopio,
  sag: Sag,
  ciclones: Ciclones,
  celdas: Celdas,
  columnas: Columnas,
  espesador: Espesador,
  ducto: Ducto,
  puerto: Puerto,
  tranque: Tranque,
  agua: Agua,
  pila: Pila,
  sx: Sx,
  ew: Ew,
}

export function SimboloEtapa({ simbolo }: { simbolo: Simbolo }) {
  const S = SIMBOLOS[simbolo]
  return <S />
}
