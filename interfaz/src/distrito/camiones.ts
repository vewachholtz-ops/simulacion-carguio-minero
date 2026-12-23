// Los camiones de extracción en movimiento. De lejos son un modelo simple; de cerca, el detallado, con sus ruedas girando y la
// tolva que sube al vaciar. El mismo modelo se dibuja muchas veces (una instancia por camión), así moverlos cuesta casi nada.
import * as THREE from 'three'
import { CAMION, partesCamion } from './equipos/mina'
import { camion, fundir } from './piezas'
import { type Relieve, yEn } from './relieve'
import { ESCALA_MINA } from './unidades'
import { type EnVuelta, enVuelta, type Turno } from './vueltas'

/** Media distancia entre ejes: el camión se inclina según lo que pisa adelante y atrás. */
const MEDIO_EJE = 3.8
/** Más cerca que esto, en metros, se dibuja el detallado. */
const CERCA = 850

/** Un piso más alto que el terreno (la losa de un chancador): por ahí ruedan a esa altura. */
export interface Tarima {
  x: number
  z: number
  giro: number
  mx: number
  mz: number
  y: number
}

export interface EstadoCamion extends EnVuelta {
  y: number
  sector: string
}

/** Lo que se dibuja de cada camión: dónde está, cuánto rodó, cuánto subió la tolva y cuánta carga lleva. */
export type CamionDibujado = EnVuelta & { y: number }

/** Los camiones que se ven, sin importar quién los mueva: los de la ruta del gemelo o los de un turno simulado. */
export interface Vehiculos {
  readonly grupo: THREE.Group
  readonly estados: CamionDibujado[]
  encender: (si: boolean) => void
  /** Si hacen sombra: solo de cerca, cuando la sombra se rehace en cada cuadro. */
  sombrear: (si: boolean) => void
  /** Pone cada camión donde le toca a los `t` segundos; `ojo` es la cámara. */
  mover: (t: number, ojo: THREE.Vector3) => void
  /** El camión más cercano a un punto, para seguirlo; -1 si no hay. */
  masCerca: (sector: string, x: number, z: number) => number
}

/** Dibuja hasta `n` camiones sobre el terreno. */
export class FlotaCamiones {
  readonly grupo = new THREE.Group()
  private lejos: THREE.InstancedMesh[]
  private cerca: { chasis: THREE.InstancedMesh[]; tolva: THREE.InstancedMesh[]; carga: THREE.InstancedMesh[]; rueda: THREE.InstancedMesh[] }
  private luces: THREE.Points

