// Todo lo que va puesto sobre el relieve: las plantas (plantas.ts), los chancadores, las correas, las lagunas, los
// equipos en su frente de trabajo y los camiones en sus caminos. Cada equipo deja un ancla con el mismo código de demo.ts,
// para que las etiquetas lo muestren al acercarse; de noche se encienden las luces.
import * as THREE from 'three'
import { Camiones, ESCALA_EQUIPOS } from './camiones'
import lugares from './lugares.json'
import { caja, correaAerea, EQUIPOS_MOVILES, fundir, MAT, nave } from './piezas'
import { construirPlanta, PLANTAS } from './plantas'
import { aEscena, cota, type Relieve, yDe, yEn } from './relieve'

export interface AnclaEquipo {
  codigo: string
  sector: string
  x: number
  y: number
  z: number
}

export interface Instalaciones {
  grupo: THREE.Group
  anclas: AnclaEquipo[]
  camiones: Camiones
  /** Enciende o apaga las luces de la noche. */
  encender: (si: boolean) => void
}

type LonLat = [number, number]

/** Los lugares salen de la foto satelital. */
interface DefInstalacion {
  tipo: 'chancador' | 'correa' | 'laguna' | 'piscina' | 'camino' | 'puesto'
  sector: string
  lat?: number
  lon?: number
  /** Hacia dónde mira el eje largo, en grados desde el este hacia el norte. */
  rumbo?: number
  /** El trazado de una correa o un camino, o el borde de una laguna. */
  puntos?: LonLat[]
  codigo?: string
  /** Cuántos camiones recorren un camino. */
  camiones?: number
}

/** Un chancador primario: el muro donde retroceden los camiones, el edificio, la grúa y la salida de la correa. */
function chancador() {
  const g = new THREE.Group()
  g.add(caja(46, 26, 62, MAT.hormigon, -30, -12, 0), nave({ w: 34, d: 34, h: 34, techo: 'techoGris', muro: 'muroOscuro' }))
  g.add(caja(10, 9, 22, MAT.aceroOscuro, -14, 10, 0), caja(3, 30, 3, MAT.amarillo, -8, 12, 22), caja(34, 2, 2, MAT.amarillo, 4, 41, 22))
  g.add(caja(16, 8, 10, MAT.blanco, 6, 0, 30))
  return g
}

/** Una correa larga por el terreno, a unos metros del suelo, tramo por tramo, con sus torres de transferencia. */
function correaLarga(r: Relieve, puntos: LonLat[]) {
  const g = new THREE.Group()
  const suelo = (x: number, z: number) => yEn(r, x, z)
  const pts = puntos.map(([lon, lat]) => aEscena(r, lon, lat))
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    const pasos = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 110))
    for (let k = 0; k < pasos; k++) {
      const en = (t: number) => {
        const x = a.x + (b.x - a.x) * t
        const z = a.z + (b.z - a.z) * t
        return new THREE.Vector3(x, suelo(x, z) + 9, z)
      }
      g.add(correaAerea(en(k / pasos), en((k + 1) / pasos), suelo))
    }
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
  const forma = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, -p.z)))
  const geo = new THREE.ShapeGeometry(forma, 6)
  geo.rotateX(-Math.PI / 2)
  const cotas = pts.map((p) => cota(r, p.x, p.z)).sort((a, b) => a - b)
  const m = new THREE.Mesh(geo, material)
  m.position.y = yDe(r, cotas[Math.floor(cotas.length / 2)]) + 1.5 * r.exageracion
  m.receiveShadow = true
  return m
}

function texturaLuz() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255,240,205,1)')
  grad.addColorStop(0.2, 'rgba(255,205,125,0.7)')
  grad.addColorStop(1, 'rgba(255,170,80,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

export function construirInstalaciones(r: Relieve, equipos: { codigo: string; sector: string }[]): Instalaciones {
  const fijo = new THREE.Group()
  const grupo = new THREE.Group()
  grupo.name = 'instalaciones'
  const anclas: AnclaEquipo[] = []
  const luces: number[] = []
  const sectorDe = new Map(equipos.map((e) => [e.codigo, e.sector]))
  const poner = (codigo: string | undefined, x: number, y: number, z: number) => {
    const sector = codigo && sectorDe.get(codigo)
    if (codigo && sector) anclas.push({ codigo, sector, x, y, z })
  }

  for (const p of Object.values(PLANTAS)) {
    const lista = construirPlanta(r, p)
    fijo.add(lista.grupo)
    for (const v of lista.luces) luces.push(v)
    for (const e of lista.equipos) poner(e.codigo, e.x, e.y, e.z)
  }

  const defs = lugares.instalaciones as unknown as DefInstalacion[]
  const chancadores = equipos.filter((e) => e.codigo.startsWith('CH-')).map((e) => e.codigo)
  for (const d of defs) {
    if (d.tipo === 'camino') continue
    if (d.tipo === 'correa' && d.puntos) {
      fijo.add(correaLarga(r, d.puntos))
      const [lon, lat] = d.puntos[Math.floor((d.puntos.length - 1) / 2)]
      const { x, z } = aEscena(r, lon, lat)
      poner(d.codigo, x, yEn(r, x, z) + 34, z)
    } else if ((d.tipo === 'laguna' || d.tipo === 'piscina') && d.puntos) {
      // el agua va aparte: es transparente y no se funde con lo demás
      grupo.add(laguna(r, d.puntos, d.tipo === 'laguna' ? MAT.agua : MAT.solucion))
    } else if (d.lat !== undefined && d.lon !== undefined) {
      const { x, z } = aEscena(r, d.lon, d.lat)
      const y = yEn(r, x, z)
      if (d.tipo === 'chancador') {
        const m = chancador()
        m.position.set(x, y, z)
        m.rotation.y = ((d.rumbo ?? 0) * Math.PI) / 180
        fijo.add(m)
        luces.push(x, y + 42, z, x - 30, y + 20, z)
        poner(chancadores.shift(), x, y + 56, z)
        continue
      }
      const hacer = EQUIPOS_MOVILES[d.codigo?.split('-')[0] ?? '']
      if (hacer) {
        const m = hacer()
        m.position.set(x, y, z)
        m.rotation.y = Math.abs(x + z) % 6
        m.scale.setScalar(ESCALA_EQUIPOS)
        fijo.add(m)
        luces.push(x, y + 30, z)
      }
      poner(d.codigo, x, y + (hacer ? 44 : 12), z)
    }
  }
  grupo.add(fundir(fijo))

  const brillo = new THREE.PointsMaterial({
    map: texturaLuz(),
    size: 88,
    sizeAttenuation: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(luces, 3))
  const puntos = new THREE.Points(geo, brillo)
  puntos.visible = false
  // desde lejos, cada luz sigue siendo al menos un punto en la pantalla
  const lejos = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color: '#ffd9a0', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.8, depthWrite: false }),
  )
  lejos.visible = false
  grupo.add(puntos, lejos)

  const caminos = defs.flatMap((d) => (d.tipo === 'camino' && d.puntos ? [{ puntos: d.puntos, camiones: d.camiones ?? 0 }] : []))
  const camiones = new Camiones(r, caminos, brillo)
  return {
    grupo,
    anclas,
    camiones,
    encender: (si) => {
      puntos.visible = si
      lejos.visible = si
      camiones.encender(si)
    },
  }
}
