// Piezas chicas del distrito: el color de cada estado, la pastilla de estado y cómo se escribe un indicador.
import { NB, numero } from '../lib/formato'
import { cn } from '../lib/utiles'
import { type Estado, ESTADOS, type EstadoEquipo, type Kpi } from './demo'

export const COLOR_ESTADO: Record<Estado, string> = {
  'en-plan': 'var(--acento)',
  atencion: 'var(--alerta)',
  'bajo-plan': 'var(--falla)',
}

export const COLOR_EQUIPO: Record<EstadoEquipo, string> = {
  operativo: 'var(--acento)',
  mantencion: 'var(--alerta)',
  detenido: 'var(--tinta-tenue)',
  falla: 'var(--falla)',
}

export function Punto({ color, className }: { color: string; className?: string }) {
  return <span aria-hidden className={cn('inline-block size-2 shrink-0 rounded-full', className)} style={{ background: color }} />
}

export function PastillaEstado({ estado, className }: { estado: Estado; className?: string }) {
  const fondo = { 'en-plan': 'bg-acento-tinte', atencion: 'bg-alerta-tinte', 'bajo-plan': 'bg-falla-tinte' }[estado]
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-semibold whitespace-nowrap', fondo, className)} style={{ color: COLOR_ESTADO[estado] }}>
      <Punto color={COLOR_ESTADO[estado]} className="size-1.5" />
      {ESTADOS[estado].texto}
    </span>
  )
}

/** «13,6 Mt», «412 kt/d»: la cifra con los decimales y la unidad del indicador. */
export function valor(k: Pick<Kpi, 'decimales' | 'unidad'>, n: number) {
  return `${numero(n, k.decimales)}${NB}${k.unidad}`
}

export function porcentaje(f: number) {
  return `${numero(f * 100, 1)}${NB}%`
}
