// Todo lo que va puesto sobre el relieve: las plantas (plantas.ts), las correas largas, la laguna, los caminos, los camiones
// en su vuelta y los equipos (montaje.ts), cada uno con el mismo código de demo.ts. De noche se encienden las luces.
import * as THREE from 'three'
import { construirCaminos } from './camino'
import { Camiones, type Tarima } from './camiones'
import type { Equipo } from './demo'
import { BAHIAS } from './equipos'
import { CARGUIO } from './equipos/mina'
import { conLuces, enPuntos } from './luces'
import { Montaje } from './montaje'
import { correaAerea, fundir, MAT, nave } from './piezas'
import { ALREDEDORES, construirPlanta, PLANTAS } from './plantas'
import { aEscena, cota, type Relieve, yDe, yEn } from './relieve'
import { LUGARES, tramoDeCorrea, unidades } from './unidades'
import { type Pose, programar } from './vueltas'

/** Lo que hay sobre el relieve de un lugar: la mina o el puerto. */
export interface Instalaciones {
  grupo: THREE.Group
  montaje: Montaje
  camiones?: Camiones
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

export function construirInstalaciones(r: Relieve, equipos: Equipo[]): Instalaciones {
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

  const rutas = r.caminos ?? []
  const montaje = new Montaje(
    unidades(r),
    r,
    new Map(equipos.map((e) => [e.codigo, e])),
    new Set(equipos.filter((e) => e.nota && e.estado === 'operativo').map((e) => e.codigo)),
    new Set(rutas.map((c) => c.carga)),
    agua,
  )
  grupo.add(montaje.grupo)
  const p = new THREE.Vector3()
  luces.push(...enPuntos(montaje))

  // ---- los caminos y la vuelta de cada camión
  const caminos = construirCaminos(r)
  grupo.add(caminos)
  const enLugar = (codigo: string, x: number, z: number, rumbo: number): Pose => {
    const e = montaje.equipos.get(codigo)
    if (!e) return { x: 0, z: 0, rumbo: 0 }
    p.set(x, 0, z).applyMatrix4(e.matriz)
    return { x: p.x, z: p.z, rumbo: e.giro + rumbo }
  }
  const cargar = (codigo: string): Pose => {
    if (codigo.startsWith('CF')) return enLugar(codigo, 5, -13, 0)
    const a = (CARGUIO.angulo * Math.PI) / 180
    return enLugar(codigo, Math.cos(a) * CARGUIO.radio, -Math.sin(a) * CARGUIO.radio, a + Math.PI / 2)
  }
  const defs = LUGARES.filter((l) => l.tipo === 'camino') as ((typeof LUGARES)[number] & { vaciado?: { lat: number; lon: number; giro: number } })[]
  const turnos = programar(
    rutas.map((camino, i) => {
      const v = defs[i]?.vaciado
      // en un chancador se turnan las dos bahías
      const vaciar: Pose[] = v ? [{ ...aEscena(r, v.lon, v.lat), rumbo: (v.giro * Math.PI) / 180 }] : BAHIAS.map(([x, z]) => enLugar(camino.descarga, x, z, Math.PI / 2))
      return { camino, cargar: cargar(camino.carga), vaciar }
    }),
  )
  const tarimas: Tarima[] = [...montaje.equipos.values()]
    .filter((e) => e.tipo === 'CH')
    .flatMap((e) =>
      ([[-22, 20, 12, 0.42], [-41, 50, 31, 0.2]] as const).map(([z, mx, mz, alto]) => {
        p.set(0, alto, z).applyMatrix4(e.matriz)
        return { x: p.x, z: p.z, y: p.y, giro: e.giro, mx, mz }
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
