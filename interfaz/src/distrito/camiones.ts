// Los camiones de extracción: van y vuelven por los caminos trazados sobre la foto y tallados en el
// terreno, cada uno por su lado y con las ruedas en el suelo. El mismo modelo
// se dibuja muchas veces (una instancia por camión), así moverlos cuesta casi nada.
import * as THREE from 'three'
import { camion, fundir } from './piezas'
import { type Camino, type Relieve, yEn } from './relieve'

/** Cuánto avanzan, en metros de terreno por segundo: unas cuatro veces lo real, para que se note desde lejos. */
const VELOCIDAD = 34
/** Los equipos van algo más grandes que en la realidad, para que se distingan sin salirse de su camino. */
export const ESCALA_EQUIPOS = 1.4
/** Cuánto se aparta cada sentido del eje del camino, en metros. La calzada mide 34. */
const PISTA = 8.5
/** Media distancia entre ejes: el camión se inclina según lo que pisa adelante y atrás. */
const MEDIO_EJE = 6

interface Ruta {
  x: Float32Array
  z: Float32Array
  /** Cuánto se lleva andado en cada punto. */
  andado: Float32Array
  largo: number
}

function trazar(c: Camino): Ruta {
  const n = c.puntos.length
  const x = Float32Array.from(c.puntos, (p) => p[0])
  const z = Float32Array.from(c.puntos, (p) => p[1])
  const andado = new Float32Array(n)
  for (let i = 1; i < n; i++) andado[i] = andado[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1])
  return { x, z, andado, largo: andado[n - 1] }
}

/** El punto del eje a `s` metros del comienzo. */
function enRuta(r: Ruta, s: number): [x: number, z: number] {
  const d = THREE.MathUtils.clamp(s, 0, r.largo)
  let lo = 0
  let hi = r.andado.length - 1
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1
    if (r.andado[m] <= d) lo = m
    else hi = m
  }
  const t = (d - r.andado[lo]) / (r.andado[hi] - r.andado[lo] || 1)
  return [r.x[lo] + (r.x[hi] - r.x[lo]) * t, r.z[lo] + (r.z[hi] - r.z[lo]) * t]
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
      const ruta = trazar(c)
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
      // ida por un lado y vuelta por el otro
      const s = (fase + t * VELOCIDAD * ritmo) % (2 * ruta.largo)
      const ida = s < ruta.largo
      const sentido = ida ? 1 : -1
      const d = ida ? s : 2 * ruta.largo - s
      // el rumbo se mide sobre un tramo largo: en las curvas cerradas gira de a poco
      const [ax, az] = enRuta(ruta, d - 14 * sentido)
      const [bx, bz] = enRuta(ruta, d + 14 * sentido)
      const [cx, cz] = enRuta(ruta, d)
      const largo = Math.hypot(bx - ax, bz - az) || 1
      const ux = (bx - ax) / largo
      const uz = (bz - az) / largo
      const x = cx - uz * PISTA
      const z = cz + ux * PISTA
      const eje = MEDIO_EJE * ESCALA_EQUIPOS
      const adelante = yEn(this.r, x + ux * eje, z + uz * eje)
      const atras = yEn(this.r, x - ux * eje, z - uz * eje)
      pos.set(x, (adelante + atras) / 2, z)
      giro.set(0, Math.atan2(-uz, ux), Math.atan2(adelante - atras, 2 * eje))
      m.compose(pos, q.setFromEuler(giro), escala)
      for (const malla of this.mallas) malla.setMatrixAt(i, m)
      focos.setXYZ(i, x + ux * 11, pos.y + 8, z + uz * 11)
    })
    for (const malla of this.mallas) malla.instanceMatrix.needsUpdate = true
    focos.needsUpdate = true
  }
}
