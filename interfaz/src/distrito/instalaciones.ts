// Todo lo que va puesto sobre el relieve: las plantas (plantas.ts), las correas largas, la laguna, los caminos, los camiones
// en su vuelta y los equipos (montaje.ts), cada uno con el mismo código de demo.ts. De noche se encienden las luces.
import * as THREE from 'three'
import { construirCaminos } from './camino'
import { Camiones, type Tarima, type Vehiculos } from './camiones'
import type { Equipo } from './demo'
import { BAHIAS } from './equipos'
import { conLuces, enPuntos } from './luces'
import { Montaje } from './montaje'
import { correaAerea, fundir, MAT, nave } from './piezas'
import { ALREDEDORES, construirPlanta, PLANTAS } from './plantas'
import { aEscena, cota, type Relieve, yDe, yEn } from './relieve'
import { LUGARES, tramoDeCorrea, unidades } from './unidades'
import { antesDeCargar, antesDeVaciar, cargando, delante, llegada, pose } from './maniobras'
import type { Pose } from './trayecto'
import { programar, type Sitio } from './vueltas'

/** Lo que hay sobre el relieve de un lugar: la mina o el puerto. */
export interface Instalaciones {
  grupo: THREE.Group
  montaje: Montaje
  camiones?: Vehiculos
  /** Las calzadas: de muy lejos no se dibujan, manda la foto. */
  caminos?: THREE.Group
  /** Enciende o apaga las luces de la noche. */
  encender: (si: boolean) => void
  /** Lo demás que se mueve, a los `t` segundos. */
  vivir?: (t: number) => void
}

type LonLat = [number, number]

/** Una correa larga por el terreno, a unos metros del suelo, con sus torres de transferencia. Deja libre el tramo detallado. */
function correaLarga(r: Relieve, puntos: LonLat[], conTramo: boolean) {
  const g = new THREE.Group()
  const suelo = (x: number, z: number) => yEn(r, x, z)
  const pts = puntos.map(([lon, lat]) => aEscena(r, lon, lat))
  const hueco = conTramo ? tramoDeCorrea(r, puntos) : null
  const tender = (a: { x: number; z: number }, b: { x: number; z: number }) => {
    const largo = Math.hypot(b.x - a.x, b.z - a.z)
    if (largo < 1) return
    const pasos = Math.max(1, Math.round(largo / 110))
    const en = (t: number) => {
      const x = a.x + (b.x - a.x) * t
      const z = a.z + (b.z - a.z) * t
      return new THREE.Vector3(x, suelo(x, z) + 9, z)
    }
    for (let k = 0; k < pasos; k++) g.add(correaAerea(en(k / pasos), en((k + 1) / pasos), suelo))
  }
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]]
    if (hueco?.tramo === i) {
      tender(a, hueco.desde)
      tender(hueco.hasta, b)
    } else tender(a, b)
    if (i > 0) {
      const torre = nave({ w: 18, d: 16, h: 17, techo: 'techoGris', muro: 'muroOscuro' })
      torre.position.set(a.x, suelo(a.x, a.z), a.z)
      torre.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x)
      g.add(torre)
    }
  }
  return g
}

/** Una laguna: su borde, al nivel del agua (lo que el relieve tiene adentro, un poco más arriba para que no parpadee). */
function laguna(r: Relieve, puntos: LonLat[], material: THREE.Material) {
  const pts = puntos.map(([lon, lat]) => aEscena(r, lon, lat))
  const geo = new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, -p.z))), 6)
  geo.rotateX(-Math.PI / 2)
  const cotas = pts.map((p) => cota(r, p.x, p.z)).sort((a, b) => a - b)
  const m = new THREE.Mesh(geo, material)
  m.position.y = yDe(r, cotas[Math.floor(cotas.length / 2)]) + 1.5 * r.exageracion
  m.receiveShadow = true
  return m
}

/** Lo que hay sobre la mina sin contar los camiones: las plantas, las correas, la laguna, los caminos y los equipos (`sin`: los
 * que no van). También dice dónde carga y dónde vacía un camión, y los pisos que quedan más altos que el terreno. */
