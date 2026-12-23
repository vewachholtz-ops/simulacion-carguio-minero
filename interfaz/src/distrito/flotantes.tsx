// Lo que flota sobre el 3D, igual en el gemelo y en el turno del simulador: los botones, las opciones, el acercamiento y la luz.
import { Minus, Moon, Plus, Sun, Sunset } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../lib/utiles'
import type { Luz } from './escena'

export const LUCES: { id: Luz; texto: string; icono: typeof Sun }[] = [
  { id: 'dia', texto: 'Día', icono: Sun },
  { id: 'atardecer', texto: 'Tarde', icono: Sunset },
  { id: 'noche', texto: 'Noche', icono: Moon },
]

/** El color de fondo mientras carga la escena. */
export const FONDOS: Record<Luz, string> = {
  dia: 'linear-gradient(180deg, #d9e5ee 0%, #eef0ef 55%, #f3efe8 100%)',
  atardecer: 'linear-gradient(180deg, #5b6386 0%, #c98b7a 55%, #f0c59a 100%)',
  noche: 'linear-gradient(180deg, #070b14 0%, #121a29 60%, #1b2232 100%)',
}

/** Un botón que va encima del 3D. */
export function BotonFlotante({ activo, destacado, onClick, titulo, children }: { activo?: boolean; destacado?: boolean; onClick: () => void; titulo?: string; children: ReactNode }) {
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

/** Opciones que van encima del 3D, de a una. */
export function Opciones<T extends string>({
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

/** Acercar y alejar la cámara un paso. */
export function Acercar({ alAcercar }: { alAcercar: (factor: number) => void }) {
  return (
    <div data-tapa className="pointer-events-auto hidden h-8 items-center rounded-md border bg-superficie/92 backdrop-blur sm:inline-flex">
      <button type="button" aria-label="Acercar" title="Acercar" onClick={() => alAcercar(0.6)} className="inline-flex h-full w-8 items-center justify-center text-tinta-suave hover:text-tinta">
        <Plus className="size-4" aria-hidden />
      </button>
      <span className="h-4 w-px bg-linea" />
      <button type="button" aria-label="Alejar" title="Alejar" onClick={() => alAcercar(1.65)} className="inline-flex h-full w-8 items-center justify-center text-tinta-suave hover:text-tinta">
        <Minus className="size-4" aria-hidden />
      </button>
    </div>
  )
}
