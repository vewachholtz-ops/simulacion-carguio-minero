// La escena 3D del distrito: el relieve real con la foto encima, la luz del día, de la tarde o de la noche, y la cámara, que
// vuela a cada sector, se acerca a cada equipo, sigue a un camión o hace el recorrido. Dibuja solo cuando algo cambia;
// después de cada cuadro avisa dónde quedaron en pantalla las anclas de las etiquetas.
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Instalaciones } from './instalaciones'
import { reflejar } from './materiales'
import type { EquipoPuesto } from './montaje'
import type { RajoTallado } from './rajos'
import { type Relieve, yEn } from './relieve'
import { construirCielo, construirTerreno, type Terreno, type TexturasTerreno } from './terreno'
import { ESCALA_MINA } from './unidades'

export type Luz = 'dia' | 'atardecer' | 'noche'

interface AjusteLuz {
  sol: { color: string; intensidad: number; azimut: number; elevacion: number }
  cielo: { arriba: string; abajo: string; intensidad: number }
  exposicion: number
  /** La bruma de la distancia, del color del horizonte, y el azul de arriba. */
  bruma: string
  cenit: string
  /** Cuánto cielo reflejan los metales. */
  reflejo: number
}

/** El sol (azimut desde el norte, hacia el este) y la luz del cielo de cada momento. */
export const LUCES: Record<Luz, AjusteLuz> = {
  dia: {
    sol: { color: '#fff6ea', intensidad: 3.5, azimut: 62, elevacion: 46 },
    cielo: { arriba: '#c9dcf2', abajo: '#8d7664', intensidad: 1.15 },
    exposicion: 0.95,
    bruma: '#d5dde2',
    cenit: '#5f92c6',
    reflejo: 0.75,
  },
  atardecer: {
    sol: { color: '#ffb27a', intensidad: 4.2, azimut: 292, elevacion: 11 },
    cielo: { arriba: '#9aa6cf', abajo: '#6a4638', intensidad: 0.75 },
    exposicion: 1.0,
    bruma: '#e3ae92',
    cenit: '#55659a',
    reflejo: 0.5,
  },
  noche: {
    sol: { color: '#a9c1ee', intensidad: 1.05, azimut: 330, elevacion: 34 },
    cielo: { arriba: '#38496b', abajo: '#141a26', intensidad: 0.7 },
    exposicion: 1.1,
    bruma: '#141b29',
    cenit: '#05080f',
    reflejo: 0.12,
  },
}

export interface Ancla {
  id: string
  x: number
  z: number
  /** La altura del ancla en la escena; si no viene, la del terreno más `alto`. */
  y?: number
  /** Cuánto sobre el terreno va el ancla, en metros de la escena. */
  alto?: number
  /** Desde qué altura se mira si la tapa un cerro (si no viene, desde el ancla). En un rajo, el borde: desde el
   * fondo la taparía la pared, pero la etiqueta flota sobre el rajo y se lee igual. */
  ojo?: number
  /** Si se mueve: deja en `v` dónde está en este cuadro. */
  viva?: (v: THREE.Vector3) => void
}

export interface EnPantalla {
  id: string
  x: number
  y: number
  visible: boolean
  /** Distancia a la cámara, en metros: las más lejanas ceden su lugar si se tapan. */
  distancia: number
}

/** Lo que hay bajo el cursor. */
export type Tocado = { equipo: EquipoPuesto } | { x: number; z: number } | null

/** Una vista de la cámara: el punto que mira, desde qué distancia y con qué ángulos (en grados). */
export interface Vista {
  x: number
  z: number
  /** Altura del punto en la escena; si no viene, la del terreno. */
  y?: number
  distancia: number
  /** Desde dónde se mira: 0 es desde el sur, 90 desde el este. */
  azimut: number
  /** Cuánto sobre el horizonte. */
  altura: number
  dura?: number
}

const RAD = Math.PI / 180
const POLAR_3D = 50 * RAD
const POLAR_PLANTA = 0.0001
/** Más lejos que esto los camiones no se distinguen: quedan quietos. */
const DISTANCIA_CAMIONES = 11_000
/** Más cerca que esto, las paredes de los rajos pasan de la foto a bancos en 3D. */
const DISTANCIA_BANCOS = 6400
/** Más cerca que esto, la sombra se rehace en cada cuadro y los camiones tienen la suya. */
const DISTANCIA_SOMBRA = 680
/** Cómo se mira un lugar entero, y qué tiene. */
export interface LugarEscena {
  /** El punto que mira la vista general, en metros desde el centro; en una pantalla más alta que ancha no cabe todo. */
  centro: { x: number; z: number }
  centroAngosto: { x: number; z: number }
  /** Desde dónde: 0 es desde el sur, 90 desde el este; cuánto sobre el horizonte, y a qué distancia, en metros. */
  azimut: number
  altura: number
  distancia: number
  conMar?: boolean
  /** En una pantalla más alta que ancha, otra forma de mirarlo, si hace falta. */
  angosto?: { azimut: number; altura: number; distancia: number }
  /** Hasta dónde se puede mover lo que se mira, desde el centro, y alejar la cámara, en metros. */
  limites?: { radio: number; lejos: number }
  /** Lo que se mira es el movimiento (un turno simulado): si el equipo es lento, en vez de detenerse baja la resolución. */
  vivo?: boolean
}

export const LUGARES_ESCENA = {
  // desde el este-sureste, por sobre los cerros: el rajo y las plantas al medio, el tranque a la izquierda y, atrás, el
  // desierto hasta el horizonte
  mina: { centro: { x: -2300, z: -1300 }, centroAngosto: { x: 3600, z: -4600 }, azimut: 64, altura: 43, distancia: 28_000 },
  // desde el mar: el barco y el muelle adelante, las plantas en su terraza y los cerros de la costa atrás
  puerto: { centro: { x: 330, z: 60 }, centroAngosto: { x: 400, z: 10 }, azimut: 181, altura: 21, distancia: 1040, conMar: true },
} satisfies Record<string, LugarEscena>
export type NombreLugar = keyof typeof LUGARES_ESCENA