export function construirFijo(r: Relieve, equipos: Equipo[], sin: ReadonlySet<string> = new Set()) {
  const fijo = new THREE.Group()
  const grupo = new THREE.Group()
  grupo.name = 'instalaciones'
  const luces: number[] = []

  for (const p of [...Object.values(PLANTAS), ALREDEDORES]) {
    const lista = construirPlanta(r, p)
    fijo.add(lista.grupo)
    for (const v of lista.luces) luces.push(v)
  }
  let agua = 0
  for (const l of LUGARES) {
    if (l.tipo === 'correa' && l.puntos) fijo.add(correaLarga(r, l.puntos, !!l.codigo))
    else if (l.tipo === 'laguna' && l.puntos) {
      // el agua va aparte: es transparente y no se funde con lo demás
      const m = laguna(r, l.puntos, MAT.agua)
      agua = m.position.y
      grupo.add(m)
    }
  }
  const solido = fundir(fijo)
  for (const m of solido.children as THREE.Mesh[]) {
    m.castShadow = true
    m.receiveShadow = true
  }
  grupo.add(solido)

  const montaje = new Montaje(
    unidades(r).filter((u) => !u.equipos.every((e) => sin.has(e.codigo))),
    r,
    new Map(equipos.map((e) => [e.codigo, e])),
    new Set(equipos.filter((e) => e.nota && e.estado === 'operativo').map((e) => e.codigo)),
    new Set((r.caminos ?? []).map((c) => c.carga)),
    agua,
  )
  grupo.add(montaje.grupo)
  luces.push(...enPuntos(montaje))
  const caminos = construirCaminos(r)
  grupo.add(caminos)

  const p = new THREE.Vector3()
  const enLugar = (codigo: string, x: number, z: number, rumbo: number): Pose => {
    const e = montaje.equipos.get(codigo)
    if (!e) return { x: 0, z: 0, rumbo: 0 }
    p.set(x, 0, z).applyMatrix4(e.matriz)
    return { x: p.x, z: p.z, rumbo: e.giro + rumbo }
  }
  /** Las dos bahías de un chancador. */
  const bahias = (chancador: string): Pose[] => BAHIAS.map(([x, z]) => enLugar(chancador, x, z, Math.PI / 2))
  const tarimas: Tarima[] = [...montaje.equipos.values()]
    .filter((e) => e.tipo === 'CH')
    .flatMap((e) =>
      ([[-22, 20, 12, 0.42], [-41, 50, 31, 0.2]] as const).map(([z, mx, mz, alto]) => {
        p.set(0, alto, z).applyMatrix4(e.matriz)
        return { x: p.x, z: p.z, y: p.y, giro: e.giro, mx, mz }
      }),
    )
  return { grupo, montaje, caminos, luces, tarimas, enLugar, bahias }
}

/** Por dónde pasan los camiones entre el camino y su lugar, donde no basta con una curva. */
const PASOS: Record<string, Partial<Sitio>> = {
  'PA-01': { entra: [pose(1075, -6262, -82)] },
  'PA-07': { deja: 5 },
  // al medio del rajo norte hay una calle: los vacíos suben por el este y los cargados bajan por el oeste
  'PA-11': { entra: [pose(4238, -11070, 90), pose(4238, -11150, 90)], sale: [pose(4212, -11214, 182), pose(4174, -11176, -90), pose(4174, -11070, -90)] },
  // le da la vuelta al cargador y a su montón
  'CF-02': { entra: [pose(-236, -4320, 88), pose(-213, -4353, 0)], sale: [pose(-160, -4362, 4), pose(-135, -4334, -88), pose(-190, -4279, 208)] },
  'CH-02': { deja: 2 },
  'CH-03': { deja: 2 },
}

export function construirInstalaciones(r: Relieve, equipos: Equipo[]): Instalaciones {
  const { grupo, montaje, caminos, luces, tarimas, enLugar, bahias } = construirFijo(r, equipos)

  // ---- la vuelta de cada camión
  const cargar = (codigo: string): Sitio => {
    const paso = PASOS[codigo] ?? {}
    // el cargador frontal lo carga por el costado: entra y sale de frente
    if (codigo.startsWith('CF')) return { lugar: enLugar(codigo, 5, -13, 0), ...paso }
    const pala = enLugar(codigo, 0, 0, 0)
    return { lugar: cargando(pala), espera: antesDeCargar(pala), ...paso, entra: [...(paso.entra ?? []), llegada(pala)] }
  }
  const rutas = r.caminos ?? []
  const defs = LUGARES.filter((l) => l.tipo === 'camino') as ((typeof LUGARES)[number] & { vaciado?: { lat: number; lon: number; giro: number } })[]
  const turnos = programar(
    rutas.map((camino, i) => {
      const v = defs[i]?.vaciado
      if (v) {
        const lugar = { ...aEscena(r, v.lon, v.lat), rumbo: (v.giro * Math.PI) / 180 }
        return { camino, cargar: cargar(camino.carga), vaciar: [{ lugar, espera: delante(lugar, 28, 36, 90) }] }
      }
      // en un chancador se turnan las dos bahías
      const dos = bahias(camino.descarga)
      return { camino, cargar: cargar(camino.carga), vaciar: dos.map((lugar) => ({ lugar, espera: antesDeVaciar(dos), ...PASOS[camino.descarga] })) }
    }),
  )

  const { nodo, brillo, encender } = conLuces(luces)
  grupo.add(nodo)
  const camiones = new Camiones(
    r,
    turnos.map((t, i) => ({ turnos: t, sector: rutas[i].sector })),
    tarimas,
    brillo,
  )
  grupo.add(camiones.grupo)
  return {
    grupo,
    camiones,
    montaje,
    caminos,
    encender: (si) => {
      encender(si)
      camiones.encender(si)
    },
  }
}
