// El rajo Escondida Norte con lo que dice la simulación: las palas en su puesto, cavando y cargando; los camiones en su viaje o
// en su fila, y el chancador. Es el mismo terreno, y los mismos equipos, del gemelo.
import * as THREE from 'three'
import { FlotaCamiones, type Tarima, type Vehiculos } from '../distrito/camiones'
import { DISTRITO } from '../distrito/demo'
import { construirEquipo, type Modelo } from '../distrito/equipos'
import { construirFijo, type Instalaciones } from '../distrito/instalaciones'
import { conLuces } from '../distrito/luces'
import { EQUIPOS_MOVILES, fundir } from '../distrito/piezas'
import { cargar, type Recursos } from '../distrito/recursos'
import { type Relieve, yDe } from '../distrito/relieve'
import { ESCALA_MINA } from '../distrito/unidades'
import type { LugarEscena } from '../distrito/escena'
import type { Pose } from '../distrito/trayecto'
import type { Haciendo, Plan } from './plan'
import { CHANCADOR, pisoDePuesto, PUESTOS, SIN } from './puestos'

/** Todo el rajo con su chancador, mirado desde el sur. */
export const LUGAR_TURNO: LugarEscena = {
  centro: { x: 4640, z: -11330 },
  centroAngosto: { x: 4640, z: -11330 },
  azimut: 6,
  altura: 43,
  distancia: 2520,
  // en el teléfono se mira desde el este: el chancador queda abajo y el rajo atrás, a lo alto de la pantalla
  angosto: { azimut: 98, altura: 44, distancia: 3300 },
  limites: { radio: 1500, lejos: 6500 },
  vivo: true,
}

/** Lo mismo que baja el gemelo. Los bancos se cortan de a un rajo: primero el que se va a mirar. */
export async function cargarTurno(): Promise<Recursos> {
  const mina = await cargar('mina')
  const norte = (x: { nombre: string }) => Number(x.nombre.includes('Norte'))
  return { ...mina, rajos: [...mina.rajos].sort((a, b) => norte(b) - norte(a)) }
}

// ---------------------------------------------------------------- las palas

/** Más cerca que esto, en metros, la pala se arma con todo su detalle. */
const CERCA = 1500

interface PalaPuesta {
  grupo: THREE.Group
  tosca: THREE.Object3D
  /** Su luz de noche, de lejos; de cerca la alumbran los focos de la escena. */
  luz: THREE.Points
  /** La que trabaja y la detenida, con la cuadrilla al lado: se arman cuando hacen falta. */
  trabaja?: Modelo
  detenida?: Modelo
  /** Su centro, a la altura de la pluma. */
  centro: THREE.Vector3
}

class Palas {
  readonly grupo = new THREE.Group()
  private puestas: PalaPuesta[] = []
  private deNoche = false

  constructor(
    private r: Relieve,
    private brillo: THREE.PointsMaterial,
  ) {}

  encender(si: boolean) {
    this.deNoche = si
  }

  private construir(k: number): PalaPuesta {
    const p = PUESTOS[k]
    const grupo = new THREE.Group()
    grupo.position.set(p.x, yDe(this.r, pisoDePuesto(this.r, p)), p.z)
    grupo.rotation.y = p.rumbo
    grupo.scale.setScalar(ESCALA_MINA)
    const tosca = fundir(EQUIPOS_MOVILES.PA!())
    for (const m of tosca.children as THREE.Mesh[]) m.castShadow = m.receiveShadow = true
    grupo.add(tosca)
    const luz = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([4, 13, 0], 3)), this.brillo)
    luz.visible = false
    grupo.add(luz)
    return { grupo, tosca, luz, centro: grupo.position.clone().add(new THREE.Vector3(0, 14, 0)) }
  }

  poner(cuantas: number) {
    while (this.puestas.length < cuantas) this.puestas.push(this.construir(this.puestas.length))
    this.grupo.clear()
    this.grupo.add(...this.puestas.slice(0, cuantas).map((p) => p.grupo))
  }

  /** Mueve cada pala según el plan; de cerca, la detallada. Dice si alguna cambió de aspecto. */
  mover(plan: Plan, ojo: THREE.Vector3) {
    let cambio = false
    plan.palas.forEach(({ ciclo, detenida }, k) => {
      const p = this.puestas[k]
      const deCerca = p.centro.distanceToSquared(ojo) < CERCA * CERCA
      const cual = detenida ? 'detenida' : 'trabaja'
      if (deCerca && !p[cual]) {
        p[cual] = construirEquipo({ codigo: `PA-0${k + 1}`, estado: detenida ? 'falla' : 'operativo', conCamion: false })
        p.grupo.add(p[cual].grupo)
      }
      const ver = (o: THREE.Object3D | undefined, si: boolean) => {
        if (!o || o.visible === si) return
        o.visible = si
        cambio = true
      }
      ver(p.tosca, !deCerca)
      p.luz.visible = this.deNoche && !deCerca
      ver(p.trabaja?.grupo, deCerca && !detenida)
      ver(p.detenida?.grupo, deCerca && detenida)
      if (deCerca && !detenida) p.trabaja!.animar?.(ciclo)
    })
    return cambio
  }

  centro(k: number) {
    return this.puestas[k].centro
  }
}

// ---------------------------------------------------------------- las marcas de los camiones