/** La pantalla con que se eligieron las distancias de cada equipo: más angosta que esto, la cámara se aleja. */
const ASPECTO_FICHA = 1.4

function suavizar(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

export class EscenaDistrito {
  readonly lienzo: HTMLCanvasElement
  private render: THREE.WebGLRenderer
  private escena = new THREE.Scene()
  private camara: THREE.PerspectiveCamera
  private controles: OrbitControls
  private sol = new THREE.DirectionalLight()
  private cielo = new THREE.HemisphereLight()
  /** Los focos que alumbran de noche el equipo que se está mirando. */
  private focos = [new THREE.PointLight('#ffdfad', 0), new THREE.PointLight('#cfe0ff', 0)]
  private reflejos: THREE.WebGLRenderTarget
  private boveda = construirCielo(200_000)
  private terreno: Terreno
  private anillo: THREE.Mesh | null = null
  private marco: THREE.LineSegments | null = null
  private anclas: Ancla[] = []
  private oyentes = new Set<(p: EnPantalla[]) => void>()
  private pendiente = 0
  private sucia = true
  private ultimo = 0
  private reloj = 0
  private relojEquipos = 0
  private lentos = 0
  /** Cuántas veces más se prueba a mover los equipos, si alguna vez se detuvieron por lentos. */
  private intentos = 3
  private aLaVista = true
  private mirador: IntersectionObserver
  private vuelo: { desde: THREE.Spherical; hacia: THREE.Spherical; t0: THREE.Vector3; t1: THREE.Vector3; inicio: number; dura: number; sol0: number } | null = null
  private observador: ResizeObserver
  private planta = false
  private luz: Luz = 'dia'
  private instalaciones: Instalaciones | null = null
  private quietos = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  /** Cada cuántos milisegundos se dibuja, como mucho, cuando lo único que se mueve son los equipos. */
  private cadencia = 30
  /** Detenidos a pedido: el turno está en pausa. */
  private enPausa = false
  /** En un equipo lento, cuánto se espera entre un cuadro y otro para que la página responda. */
  private descanso = 0
  private respiro = 0
  private menosMovimiento = this.quietos
  /** El azimut del sol, y hacia dónde va cuando se mira un equipo: siempre alumbra por el lado que se ve. */
  private azimutSol = LUCES.dia.sol.azimut
  private solPedido: number | null = null
  private zonaSombra = { x: 0, z: 0, mitad: 0 }
  /** De cerca la sombra se rehace en cada cuadro, así acompaña a lo que se mueve. Es la mitad del trabajo de dibujar: en un
   * equipo lento es lo primero que se deja de hacer. */
  private sombraViva = false
  private sinSombra = false
  /** El camión que se sigue, y cuánto gira la cámara por segundo en el recorrido. */
  private siguiendo = -1
  private deriva = 0
  private paneles = { derecha: 0, abajo: 0 }
  private bruma = new THREE.Fog('#ffffff')
  private llegada: (() => void) | null = null
  private rayo = new THREE.Raycaster()
  readonly grupo = new THREE.Group()
  /** El lado más largo del bloque, en metros: la escala de distancias de la cámara, la luz y la bruma. */
  private get mayor() {
    return Math.max(this.relieve.ladoX, this.relieve.ladoZ)
  }

  constructor(
    contenedor: HTMLElement,
    private relieve: Relieve,
    texturas: TexturasTerreno,
    rajos: RajoTallado[],
    private lugar: LugarEscena,
  ) {
    this.render = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.render.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    this.render.outputColorSpace = THREE.SRGBColorSpace
    this.render.toneMapping = THREE.NeutralToneMapping
    // las sombras del sol: los cerros sobre las quebradas y los edificios sobre el suelo
    this.render.shadowMap.enabled = true
    this.render.shadowMap.type = THREE.PCFShadowMap
    this.lienzo = this.render.domElement
    Object.assign(this.lienzo.style, { display: 'block', width: '100%', height: '100%', touchAction: 'none' })
    contenedor.appendChild(this.lienzo)

    this.camara = new THREE.PerspectiveCamera(34, 1, 25, 400_000)
    this.controles = new OrbitControls(this.camara, this.lienzo)
    // al soltar, la cámara frena de a poco; con «menos movimiento» se detiene ahí mismo
    this.controles.enableDamping = !this.menosMovimiento
    this.controles.dampingFactor = 0.09
    this.controles.screenSpacePanning = false
    this.controles.minDistance = 22
    this.controles.maxDistance = lugar.limites?.lejos ?? 46_000
    this.controles.maxPolarAngle = 84 * RAD
    this.controles.zoomToCursor = true
    this.controles.addEventListener('change', () => {
      this.limitarObjetivo()
      this.ensuciar()
    })
    // si la persona mueve la cámara, el vuelo se corta y se deja de seguir al camión
    this.controles.addEventListener('start', () => {
      this.vuelo = null
      this.deriva = 0
      this.reintentar()
    })

    this.sol.castShadow = true
    this.sol.shadow.mapSize.set(4096, 4096)
    this.sol.shadow.bias = -0.0004
    // el sol está quieto: las sombras se calculan una vez por luz y por zona, no en cada cuadro
    this.sol.shadow.autoUpdate = false
    this.escena.add(this.sol, this.sol.target, this.cielo, this.grupo, ...this.focos)
    this.escena.fog = this.bruma
    const pmrem = new THREE.PMREMGenerator(this.render)
    this.reflejos = pmrem.fromScene(new RoomEnvironment(), 0.04)
    pmrem.dispose()
    this.terreno = construirTerreno(relieve, texturas, rajos, this.render.capabilities.getMaxAnisotropy(), lugar.conMar)
    this.grupo.add(this.terreno.grupo)
    this.escena.add(this.boveda.malla)
    if (lugar.vivo) {
      this.cadencia = 12
      // el turno se dibuja aunque se haya pedido menos movimiento: lo mueve la persona con su reloj
      this.quietos = false
    }
    this.ponerLuz('dia')
    this.ajustar()
    this.vistaGeneral(false)

    this.mirador = new IntersectionObserver(([e]) => {
      this.aLaVista = e.isIntersecting
      if (this.aLaVista) this.ensuciar()
    })
    this.mirador.observe(contenedor)
    this.observador = new ResizeObserver(() => this.ajustar())
    this.observador.observe(contenedor)
  }

  /** Suma las instalaciones; sus luces se encienden de noche y sus equipos andan mientras se los mira de cerca. */
  agregar(inst: Instalaciones) {
    this.instalaciones = inst
    this.grupo.add(inst.grupo)
    inst.encender(this.luz === 'noche')
    this.sombrear()
    // los bancos de los rajos se cortan en los ratos libres
    const cortar = () => {
      if (this.terreno.avanzar()) return this.ensuciar()
      setTimeout(cortar, 0)
    }
    setTimeout(cortar, 400)
    this.ensuciar()
  }

  // ---------------------------------------------------------------- luz

  ponerLuz(luz: Luz) {
    this.luz = luz
    const a = LUCES[luz]
    this.sol.color.set(a.sol.color)
    this.sol.intensity = a.sol.intensidad
    this.cielo.color.set(a.cielo.arriba)
    this.cielo.groundColor.set(a.cielo.abajo)
    this.cielo.intensity = a.cielo.intensidad
    this.render.toneMappingExposure = a.exposicion
    reflejar(this.reflejos.texture, a.reflejo)
    this.azimutSol = this.solPedido ?? a.sol.azimut
    this.ponerBruma()
    this.boveda.poner(a.bruma, a.cenit)
    this.terreno?.suelo.uniformes.cieloMar.value.set(a.bruma).lerp(new THREE.Color(a.cenit), 0.35)
    this.instalaciones?.encender(luz === 'noche')
    this.prenderFocos()
    this.sombrear()
    this.ensuciar()
  }

  /** La bruma de la distancia. Desde arriba no va, que todo queda igual de lejos; y si la cámara se aleja mucho, se aleja también. */
  private ponerBruma() {
    const lejos = this.planta ? 10 : Math.max(1, this.controles.getDistance() / (this.mayor * 0.85))
    this.bruma.color.set(LUCES[this.luz].bruma)
    this.bruma.near = this.mayor * 0.7 * lejos
    this.bruma.far = this.mayor * 2.3 * lejos
  }

  get luzActual() {
    return this.luz
  }

  /** Pone el sol y su sombra sobre lo que se está mirando: de lejos, todo el distrito; de cerca, solo la zona, con más detalle. */
  private sombrear() {
    const d = this.controles.getDistance()
    const general = d > 5200
    const mitad = general ? this.mayor * 0.62 : 2 ** Math.ceil(Math.log2(THREE.MathUtils.clamp(d * 1.5, 90, 5200)))
    const t = general ? new THREE.Vector3() : this.controles.target
    const el = LUCES[this.luz].sol.elevacion * RAD
    const az = this.azimutSol * RAD
    const lejos = general ? this.mayor : mitad * 3 + 3500
    const c = this.sol.shadow.camera
    this.sol.target.position.copy(t)
    this.sol.position.set(t.x + Math.sin(az) * Math.cos(el) * lejos, t.y + Math.sin(el) * lejos, t.z - Math.cos(az) * Math.cos(el) * lejos)
    this.sol.target.updateMatrixWorld()
    Object.assign(c, { left: -mitad, right: mitad, top: mitad, bottom: -mitad, near: 10, far: general ? this.mayor * 3 : lejos * 2 + mitad })
    c.updateProjectionMatrix()
    this.sol.shadow.normalBias = ((2 * mitad) / 4096) * (general ? 4.7 : 2.4)
    this.sol.shadow.needsUpdate = true
    this.zonaSombra = { x: t.x, z: t.z, mitad }
  }

  /** ¿La sombra calculada todavía sirve para donde está la cámara? */
  private sombraVigente() {
    const d = this.controles.getDistance()
    const { x, z, mitad } = this.zonaSombra
    const general = this.mayor * 0.62
    if (d > 5200) return mitad === general
    const quiere = 2 ** Math.ceil(Math.log2(THREE.MathUtils.clamp(d * 1.5, 90, 5200)))
    return quiere === mitad && Math.hypot(this.controles.target.x - x, this.controles.target.z - z) < mitad * 0.22
  }

  // ---------------------------------------------------------------- cámara

  private limitarObjetivo() {
    const t = this.controles.target
    const antes = t.clone()
    t.x = THREE.MathUtils.clamp(t.x, -this.relieve.ladoX / 2, this.relieve.ladoX / 2)
    t.z = THREE.MathUtils.clamp(t.z, -this.relieve.ladoZ / 2, this.relieve.ladoZ / 2)
    const { limites, centro } = this.lugar
    const lejos = limites ? Math.hypot(t.x - centro.x, t.z - centro.z) / limites.radio : 0
    if (lejos > 1) {
      t.x = centro.x + (t.x - centro.x) / lejos
      t.z = centro.z + (t.z - centro.z) / lejos
    }
    // la cámara se devuelve lo mismo: se topa con el borde, no se tuerce
    this.camara.position.add(t.clone().sub(antes))
  }

  /** La cámara no se mete bajo el suelo. */
  private sobreElSuelo() {
    const c = this.camara.position
    if (Math.abs(c.x) > this.relieve.ladoX / 2 || Math.abs(c.z) > this.relieve.ladoZ / 2) return
    const piso = yEn(this.relieve, c.x, c.z) + 5
    if (c.y < piso) {
      c.y = piso
      this.camara.lookAt(this.controles.target)
    }
  }

  private ajustar() {
    const padre = this.lienzo.parentElement
    if (!padre) return
    const { clientWidth: w, clientHeight: h } = padre
    if (!w || !h) return
    this.render.setSize(w, h, false)
    this.camara.aspect = w / h
    this.encuadrar()
    this.ensuciar()
  }

  /** Cuántos píxeles tapan los paneles, a la derecha y abajo: el centro de la vista se corre a la mitad de lo que queda libre. */
  tapar(derecha: number, abajo = 0) {
    this.paneles = { derecha, abajo }
    this.encuadrar()
    this.ensuciar()
  }

  private encuadrar() {
    const { clientWidth: w, clientHeight: h } = this.lienzo
    const { derecha, abajo } = this.paneles
    if ((derecha || abajo) && w > 0) this.camara.setViewOffset(w, h, derecha / 2, abajo / 2, w, h)
    else this.camara.clearViewOffset()
    this.camara.updateProjectionMatrix()
  }

  /** El aspecto de lo que queda libre de la pantalla. */
  private aspectoLibre() {
    const { clientWidth: w, clientHeight: h } = this.lienzo
    return h ? Math.max(0.3, (w - this.paneles.derecha) / h) : 1.5
  }

  /** Cerca del suelo el plano cercano se acerca también; de lejos se aleja, para no perder precisión. */
  private ajustarPlanos() {
    const cerca = THREE.MathUtils.clamp(this.controles.getDistance() / 60, 0.8, 25)
    if (Math.abs(cerca - this.camara.near) / this.camara.near < 0.08) return
    this.camara.near = cerca
    this.camara.updateProjectionMatrix()
  }

  private esferica() {
    return new THREE.Spherical().setFromVector3(this.camara.position.clone().sub(this.controles.target))
  }

  /** El vuelo de la cámara: del lugar en que está a otro objetivo, distancia y ángulos. */
  private volar(objetivo: THREE.Vector3, hacia: THREE.Spherical, dura: number, animar = true) {
    this.siguiendo = -1
    this.deriva = 0
    this.reintentar()
    if (!animar || this.menosMovimiento) {
      this.vuelo = null
      this.controles.target.copy(objetivo)
      this.camara.position.copy(objetivo).add(new THREE.Vector3().setFromSpherical(hacia))
      this.azimutSol = this.solPedido ?? LUCES[this.luz].sol.azimut
      this.controles.update()
      this.sombrear()
      this.ensuciar()
      return
    }
    this.vuelo = { desde: this.esferica(), hacia, t0: this.controles.target.clone(), t1: objetivo, inicio: performance.now(), dura, sol0: this.azimutSol }
    this.ensuciar()
  }

  /** Vuela a un punto: lo deja al centro, a una distancia que muestra el radio pedido. */
  volarA(x: number, z: number, radio: number, animar = true) {
    const objetivo = new THREE.Vector3(x, yEn(this.relieve, x, z), z)
    const fov = this.camara.fov * RAD
    const distancia = THREE.MathUtils.clamp((radio * 1.2) / Math.tan(fov / 2) / Math.min(1, this.aspectoLibre()), 900, 55_000)
    this.solPedido = null
    this.volar(objetivo, new THREE.Spherical(distancia, this.planta ? POLAR_PLANTA : POLAR_3D, this.esferica().theta), 1500, animar)
  }

  /** Vuela a una vista elegida, y se queda girando despacio si se pide (el recorrido). Con `foco`, de noche se alumbra algo de
   * ese tamaño, en metros. */
  volarVista(v: Vista, deriva = 0, foco = 0) {
    const objetivo = new THREE.Vector3(v.x, v.y ?? yEn(this.relieve, v.x, v.z), v.z)
    // en una pantalla angosta un equipo tiene que caber entero; a un paisaje se le pueden cortar los lados
    const deCerca = v.distancia < 1500
    const lejos = v.distancia * THREE.MathUtils.clamp(1.35 / this.aspectoLibre(), 1, deCerca ? 2.5 : 1.45)
    const hacia = new THREE.Spherical(lejos, (90 - v.altura) * RAD, v.azimut * RAD)
    this.solPedido = deCerca ? this.solPara(v.azimut * RAD, objetivo) : null
    this.volar(objetivo, deCerca ? this.despejada(objetivo, hacia) : hacia, v.dura ?? 2600)
    this.deriva = this.menosMovimiento ? 0 : deriva
    if (foco) this.alumbrar(objetivo, foco, hacia.theta)
  }

  /** El sol que alumbra lo que mira una cámara puesta en ese azimut (0 desde el sur): algo de costado, para que haya relieve, y
   * del lado en que ningún cerro ni pared del rajo le haga sombra. */
  private solPara(theta: number, p: THREE.Vector3) {
    if (this.luz !== 'dia') return null
    const camara = 180 - theta / RAD
    const lados = [-46, 46, -20, 20, -80, 80, -120, 120]
    // el equipo y el suelo que lo rodea
    const puntos = [[0, 0], [32, 0], [-32, 0], [0, 32], [0, -32]].map(([x, z]) => new THREE.Vector3(p.x + x, yEn(this.relieve, p.x + x, p.z + z) + 1, p.z + z))
    const conSombra = (l: number) => puntos.filter((q) => this.aLaSombra(q, camara + l)).length
    return camara + lados.reduce((a, l) => (conSombra(l) < conSombra(a) ? l : a))
  }

  /** ¿El relieve tapa el sol en ese punto, si alumbra desde ese azimut? */
  private aLaSombra(p: THREE.Vector3, azimut: number) {
    const sube = Math.tan(LUCES[this.luz].sol.elevacion * RAD)
    const [dx, dz] = [Math.sin(azimut * RAD), -Math.cos(azimut * RAD)]
    for (let d = 30; d < 2600; d *= 1.09) {
      const [x, z] = [p.x + dx * d, p.z + dz * d]
      if (Math.abs(x) > this.relieve.ladoX / 2 || Math.abs(z) > this.relieve.ladoZ / 2) return false
      if (yEn(this.relieve, x, z) > p.y + d * sube) return true
    }
    return false
  }

  /** Sube la cámara lo justo para que ningún cerro ni pared del rajo quede entre ella y lo que mira. */
  private despejada(objetivo: THREE.Vector3, s: THREE.Spherical) {
    // lo que está en una excavación se mira desde el borde: el rayo parte del nivel del suelo
    const p = objetivo.clone()
    p.y = Math.max(p.y, yEn(this.relieve, p.x, p.z) + 3)
    for (let phi = s.phi; phi > 10 * RAD; phi -= 4 * RAD) {
      const ojo = new THREE.Vector3().setFromSphericalCoords(s.radius, phi, s.theta).add(objetivo)
      if (!this.entreMedio(p, ojo, -2)) return new THREE.Spherical(s.radius, phi, s.theta)
    }
    return s
  }

  /** Vuela a un equipo, con su versión detallada ya armada. Devuelve lo que se sabe de él. */
  enfocar(codigo: string): EquipoPuesto | null {
    const e = this.instalaciones?.montaje.detallar(codigo)
    if (!e?.modelo) return null
    this.abrirHoyos()
    const v = e.modelo.vista
    const escala = new THREE.Vector3().setFromMatrixScale(e.matriz).x
    const objetivo = e.centro.clone().applyMatrix4(e.matriz)
    const theta = e.giro + v.azimut * RAD
    const d = this.distanciaDe(e)
    this.solPedido = this.solPara(theta, objetivo)
    const lejos = this.controles.getDistance()
    this.volar(objetivo, this.despejada(objetivo, new THREE.Spherical(d, (90 - v.altura) * RAD, theta)), lejos > 4000 ? 2600 : 1700)
    this.alumbrar(objetivo, Math.max(e.tamano.x, e.tamano.z) * escala, theta)
    return e
  }

  /** De noche, dos focos para el equipo que se mira. */
  private alumbrar(p: THREE.Vector3, tamano: number, theta: number) {
    const r = Math.min(70, tamano * 0.9 + 14)
    this.focos.forEach((f, i) => {
      const a = theta + (i ? -0.9 : 0.8)
      f.position.set(p.x + Math.sin(a) * r, p.y + r * 0.62, p.z + Math.cos(a) * r)
      f.distance = r * 5
      f.userData.brillo = r * r * (i ? 2.2 : 4.6)
    })
    this.prenderFocos()
  }

  /** Los mismos dos focos, puestos a mano: dónde y hasta dónde alumbra cada uno. */
  ponerFocos(lugares: { x: number; y: number; z: number; alcance: number }[]) {
    this.focos.forEach((f, i) => {
      const q = lugares[i]
      if (q) f.position.set(q.x, q.y, q.z)
      f.distance = q?.alcance ?? 1
      f.userData.brillo = q ? q.alcance * q.alcance * 0.2 : 0
    })
    this.prenderFocos()
    this.ensuciar()
  }

  /** Los focos van con el camión que se sigue. */
  private alumbrarCamion() {
    const e = this.instalaciones?.camiones?.estados[this.siguiendo]
    if (e) this.alumbrar(new THREE.Vector3(e.x, e.y + 5, e.z), 26, e.rumbo + Math.PI / 2 - 2.5)
  }

  private prenderFocos() {
    for (const f of this.focos) f.intensity = this.luz === 'noche' ? (f.userData.brillo ?? 0) : 0
  }

  /** Sigue al camión de un sector que esté más cerca de lo que se mira. */
  seguirCamion(sector: string, x: number, z: number) {
    this.seguirA(this.instalaciones?.camiones?.masCerca(sector, x, z) ?? -1)
  }

  /** Sigue a un camión, por su número. */
  seguirA(i: number) {
    const e = this.instalaciones?.camiones?.estados[i]
    if (!e) return
    const objetivo = new THREE.Vector3(e.x, e.y + 5, e.z)
    const theta = e.rumbo + Math.PI / 2 - 2.5
    this.solPedido = this.solPara(theta, objetivo)
    this.volar(objetivo, this.despejada(objetivo, new THREE.Spherical(58 * ESCALA_MINA * Math.max(1, ASPECTO_FICHA / this.aspectoLibre()), 68 * RAD, theta)), 2200)
    this.siguiendo = i
  }

  /** Más lejos si la pantalla es angosta. */
  private distanciaGeneral() {
    const aspecto = this.camara.aspect || 1.5
    // desde arriba, el encuadre entero (en el puerto, solo la península)
    const entero = this.lugar.conMar ? this.lugar.distancia * 1.5 : this.mayor
    if (this.planta) return entero * (aspecto < 1 ? 1.72 : Math.max(1, 1.6 / aspecto))
    // en el puerto la ficha siempre está abierta: se mira según lo que queda libre
    if (this.lugar.conMar) return this.lugar.distancia * Math.max(1, 1.2 / this.aspectoLibre())
    if (aspecto < 1) return this.lugar.angosto?.distancia ?? this.lugar.distancia * 0.8
    return this.lugar.distancia * Math.max(1, 1.45 / aspecto)
  }

  /** En planta, el lado largo del encuadre de la mina (norte a sur) va a lo largo de la pantalla. */
  private azimutGeneral() {
    if (!this.planta) return ((this.camara.aspect < 1 && this.lugar.angosto?.azimut) || this.lugar.azimut) * RAD
    return this.camara.aspect < 1 || this.lugar.conMar ? 0 : Math.PI / 2
  }

  /** Cuánto giró la cámara: 0 mira hacia el norte. */
  get azimut() {
    return this.controles.getAzimuthalAngle()
  }

  /** Todo el distrito. */
  vistaGeneral(animar = true) {
    const { centro, centroAngosto, conMar } = this.lugar
    const altura = (this.camara.aspect < 1 && this.lugar.angosto?.altura) || this.lugar.altura
    const { x, z } = this.planta && !conMar ? { x: 0, z: 0 } : this.camara.aspect < 1 ? centroAngosto : centro
    this.solPedido = null
    this.volar(
      new THREE.Vector3(x, yEn(this.relieve, x, z), z),
      new THREE.Spherical(this.distanciaGeneral(), this.planta ? POLAR_PLANTA : (90 - altura) * RAD, this.azimutGeneral()),
      1800,
      animar,
    )
  }

  /** Mirar desde arriba (como un plano) o en perspectiva. */
  verDesdeArriba(planta: boolean) {
    if (planta === this.planta) return
    this.planta = planta
    this.controles.maxPolarAngle = planta ? 0.0002 : 84 * RAD
    this.ponerBruma()
    // desde lejos se está mirando el distrito entero: se vuelve a encuadrar entero
    if (this.controles.getDistance() > this.lugar.distancia * 0.5) return this.vistaGeneral()
    const actual = this.esferica()
    this.volar(this.controles.target.clone(), new THREE.Spherical(actual.radius * (planta ? 1.2 : 0.85), planta ? POLAR_PLANTA : POLAR_3D, actual.theta), 900)
  }

  /** Acercar o alejar un paso, para los botones y el teclado. */
  acercar(factor: number) {
    const a = this.esferica()
    const deriva = this.deriva
    this.volar(this.controles.target.clone(), new THREE.Spherical(THREE.MathUtils.clamp(a.radius * factor, this.controles.minDistance, this.controles.maxDistance), a.phi, a.theta), 420)
    this.deriva = deriva
  }

  private avanzarVuelo(ahora: number) {
    const v = this.vuelo
    if (!v) return false
    // el camión que se sigue no espera: el vuelo termina donde esté
    const e = this.siguiendo >= 0 ? this.instalaciones?.camiones?.estados[this.siguiendo] : null
    if (e) v.t1.set(e.x, e.y + 5, e.z)
    const t = Math.min(1, (ahora - v.inicio) / v.dura)
    const k = suavizar(t)
    let dTheta = v.hacia.theta - v.desde.theta
    dTheta -= Math.round(dTheta / (2 * Math.PI)) * 2 * Math.PI
    // al alejarse y acercarse, el radio va por su logaritmo: el vuelo se siente parejo
    const radio = Math.exp(Math.log(v.desde.radius) + (Math.log(v.hacia.radius) - Math.log(v.desde.radius)) * k)
    const s = new THREE.Spherical(radio, v.desde.phi + (v.hacia.phi - v.desde.phi) * k, v.desde.theta + dTheta * k)
    this.controles.target.lerpVectors(v.t0, v.t1, k)
    this.camara.position.copy(this.controles.target).add(new THREE.Vector3().setFromSpherical(s))
    this.camara.lookAt(this.controles.target)
    const sol = this.solPedido ?? LUCES[this.luz].sol.azimut
    let dSol = sol - v.sol0
    dSol -= Math.round(dSol / 360) * 360
    this.azimutSol = v.sol0 + dSol * k
    if (t >= 1) {
      this.vuelo = null
      this.azimutSol = sol
      this.sombrear()
    }
    return true
  }

  // ---------------------------------------------------------------- el sector y el equipo elegidos

  /** Un anillo punteado y fino sobre el terreno alrededor del sector; sin sector, se quita. */
  marcar(sector: { x: number; z: number; radio: number } | null, color: string) {
    if (this.anillo) {
      this.grupo.remove(this.anillo)
      this.anillo.geometry.dispose()
      ;(this.anillo.material as THREE.Material).dispose()
      this.anillo = null
    }
    if (!sector) return this.ensuciar()
    const trazos = Math.round(THREE.MathUtils.clamp(sector.radio / 22, 48, 110))
    const lleno = 0.62
    const sub = 4
    const ancho = THREE.MathUtils.clamp(sector.radio * 0.0072, 3.5, 20)
    const pos: number[] = []
    const idx: number[] = []
    for (let t = 0; t < trazos; t++) {
      const base = pos.length / 3
      for (let k = 0; k <= sub; k++) {
        const a = ((t + (k / sub) * lleno) / trazos) * Math.PI * 2
        for (const rr of [sector.radio - ancho / 2, sector.radio + ancho / 2]) {
          const x = sector.x + Math.cos(a) * rr
          const z = sector.z + Math.sin(a) * rr
          pos.push(x, yEn(this.relieve, x, z) + 5 * this.relieve.exageracion, z)
        }
        if (k > 0) {
          const b = base + (k - 1) * 2
          idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3)
        }
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setIndex(idx)
    this.anillo = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }))
    this.anillo.renderOrder = 2
    this.grupo.add(this.anillo)
    this.ensuciar()
  }

  /** Las ocho esquinas de la caja del equipo, como el visor de una cámara; sin equipo, se quitan. */
  marcarEquipo(e: EquipoPuesto | null) {
    if (this.marco) {
      this.grupo.remove(this.marco)
      this.marco.geometry.dispose()
      ;(this.marco.material as THREE.Material).dispose()
      this.marco = null
    }
    if (e) {
      const m = e.tamano.clone().multiplyScalar(0.5).addScalar(1)
      const l = Math.min(m.x, m.y, m.z) * 0.42
      const pos: number[] = []
      for (const sx of [-1, 1])
        for (const sy of [-1, 1])
          for (const sz of [-1, 1]) {
            const p = [e.centro.x + sx * m.x, Math.max(0.6, e.centro.y + sy * m.y), e.centro.z + sz * m.z]
            for (let k = 0; k < 3; k++) {
              const q = [...p]
              q[k] -= [sx, sy, sz][k] * l
              pos.push(...p, ...q)
            }
          }
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      geo.applyMatrix4(e.matriz)
      this.marco = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#7fe6d6', transparent: true, opacity: 0.95, toneMapped: false }))
      this.marco.renderOrder = 3
      this.marco.userData = { centro: e.centro.clone().applyMatrix4(e.matriz), cerca: this.distanciaDe(e) }
      this.grupo.add(this.marco)
    }
    this.ensuciar()
  }

  /** El marco guía mientras se llega. De cerca sobra: sus esquinas se verían como rayas sueltas alrededor del equipo. */
  private ajustarMarco() {
    if (!this.marco) return
    const { centro, cerca } = this.marco.userData as { centro: THREE.Vector3; cerca: number }
    const ver = THREE.MathUtils.smoothstep(this.camara.position.distanceTo(centro), cerca * 1.4, cerca * 2.4)
    this.marco.visible = ver > 0.01
    ;(this.marco.material as THREE.LineBasicMaterial).opacity = 0.95 * ver
  }

  /** Desde cuán lejos se mira un equipo para que quepa entero en lo que la pantalla deja libre. */
  private distanciaDe(e: EquipoPuesto) {
    const escala = new THREE.Vector3().setFromMatrixScale(e.matriz).x
    const vista = e.modelo?.vista.distancia ?? e.tamano.length() * 1.5
    return vista * escala * Math.max(1, ASPECTO_FICHA / this.aspectoLibre())
  }

  /** Qué hay en un punto de la pantalla (en píxeles desde la esquina del lienzo). */
  tocar(px: number, py: number): Tocado {
    const { clientWidth: w, clientHeight: h } = this.lienzo
    if (!w || !h) return null
    this.rayo.setFromCamera(new THREE.Vector2((px / w) * 2 - 1, 1 - (py / h) * 2), this.camara)
    const { origin, direction } = this.rayo.ray
    // el terreno se busca a pasos sobre la grilla de alturas, y el último paso se afina
    const alto = (s: number) => {
      const x = origin.x + direction.x * s
      const z = origin.z + direction.z * s
      if (Math.abs(x) > this.relieve.ladoX / 2 || Math.abs(z) > this.relieve.ladoZ / 2) return Infinity
      return origin.y + direction.y * s - yEn(this.relieve, x, z)
    }
    let suelo = Infinity
    const paso = Math.max(6, this.controles.getDistance() / 90)
    for (let s = paso, antes = 0; s < 70_000; antes = s, s += Math.max(paso, s * 0.012)) {
      if (alto(s) > 0) continue
      let [a, b] = [antes, s]
      for (let k = 0; k < 12; k++) {
        const m = (a + b) / 2
        if (alto(m) > 0) a = m
        else b = m
      }
      suelo = b
      break
    }
    const equipo = this.instalaciones?.montaje.tocado(this.rayo.ray, Math.min(9000, suelo + 90))
    if (equipo) return { equipo }
    return Number.isFinite(suelo) ? { x: origin.x + direction.x * suelo, z: origin.z + direction.z * suelo } : null
  }

  private abrirHoyos() {
    this.terreno.suelo.abrir(this.instalaciones?.montaje.hoyos() ?? [])
  }

  // ---------------------------------------------------------------- etiquetas

  ponerAnclas(anclas: Ancla[]) {
    this.anclas = anclas
    this.ensuciar()
  }

  /** Avisa una vez, cuando la cámara ya no se mueve y ese cuadro quedó dibujado. */
  alLlegar(aviso: () => void) {
    this.llegada = aviso
    this.ensuciar()
  }

  alDibujar(oyente: (p: EnPantalla[]) => void) {
    this.oyentes.add(oyente)
    this.ensuciar()
    return () => {
      this.oyentes.delete(oyente)
    }
  }

  /** ¿Hay cerro entre un punto y el ojo que lo mira? Se recorre el rayo sobre la grilla de alturas; `margen`: cuánto puede asomar. */
  private entreMedio(p: THREE.Vector3, c: THREE.Vector3, margen: number) {
    for (let k = 1; k < 40; k++) {
      const t = k / 40
      const x = p.x + (c.x - p.x) * t
      const z = p.z + (c.z - p.z) * t
      if (Math.abs(x) > this.relieve.ladoX / 2 || Math.abs(z) > this.relieve.ladoZ / 2) break
      const y = p.y + (c.y - p.y) * t
      if (yEn(this.relieve, x, z) > y + margen) return true
    }
    return false
  }

  /** Dónde cae en la pantalla un punto de la escena, en píxeles desde la esquina del lienzo; null si no se ve. */
  enPantalla(p: THREE.Vector3): { x: number; y: number } | null {
    const { clientWidth: w, clientHeight: h } = this.lienzo
    const v = p.clone().project(this.camara)
    if (v.z >= 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || this.entreMedio(p, this.camara.position, 8)) return null
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h }
  }

  private avisar() {
    if (!this.oyentes.size) return
    const { clientWidth: w, clientHeight: h } = this.lienzo
    const v = new THREE.Vector3()
    const ojo = new THREE.Vector3()
    const lista = this.anclas.map((a): EnPantalla => {
      if (a.viva) a.viva(v)
      else v.set(a.x, a.y ?? yEn(this.relieve, a.x, a.z) + (a.alto ?? 0), a.z)
      const distancia = v.distanceTo(this.camara.position)
      // las partes de un equipo van pegadas a él: no hay cerro que las tape
      const tapado = !a.id.startsWith('p:') && this.entreMedio(a.ojo === undefined ? v : ojo.set(a.x, Math.max(v.y, a.ojo), a.z), this.camara.position, 8)
      v.project(this.camara)
      const visible = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && !tapado
      return { id: a.id, x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, visible, distancia }
    })
    this.oyentes.forEach((o) => o(lista))
  }

  // ---------------------------------------------------------------- dibujo

  /** Los equipos andan solo si hay para qué: la escena a la vista, la cámara cerca y sin pedido de menos movimiento. */
  private andan() {
    return !!this.instalaciones && !this.quietos && !this.enPausa && this.aLaVista && this.controles.getDistance() < DISTANCIA_CAMIONES
  }

  /** Detiene o echa a andar los equipos y los camiones. */
  pausar(si: boolean) {
    if (si === this.enPausa) return
    this.enPausa = si
    this.ensuciar()
  }

  pedir() {
    if (this.pendiente) return
    clearTimeout(this.respiro)
    this.respiro = 0
    this.pendiente = requestAnimationFrame((ahora) => {
      this.pendiente = 0
      this.cuadro(ahora)
    })
  }

  private cuadro(ahora: number) {
    const dt = Math.min(0.1, (ahora - this.ultimo) / 1000)
    const volando = this.avanzarVuelo(performance.now())
    const gira = !volando && this.deriva !== 0 && this.aLaVista
    const andan = this.andan()
    const d = this.controles.getDistance()
    // si lo único que se mueve son los equipos, basta con unos 30 cuadros por segundo
    if ((andan || gira) && !volando && !this.sucia && ahora - this.ultimo < this.cadencia) return this.pedir()
    if (gira) this.girar(this.deriva * dt)
    // los camiones hacen sombra solo mientras ella los sigue: si no, quedaría pintada en el suelo donde estuvieron
    const sombraViva = !!this.instalaciones && d < DISTANCIA_SOMBRA && !volando && !this.sinSombra
    if (sombraViva !== this.sombraViva) {
      this.sombraViva = sombraViva
      this.instalaciones?.camiones?.sombrear(sombraViva)
      this.sol.shadow.needsUpdate = true
    }
    if (andan && this.instalaciones) {
      this.medirRitmo(ahora - this.ultimo)
      // de lejos el reloj de los camiones corre más rápido, para que se note que andan; de cerca, casi como en la realidad
      this.reloj += dt * THREE.MathUtils.lerp(0.42, 1.15, THREE.MathUtils.smoothstep(d, 260, 3600))
      this.relojEquipos += dt
      this.instalaciones.camiones?.mover(this.reloj, this.camara.position)
      this.instalaciones.montaje.animar(this.relojEquipos, this.camara.position)
      this.instalaciones.vivir?.(this.relojEquipos)
      this.terreno.suelo.uniformes.tiempo.value = this.relojEquipos
      if (!volando && this.siguiendo >= 0) this.acompanar()
      if (sombraViva) this.sol.shadow.needsUpdate = true
    } else if (this.instalaciones && (this.sucia || volando || this.lugar.vivo)) {
      this.instalaciones.camiones?.mover(this.reloj, this.camara.position)
      // en pausa, la persona puede llevar el turno a otro minuto
      if (sombraViva && this.lugar.vivo) this.sol.shadow.needsUpdate = true
    }
    if (this.siguiendo >= 0) this.alumbrarCamion()
    const moviendo = this.controles.update()
    this.sobreElSuelo()
    this.ajustarPlanos()
    this.ponerBruma()
    this.ajustarMarco()
    const trabajo = this.detallar(dt)
    if (!volando && !this.sombraVigente()) this.sombrear()
    this.ultimo = ahora
    this.sucia = false
    this.render.render(this.escena, this.camara)
    this.avisar()
    if (!volando && this.llegada) {
      const aviso = this.llegada
      this.llegada = null
      aviso()
    }
    if (!(volando || moviendo || andan || gira || trabajo)) return
    if (!this.descanso) this.pedir()
    else if (!this.respiro) this.respiro = window.setTimeout(() => this.pedir(), this.descanso)
  }

  /** Lo que cambia con la distancia: los bancos de los rajos, los equipos detallados y las calzadas. Dice si sigue en eso. */
  private detallar(dt: number) {
    const d = this.controles.getDistance()
    const corte = this.terreno.suelo.uniformes.corte
    const quiere = d < DISTANCIA_BANCOS && !this.planta ? 1 : 0
    let sigue = false
    if (corte.value !== quiere) {
      const paso = this.menosMovimiento ? 1 : Math.max(0.016, dt) / 0.8
      corte.value = THREE.MathUtils.clamp(corte.value + Math.sign(quiere - corte.value) * paso, 0, 1)
      sigue = true
    }
    const inst = this.instalaciones
    if (!inst) return sigue
    if (inst.caminos) inst.caminos.visible = d < 9000
    const { cambio, pendiente } = inst.montaje.acercar(this.camara.position, this.controles.target)
    if (cambio) {
      this.abrirHoyos()
      this.sol.shadow.needsUpdate = true
    }
    if (cambio || pendiente) sigue = true
    if (sigue) this.sucia = true
    return sigue
  }

  private girar(angulo: number) {
    const s = this.esferica()
    s.theta += angulo
    this.camara.position.copy(this.controles.target).add(new THREE.Vector3().setFromSpherical(s))
    this.camara.lookAt(this.controles.target)
  }

  /** La cámara avanza lo mismo que el camión que sigue. */
  private acompanar() {
    const e = this.instalaciones?.camiones?.estados[this.siguiendo]
    if (!e) return
    const nuevo = new THREE.Vector3(e.x, e.y + 5, e.z)
    const paso = nuevo.clone().sub(this.controles.target)
    this.controles.target.copy(nuevo)
    this.camara.position.add(paso)
  }

  /** Si el equipo no alcanza a dibujar unos 12 cuadros por segundo, todo se detiene: vale más que la página responda. */
  private medirRitmo(ms: number) {
    // un corte largo (otra pestaña, la primera carga) no cuenta
    if (ms > 1500 && !this.lugar.vivo) return
    this.lentos = ms - this.descanso > 85 ? this.lentos + 1 : Math.max(0, this.lentos - 1)
    if (this.lentos < 10) return
    if (this.sombraViva) {
      this.sinSombra = true
      this.lentos = 0
      return
    }
    if (!this.lugar.vivo) {
      this.quietos = true
      return
    }
    // el turno no se detiene: se dibuja con menos detalle, y con un respiro entre cuadros
    this.lentos = 0
    const nitidez = this.render.getPixelRatio()
    if (nitidez > 0.6) {
      this.render.setPixelRatio(Math.max(0.5, nitidez * 0.7))
      this.ajustar()
    }
    this.descanso = Math.min(500, (ms - this.descanso) * 0.6)
  }

  /** Si los equipos se habían detenido por lentos, se prueba de nuevo cuando la persona mueve algo: puede haber sido pasajero,
   * como una ventana tapada u otro programa ocupando la tarjeta de video. */
  private reintentar() {
    if (!(this.quietos || this.sinSombra) || this.menosMovimiento || !this.intentos) return
    this.intentos--
    this.lentos = 0
    this.quietos = this.sinSombra = false
  }

  /** Algo cambió: dibujar el próximo cuadro aunque los equipos no lo pidan. */
  ensuciar() {
    this.sucia = true
    this.pedir()
  }

  liberar() {
    this.observador.disconnect()
    this.mirador.disconnect()
    cancelAnimationFrame(this.pendiente)
    clearTimeout(this.respiro)
    this.controles.dispose()
    this.escena.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      const mat = m.material as THREE.MeshStandardMaterial | undefined
      if (mat) {
        mat.map?.dispose()
        mat.normalMap?.dispose()
        mat.dispose()
      }
    })
    this.terreno.suelo.liberar()
    reflejar(null, 0)
    this.reflejos.dispose()
    this.render.dispose()
    this.lienzo.remove()
  }
}
