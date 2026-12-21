// Los camiones de extracción: van y vuelven por los caminos trazados sobre la foto, cada uno por su lado. El mismo modelo
// se dibuja muchas veces (una instancia por camión), así moverlos cuesta casi nada.
import * as THREE from 'three'
import { camion, fundir } from './piezas'
import { aEscena, type Relieve, yEn } from './relieve'

export interface Camino {
  puntos: [lon: number, lat: number][]
  camiones: number
}

/** Cuánto avanzan, en metros de terreno por segundo: unas cuatro veces lo real, para que se note desde lejos. */
const VELOCIDAD = 34
/** Van más grandes que en la realidad, para que se distingan. */
export const ESCALA_EQUIPOS = 2
/** Cuánto se aparta cada sentido del eje del camino, en metros. */
const PISTA = 11

interface Ruta {
  /** Puntos cada pocos metros: x, y (el suelo), z. */
  p: THREE.Vector3[]
  largo: number
}

function trazar(r: Relieve, c: Camino): Ruta {
  const eje = new THREE.CatmullRomCurve3(
    c.puntos.map(([lon, lat]) => {
      const { x, z } = aEscena(r, lon, lat)
      return new THREE.Vector3(x, 0, z)
    }),
    false,
    'centripetal',
  )
  const largo = eje.getLength()
  const n = Math.max(8, Math.round(largo / 14))
  const p = eje.getSpacedPoints(n)
  // la calzada: el suelo, suavizado a lo largo para que el camión no salte de banco en banco
  const suelo = p.map((q) => yEn(r, q.x, q.z))
  p.forEach((q, i) => {
    let suma = 0
    let peso = 0
    for (let k = -3; k <= 3; k++) {
      const v = suelo[i + k]
      if (v === undefined) continue
      suma += v * (4 - Math.abs(k))
      peso += 4 - Math.abs(k)
    }
    q.y = Math.max(suma / peso, suelo[i] - 1)
  })
  return { p, largo }
}

export class Camiones {
  readonly grupo = new THREE.Group()
  private mallas: THREE.InstancedMesh[] = []
  private lista: { ruta: Ruta; fase: number; ritmo: number }[] = []
  private luces: THREE.Points

  constructor(
    private r: Relieve,
    caminos: Camino[],
    materialLuz: THREE.PointsMaterial,
  ) {
    for (const c of caminos) {
      const ruta = trazar(r, c)
      for (let k = 0; k < c.camiones; k++)
        this.lista.push({ ruta, fase: ((k + 0.35 * ((k * 7) % 3)) / c.camiones) * 2 * ruta.largo, ritmo: 0.9 + ((k * 5) % 4) * 0.06 })
    }
    for (const m of fundir(camion()).children as THREE.Mesh[]) {
      const inst = new THREE.InstancedMesh(m.geometry, m.material, this.lista.length)
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      inst.frustumCulled = false
      inst.receiveShadow = true
      this.mallas.push(inst)
      this.grupo.add(inst)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(this.lista.length * 3), 3))
    this.luces = new THREE.Points(geo, materialLuz)
    this.luces.frustumCulled = false
    this.luces.visible = false
    this.grupo.add(this.luces)
    this.mover(0)
  }

  encender(si: boolean) {
    this.luces.visible = si
  }

  /** Pone cada camión donde le toca a los `t` segundos. */
  mover(t: number) {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const giro = new THREE.Euler(0, 0, 0, 'YZX')
    const pos = new THREE.Vector3()
    const escala = new THREE.Vector3(ESCALA_EQUIPOS, ESCALA_EQUIPOS, ESCALA_EQUIPOS)
    const focos = this.luces.geometry.getAttribute('position')
    this.lista.forEach(({ ruta, fase, ritmo }, i) => {
      const { p, largo } = ruta
      // ida por un lado y vuelta por el otro
      const s = (fase + t * VELOCIDAD * ritmo) % (2 * largo)
      const ida = s < largo
      const u = ((ida ? s : 2 * largo - s) / largo) * (p.length - 1)
      const k = Math.min(p.length - 2, Math.floor(u))
      const f = u - k
      const a = p[k]
      const b = p[k + 1]
      const sentido = ida ? 1 : -1
      const dx = (b.x - a.x) * sentido
      const dz = (b.z - a.z) * sentido
      const d = Math.hypot(dx, dz) || 1
      pos.set(a.x + (b.x - a.x) * f - (dz / d) * PISTA, 0, a.z + (b.z - a.z) * f + (dx / d) * PISTA)
      const y = a.y + (b.y - a.y) * f
      // el suelo bajo su propia pista, sin separarse mucho de la calzada
      pos.y = THREE.MathUtils.clamp(yEn(this.r, pos.x, pos.z), y - 4, y + 8)
      giro.set(0, Math.atan2(-dz, dx), Math.atan2((b.y - a.y) * sentido, d) * 0.8)
      m.compose(pos, q.setFromEuler(giro), escala)
      for (const malla of this.mallas) malla.setMatrixAt(i, m)
      focos.setXYZ(i, pos.x + (dx / d) * 16, pos.y + 12, pos.z + (dz / d) * 16)
    })
    for (const malla of this.mallas) malla.instanceMatrix.needsUpdate = true
    focos.needsUpdate = true
  }
}