  constructor(
    private r: Relieve,
    readonly n: number,
    private tarimas: Tarima[],
    materialLuz: THREE.PointsMaterial,
  ) {
    const instancias = (g: THREE.Object3D, cuantas: number) =>
      (g.children as THREE.Mesh[]).map((m) => {
        const i = new THREE.InstancedMesh(m.geometry, m.material, Math.max(1, cuantas))
        i.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
        i.frustumCulled = false
        i.receiveShadow = true
        this.grupo.add(i)
        return i
      })
    this.lejos = instancias(fundir(camion()), n)
    const p = partesCamion()
    this.cerca = { chasis: instancias(p.chasis, n), tolva: instancias(p.tolva, n), carga: instancias(p.carga, n), rueda: instancias(p.rueda, n * 6) }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(Math.max(1, n) * 3), 3))
    this.luces = new THREE.Points(geo, materialLuz)
    this.luces.frustumCulled = false
    this.luces.visible = false
    this.grupo.add(this.luces)
  }

  encender(si: boolean) {
    this.luces.visible = si
  }

  sombrear(si: boolean) {
    for (const mallas of Object.values(this.cerca)) for (const m of mallas) m.castShadow = si
  }

  private piso(x: number, z: number) {
    for (const t of this.tarimas) {
      const [dx, dz] = [x - t.x, z - t.z]
      const [c, s] = [Math.cos(t.giro), Math.sin(t.giro)]
      if (Math.abs(dx * c - dz * s) < t.mx && Math.abs(dx * s + dz * c) < t.mz) return t.y
    }
    return yEn(this.r, x, z) + 0.5
  }

  /** Los dibuja, cada uno inclinado como el suelo que pisa; deja en cada estado su altura. */
  dibujar(estados: CamionDibujado[], ojo: THREE.Vector3) {
    const m = new THREE.Matrix4()
    const parte = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const giro = new THREE.Euler(0, 0, 0, 'YZX')
    const pos = new THREE.Vector3()
    const escala = new THREE.Vector3(ESCALA_MINA, ESCALA_MINA, ESCALA_MINA)
    const uno = new THREE.Vector3(1, 1, 1)
    const focos = this.luces.geometry.getAttribute('position')
    let lejos = 0
    let cerca = 0
    let conCarga = 0
    let ruedas = 0
    estados.forEach((e, i) => {
      if (i >= this.n) return
      const [ux, uz] = [Math.cos(e.rumbo), -Math.sin(e.rumbo)]
      const eje = MEDIO_EJE * ESCALA_MINA
      const adelante = this.piso(e.x + ux * eje, e.z + uz * eje)
      const atras = this.piso(e.x - ux * eje, e.z - uz * eje)
      e.y = (adelante + atras) / 2
      pos.set(e.x, e.y, e.z)
      giro.set(0, e.rumbo, Math.atan2(adelante - atras, 2 * eje))
      m.compose(pos, q.setFromEuler(giro), escala)
      const lejania = pos.distanceTo(ojo)
      // de muy cerca el brillo de las luces taparía al camión: se guarda bajo tierra
      focos.setXYZ(i, e.x + ux * 11, lejania < 240 ? -5000 : e.y + 8, e.z + uz * 11)
      if (lejania > CERCA) {
        for (const malla of this.lejos) malla.setMatrixAt(lejos, m)
        lejos++
        return
      }
      for (const malla of this.cerca.chasis) malla.setMatrixAt(cerca, m)
      parte.compose(pos.set(...CAMION.pivote), q.setFromEuler(giro.set(0, 0, e.tolva * 0.84)), uno).premultiply(m)
      for (const malla of this.cerca.tolva) malla.setMatrixAt(cerca, parte)
      cerca++
      if (e.carga > 0.04) {
        parte.multiply(new THREE.Matrix4().makeTranslation(0, -1.9 * (1 - e.carga), 0))
        for (const malla of this.cerca.carga) malla.setMatrixAt(conCarga, parte)
        conCarga++
      }
      for (const [x, z] of CAMION.ruedas) {
        parte.compose(pos.set(x, CAMION.radio, z), q.setFromEuler(giro.set(0, 0, -e.rodado / (CAMION.radio * ESCALA_MINA))), uno).premultiply(m)
        for (const malla of this.cerca.rueda) malla.setMatrixAt(ruedas, parte)
        ruedas++
      }
    })
    const cerrar = (mallas: THREE.InstancedMesh[], n: number) => {
      for (const malla of mallas) {
        malla.count = n
        malla.visible = n > 0
        malla.instanceMatrix.needsUpdate = true
      }
    }
    cerrar(this.lejos, lejos)
    cerrar(this.cerca.chasis, cerca)
    cerrar(this.cerca.tolva, cerca)
    cerrar(this.cerca.carga, conCarga)
    cerrar(this.cerca.rueda, ruedas)
    focos.needsUpdate = true
  }
}

/** Los del gemelo: cada uno da siempre la misma vuelta. */
export class Camiones implements Vehiculos {
  readonly estados: EstadoCamion[] = []
  private lista: Turno[] = []
  private flota: FlotaCamiones

  constructor(r: Relieve, rutas: { turnos: Turno[]; sector: string }[], tarimas: Tarima[], materialLuz: THREE.PointsMaterial) {
    for (const { turnos, sector } of rutas)
      for (const turno of turnos) {
        this.lista.push(turno)
        this.estados.push({ x: 0, y: 0, z: 0, rumbo: 0, rodado: 0, tolva: 0, carga: 0, sector })
      }
    this.flota = new FlotaCamiones(r, this.lista.length, tarimas, materialLuz)
    this.mover(0, new THREE.Vector3(1e6, 1e6, 1e6))
  }

  get grupo() {
    return this.flota.grupo
  }

  encender(si: boolean) {
    this.flota.encender(si)
  }

  sombrear(si: boolean) {
    this.flota.sombrear(si)
  }

  mover(t: number, ojo: THREE.Vector3) {
    this.lista.forEach(({ vuelta, fase }, i) => enVuelta(vuelta, t + fase, this.estados[i]))
    this.flota.dibujar(this.estados, ojo)
  }

  /** El camión más cercano a un punto, de un sector: para seguirlo. */
  masCerca(sector: string, x: number, z: number) {
    let mejor = -1
    let d = Infinity
    this.estados.forEach((e, i) => {
      const q = Math.hypot(e.x - x, e.z - z)
      if (e.sector === sector && q < d) {
        d = q
        mejor = i
      }
    })
    return mejor
  }
}