/** El color de cada camión según lo que hace: es el de la leyenda. */
export const COLOR_CAMION: Record<Haciendo, string> = {
  vacio: '#f4f7f6',
  cargado: '#ff8a3c',
  'en-cola': '#ffd23f',
  cargando: '#45d6c4',
  vaciando: '#45d6c4',
}

/** Un punto sobre cada camión: de lejos un camión son pocos píxeles, y el color dice en qué anda. De cerca se van. */
class Marcas {
  readonly puntos: THREE.Points
  private colores = new Map(Object.entries(COLOR_CAMION).map(([k, c]) => [k, new THREE.Color(c)]))

  constructor(readonly n: number) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 4), 4))
    this.puntos = new THREE.Points(geo, new THREE.PointsMaterial({ size: 11, sizeAttenuation: false, map: disco(), vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false }))
    this.puntos.frustumCulled = false
    this.puntos.renderOrder = 4
  }

  poner(plan: Plan, ojo: THREE.Vector3) {
    const pos = this.puntos.geometry.getAttribute('position')
    const color = this.puntos.geometry.getAttribute('color')
    plan.camiones.forEach((e, i) => {
      const lejos = Math.hypot(e.x - ojo.x, e.y - ojo.y, e.z - ojo.z)
      const c = this.colores.get(e.haciendo)!
      pos.setXYZ(i, e.x, e.y + 17, e.z)
      color.setXYZW(i, c.r, c.g, c.b, THREE.MathUtils.smoothstep(lejos, 420, 800))
    })
    this.puntos.geometry.setDrawRange(0, plan.camiones.length)
    pos.needsUpdate = color.needsUpdate = true
  }
}

function disco() {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  g.fillStyle = 'rgba(12,22,20,0.82)'
  g.beginPath()
  g.arc(32, 32, 31, 0, 7)
  g.fill()
  g.fillStyle = '#fff'
  g.beginPath()
  g.arc(32, 32, 21, 0, 7)
  g.fill()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// ---------------------------------------------------------------- todo junto

/** Los camiones del turno: los mueve el plan, al minuto que marca el reloj del simulador. */
class CamionesDelTurno implements Vehiculos {
  readonly grupo = new THREE.Group()
  private flota: FlotaCamiones | null = null
  private marcas: Marcas | null = null
  private plan: Plan | null = null
  private deNoche = false
  private conSombra = false

  constructor(
    private r: Relieve,
    private tarimas: Tarima[],
    private brillo: THREE.PointsMaterial,
    readonly palas: Palas,
    private minuto: () => number,
  ) {}

  get estados() {
    return this.plan?.camiones ?? []
  }

  poner(plan: Plan) {
    this.plan = plan
    this.palas.poner(plan.palas.length)
    const n = plan.camiones.length
    if (this.flota && this.flota.n >= n) return
    // se arma con lugar de sobra, para que sumar camiones no la rehaga cada vez
    const cupo = Math.max(32, Math.ceil(n * 1.3))
    this.grupo.clear()
    this.flota = new FlotaCamiones(this.r, cupo, this.tarimas, this.brillo)
    this.flota.encender(this.deNoche)
    this.flota.sombrear(this.conSombra)
    this.marcas = new Marcas(cupo)
    this.grupo.add(this.flota.grupo, this.marcas.puntos)
  }

  encender(si: boolean) {
    this.deNoche = si
    this.flota?.encender(si)
    this.palas.encender(si)
  }

  sombrear(si: boolean) {
    this.conSombra = si
    this.flota?.sombrear(si)
  }

  /** El reloj de la escena no manda aquí: manda el del turno. */
  mover(_: number, ojo: THREE.Vector3) {
    if (!this.plan || !this.flota || !this.marcas) return
    this.plan.poner(this.minuto())
    this.flota.dibujar(this.plan.camiones, ojo)
    this.marcas.poner(this.plan, ojo)
    this.palas.mover(this.plan, ojo)
  }

  masCerca(_: string, x: number, z: number) {
    let mejor = -1
    let d = Infinity
    this.estados.forEach((e, i) => {
      const q = Math.hypot(e.x - x, e.z - z)
      if (q < d) [d, mejor] = [q, i]
    })
    return mejor
  }
}

export interface Turno extends Instalaciones {
  /** Otro turno, u otra flota. */
  poner: (plan: Plan) => void
  /** Las dos bahías del chancador, donde empiezan y terminan los viajes. */
  bahias: Pose[]
  /** Dónde mirar cada pala, y dónde va el nombre del chancador. */
  centroPala: (k: number) => THREE.Vector3
  centroChancador: THREE.Vector3
}

export function construirTurno(r: Relieve, minuto: () => number): Turno {
  const { grupo, montaje, caminos, luces, tarimas, bahias } = construirFijo(
    r,
    DISTRITO.sectores.filter((s) => s.def.lugar === 'mina').flatMap((s) => s.equipos),
    SIN,
  )
  const { nodo, brillo, encender } = conLuces(luces)
  const palas = new Palas(r, brillo)
  const camiones = new CamionesDelTurno(r, tarimas, brillo, palas, minuto)
  grupo.add(nodo, palas.grupo, camiones.grupo)
  return {
    grupo,
    camiones,
    montaje,
    caminos,
    bahias: bahias(CHANCADOR),
    poner: (plan) => camiones.poner(plan),
    centroPala: (k) => palas.centro(k),
    centroChancador: montaje.equipos.get(CHANCADOR)!.ancla.clone(),
    encender: (si) => {
      encender(si)
      camiones.encender(si)
    },
  }
}
