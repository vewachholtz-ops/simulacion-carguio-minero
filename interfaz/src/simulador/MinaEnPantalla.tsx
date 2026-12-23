// Qué mina se está simulando: la de ejemplo o una propia (escrita, abierta o recibida en un enlace).
import { aperturaInicial } from '../lib/archivo'
import { EJEMPLO, esPorDefecto, useEscenario } from '../lib/escenario'
import { NB, numero } from '../lib/formato'

export function MinaEnPantalla() {
  const e = useEscenario()
  const ejemplo = esPorDefecto(e) && e.nombre === EJEMPLO.nombre
  const apertura = aperturaInicial()
  const p = e.parametros
  return (
    <div className="text-[13px] leading-snug" role="status">
      <p>
        <span className="font-semibold">{e.nombre}</span>
        <span className="text-tinta-tenue">
          : {p.camiones} camiones de {numero(p.capacidadT)}
          {NB}t, {p.palas} {p.palas === 1 ? 'pala' : 'palas'}
          {apertura && 'nombre' in apertura && apertura.nombre === e.nombre ? ', abierta desde un enlace' : ''}
        </span>
      </p>
      <p className="mt-1">
        <a href="#mina" className="font-medium text-acento hover:underline">
          {ejemplo ? 'Usar los números de tu mina' : 'Ver o cambiar sus datos'}
        </a>
      </p>
      {apertura && 'error' in apertura && <p className="mt-1.5 text-falla">El enlace traía una mina que no se pudo abrir: {apertura.error}</p>}
    </div>
  )
}
