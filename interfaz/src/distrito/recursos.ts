// Lo que se baja una sola vez: el relieve y las fotos de cada lugar. Lo usan el gemelo y el turno del simulador, que comparten
// la mina: al pasar de uno al otro no se vuelve a bajar nada.
import * as THREE from 'three'
import type { NombreLugar } from './escena'
import lugares from './lugares.json'
import { type DefRajo, type RajoTallado, tallarRajos } from './rajos'
import { cargarRelieve, type Relieve } from './relieve'
import type { TexturasTerreno } from './terreno'

export const BASE: Record<NombreLugar, string> = { mina: './distrito/', puerto: './distrito/puerto/' }

/** Los rajos de la mina: su borde sale de lugares.json. */
export const DEF_RAJOS = lugares.areas.filter((a) => a.tipo === 'rajo') as unknown as DefRajo[]

export interface Recursos {
  relieve: Relieve
  texturas: TexturasTerreno
  rajos: RajoTallado[]
}
const listos = new Map<NombreLugar, Promise<Recursos>>()

export function cargar(lugar: NombreLugar): Promise<Recursos> {
  const ya = listos.get(lugar)
  if (ya) return ya
  const nuevos = (async () => {
    const cargador = new THREE.TextureLoader()
    const base = BASE[lugar]
    const [relieve, color, normales, entorno, entornoNormales] = await Promise.all([
      cargarRelieve(base),
      ...['color', 'normales', 'entorno', 'entorno-normales'].map((x) => cargador.loadAsync(`${base}${x}.webp`)),
    ])
    // los rajos se afinan una vez: la cota de la escena (etiquetas, equipos) ya sale de esa grilla
    return { relieve, texturas: { color, normales, entorno, entornoNormales }, rajos: tallarRajos(relieve, lugar === 'mina' ? DEF_RAJOS : []) }
  })()
  listos.set(lugar, nuevos)
  nuevos.catch(() => listos.delete(lugar))
  return nuevos
}
