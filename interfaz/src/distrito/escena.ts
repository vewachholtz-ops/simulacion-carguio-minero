// La escena 3D del distrito: el relieve real como un bloque de maqueta (el terreno con su corte y su base), la luz del
// día, de la tarde o de la noche, la cámara que vuela a cada sector y el anillo del sector elegido. Dibuja solo cuando
// algo cambia; después de cada cuadro avisa dónde quedaron en pantalla las anclas de las etiquetas.
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { Instalaciones } from './instalaciones'
import type { RajoTallado } from './rajos'
import { type Relieve, yEn } from './relieve'
import { construirCielo, construirTerreno, type TexturasTerreno } from './terreno'

export type Luz = 'dia' | 'atardecer' | 'noche'

interface AjusteLuz {
  sol: { color: string; intensidad: number; azimut: number; elevacion: number }
  cielo: { arriba: string; abajo: string; intensidad: number }
  exposicion: number
  /** La bruma de la distancia, del color del horizonte, y el azul de arriba. */
  bruma: string
  cenit: string
}

/** El sol (azimut desde el norte, hacia el este) y la luz del cielo de cada momento. */
export const LUCES: Record<Luz, AjusteLuz> = {
  dia: {
    sol: { color: '#fff6ea', intensidad: 3.5, azimut: 62, elevacion: 46 },
    cielo: { arriba: '#c9dcf2', abajo: '#7d6757', intensidad: 0.95 },
    exposicion: 0.96,
    bruma: '#d5dde2',
    cenit: '#5f92c6',
  },
  atardecer: {
    sol: { color: '#ffb27a', intensidad: 4.2, azimut: 292, elevacion: 11 },
    cielo: { arriba: '#9aa6cf', abajo: '#6a4638', intensidad: 0.75 },
    exposicion: 1.0,
    bruma: '#e3ae92',
    cenit: '#55659a',
  },
  noche: {
    sol: { color: '#a9c1ee', intensidad: 1.05, azimut: 330, elevacion: 34 },
    cielo: { arriba: '#38496b', abajo: '#141a26', intensidad: 0.7 },
    exposicion: 1.1,
    bruma: '#141b29',
    cenit: '#05080f',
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
}

export interface EnPantalla {
  id: string
  x: number
  y: number
  visible: boolean
  /** Distancia a la cámara, en metros: las más lejanas ceden su lugar si se tapan. */
  distancia: number
}

const POLAR_3D = (50 * Math.PI) / 180
const POLAR_PLANTA = 0.0001
/** La vista general mira desde el este-sureste, por sobre los cerros: el rajo y las plantas al medio, el tranque a la
 * izquierda y, atrás, el desierto hasta el horizonte. */
const AZIMUT_INICIAL = (64 * Math.PI) / 180
/** A qué distancia (en lados largos del encuadre) se mira el distrito completo, con pantalla ancha. */
const DISTANCIA_GENERAL = 1
const POLAR_GENERAL = (47 * Math.PI) / 180
/** Más lejos que esto los camiones no se distinguen: quedan quietos. */
const DISTANCIA_CAMIONES = 11_000
/** El punto que mira la vista general, en metros desde el centro. */
const CENTRO_GENERAL = { x: -2300, z: -1300 }
/** En una pantalla más alta que ancha no cabe todo: se mira la mina y se deja abajo lugar para el gráfico. */
const CENTRO_ANGOSTO = { x: 3600, z: -4600 }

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
  private boveda = construirCielo(200_000)
  private anillo: THREE.Mesh | null = null
  private anclas: Ancla[] = []
  private oyentes = new Set<(p: EnPantalla[]) => void>()
  private pendiente = 0
  private sucia = true
  private ultimo = 0
  private reloj = 0
  private lentos = 0
  private aLaVista = true
  private mirador: IntersectionObserver
  private vuelo: { desde: THREE.Spherical; hacia: THREE.Spherical; t0: THREE.Vector3; t1: THREE.Vector3; inicio: number; dura: number } | null =
    null
  private observador: ResizeObserver
  private planta = false
  private luz: Luz = 'dia'
  private instalaciones: Instalaciones | null = null
  private quietos = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  readonly grupo = new THREE.Group()
  /** El lado más largo del bloque, en metros: la escala de distancias de la cámara, la luz y la bruma. */
  private get mayor() {
    return Math.max(this.relieve.ladoX, this.relieve.ladoZ)
  }

  constructor(
    contenedor: HTMLElement,
    private relieve: Relieve,
    texturas: TexturasTerreno,
    rajos: RajoTallado[] = [],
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
    this.controles.enableDamping = true
    this.controles.dampingFactor = 0.09
    this.controles.screenSpacePanning = false
    this.controles.minDistance = 260
    this.controles.maxDistance = 46_000
    this.controles.maxPolarAngle = (80 * Math.PI) / 180
    this.controles.zoomToCursor = true
    this.controles.addEventListener('change', () => {
      this.limitarObjetivo()
      this.ensuciar()
    })
    // si la persona mueve la cámara, el vuelo se corta
    this.controles.addEventListener('start', () => (this.vuelo = null))

    const mitad = Math.max(relieve.ladoX, relieve.ladoZ) * 0.62
    this.sol.castShadow = true
    this.sol.shadow.mapSize.set(4096, 4096)
    Object.assign(this.sol.shadow.camera, { left: -mitad, right: mitad, top: mitad, bottom: -mitad, near: 10, far: this.mayor * 3 })
    this.sol.shadow.bias = -0.0004
    this.sol.shadow.normalBias = 40
    // el sol está quieto: las sombras se calculan una vez por luz, no en cada cuadro
    this.sol.shadow.autoUpdate = false
    this.sol.shadow.needsUpdate = true
    this.escena.add(this.sol, this.sol.target, this.cielo, this.grupo)
    this.grupo.add(construirTerreno(relieve, texturas, rajos, this.render.capabilities.getMaxAnisotropy()))
    this.escena.add(this.boveda.malla)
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
    this.ajustar()
  }

  /** Suma las instalaciones; sus luces se encienden de noche y sus camiones andan mientras se los mira de cerca. */
  agregar(inst: Instalaciones) {
    inst.grupo.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    this.instalaciones = inst
    this.grupo.add(inst.grupo, inst.camiones.grupo)
    inst.encender(this.luz === 'noche')
    this.sol.shadow.needsUpdate = true
    this.ensuciar()
  }

  // ---------------------------------------------------------------- luz

  ponerLuz(luz: Luz) {
    this.luz = luz
    const a = LUCES[luz]
    const az = (a.sol.azimut * Math.PI) / 180
    const el = (a.sol.elevacion * Math.PI) / 180
    const d = this.mayor
    this.sol.color.set(a.sol.color)
    this.sol.intensity = a.sol.intensidad
    this.sol.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, -Math.cos(az) * Math.cos(el) * d)
    this.sol.target.position.set(0, 0, 0)
    this.cielo.color.set(a.cielo.arriba)
    this.cielo.groundColor.set(a.cielo.abajo)
    this.cielo.intensity = a.cielo.intensidad
    this.render.toneMappingExposure = a.exposicion
    this.ponerBruma()
    this.boveda.poner(a.bruma, a.cenit)
    this.instalaciones?.encender(luz === 'noche')
    this.sol.shadow.needsUpdate = true
    this.ensuciar()
  }

  /** La bruma de la distancia; desde arriba no va, que todo queda igual de lejos. */
  private ponerBruma() {
    const lejos = this.planta ? 10 : 1
    this.escena.fog = new THREE.Fog(LUCES[this.luz].bruma, this.mayor * 0.7 * lejos, this.mayor * 2.3 * lejos)
  }

  get luzActual() {
    return this.luz
  }

  // ---------------------------------------------------------------- cámara

  private limitarObjetivo() {
    const t = this.controles.target
    t.x = THREE.MathUtils.clamp(t.x, -this.relieve.ladoX / 2, this.relieve.ladoX / 2)
    t.z = THREE.MathUtils.clamp(t.z, -this.relieve.ladoZ / 2, this.relieve.ladoZ / 2)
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

  private tapadoDerecha = 0

  /** Cuántos píxeles tapa un panel a la derecha: el centro de la vista se corre a la mitad de lo que queda libre. */
  tapar(px: number) {
    this.tapadoDerecha = px
    this.encuadrar()
    this.ensuciar()
  }

  private encuadrar() {
    const { clientWidth: w, clientHeight: h } = this.lienzo
    if (this.tapadoDerecha > 0 && w > 0) this.camara.setViewOffset(w, h, this.tapadoDerecha / 2, 0, w, h)
    else this.camara.clearViewOffset()
    this.camara.updateProjectionMatrix()
  }

  /** Vuela a un punto: lo deja al centro, a una distancia que muestra el radio pedido. */
  volarA(x: number, z: number, radio: number, animar = true) {
    const objetivo = new THREE.Vector3(x, yEn(this.relieve, x, z), z)
    const actual = new THREE.Spherical().setFromVector3(this.camara.position.clone().sub(this.controles.target))
    const fov = (this.camara.fov * Math.PI) / 180
    const distancia = THREE.MathUtils.clamp((radio * 1.25) / Math.tan(fov / 2) / Math.min(1, this.camara.aspect), 900, 55_000)
    const hacia = new THREE.Spherical(distancia, this.planta ? POLAR_PLANTA : POLAR_3D, actual.theta)
    if (!animar) {
      this.controles.target.copy(objetivo)
      this.camara.position.copy(objetivo).add(new THREE.Vector3().setFromSpherical(hacia))
      this.controles.update()
      this.ensuciar()
      return
    }
    this.vuelo = { desde: actual, hacia, t0: this.controles.target.clone(), t1: objetivo, inicio: performance.now(), dura: 1300 }
    this.ensuciar()
  }

  /** Más lejos si la pantalla es angosta. */
  private distanciaGeneral() {
    const aspecto = this.camara.aspect || 1.5
    // desde arriba, el encuadre entero
    if (this.planta) return this.mayor * (aspecto < 1 ? 1.72 : Math.max(1, 1.6 / aspecto))
    return this.mayor * DISTANCIA_GENERAL * (aspecto < 1 ? 0.8 : Math.max(1, 1.45 / aspecto))
  }

  /** En planta, el lado largo del encuadre (norte a sur) va a lo largo de la pantalla. */
  private azimutGeneral() {
    if (!this.planta) return AZIMUT_INICIAL
    return this.camara.aspect < 1 ? 0 : Math.PI / 2
  }

  /** Cuánto giró la cámara: 0 mira hacia el norte. */
  get azimut() {
    return this.controles.getAzimuthalAngle()
  }

  private objetivoGeneral() {
    const { x, z } = this.planta ? { x: 0, z: 0 } : this.camara.aspect < 1 ? CENTRO_ANGOSTO : CENTRO_GENERAL
    return new THREE.Vector3(x, yEn(this.relieve, x, z), z)
  }

  /** Todo el distrito. */
  vistaGeneral(animar = true) {
    if (!animar) {
      const s = new THREE.Spherical(this.distanciaGeneral(), this.planta ? POLAR_PLANTA : POLAR_GENERAL, this.azimutGeneral())
      this.controles.target.copy(this.objetivoGeneral())
      this.camara.position.copy(this.controles.target).add(new THREE.Vector3().setFromSpherical(s))
      this.controles.update()
      this.ensuciar()
      return
    }
    const actual = new THREE.Spherical().setFromVector3(this.camara.position.clone().sub(this.controles.target))
    this.vuelo = {
      desde: actual,
      hacia: new THREE.Spherical(this.distanciaGeneral(), this.planta ? POLAR_PLANTA : POLAR_GENERAL, this.azimutGeneral()),
      t0: this.controles.target.clone(),
      t1: this.objetivoGeneral(),
      inicio: performance.now(),
      dura: 1300,
    }
    this.ensuciar()
  }

  /** Mirar desde arriba (como un plano) o en perspectiva. */
  verDesdeArriba(planta: boolean) {
    if (planta === this.planta) return
    this.planta = planta
    this.controles.maxPolarAngle = planta ? 0.0002 : (80 * Math.PI) / 180
    this.ponerBruma()
    // desde lejos se está mirando el distrito entero: se vuelve a encuadrar entero
    if (this.controles.getDistance() > 14_000) return this.vistaGeneral()
    const actual = new THREE.Spherical().setFromVector3(this.camara.position.clone().sub(this.controles.target))
    this.vuelo = {
      desde: actual,
      hacia: new THREE.Spherical(actual.radius * (planta ? 1.2 : 0.85), planta ? POLAR_PLANTA : POLAR_3D, actual.theta),
      t0: this.controles.target.clone(),
      t1: this.controles.target.clone(),
      inicio: performance.now(),
      dura: 900,
    }
    this.ensuciar()
  }

  private avanzarVuelo(ahora: number) {
    const v = this.vuelo
    if (!v) return false
    const t = Math.min(1, (ahora - v.inicio) / v.dura)
    const k = suavizar(t)
    let dTheta = v.hacia.theta - v.desde.theta
    if (dTheta > Math.PI) dTheta -= 2 * Math.PI
    if (dTheta < -Math.PI) dTheta += 2 * Math.PI
    // al alejarse y acercarse, el radio va por su logaritmo: el vuelo se siente parejo
    const radio = Math.exp(Math.log(v.desde.radius) + (Math.log(v.hacia.radius) - Math.log(v.desde.radius)) * k)
    const s = new THREE.Spherical(radio, v.desde.phi + (v.hacia.phi - v.desde.phi) * k, v.desde.theta + dTheta * k)
    this.controles.target.lerpVectors(v.t0, v.t1, k)
    this.camara.position.copy(this.controles.target).add(new THREE.Vector3().setFromSpherical(s))
    this.camara.lookAt(this.controles.target)
    if (t >= 1) this.vuelo = null
    return true
  }

  // ---------------------------------------------------------------- el sector elegido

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
    this.anillo = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
      }),
    )
    this.anillo.renderOrder = 2
    this.grupo.add(this.anillo)
    this.ensuciar()
  }

  // ---------------------------------------------------------------- etiquetas

  ponerAnclas(anclas: Ancla[]) {
    this.anclas = anclas
    this.ensuciar()
  }

  alDibujar(oyente: (p: EnPantalla[]) => void) {
    this.oyentes.add(oyente)
    this.ensuciar()
    return () => {
      this.oyentes.delete(oyente)
    }
  }

  /** ¿Hay cerro entre la cámara y el punto? Se recorre el rayo sobre la grilla de alturas. */
  private tapado(p: THREE.Vector3) {
    const c = this.camara.position
    for (let k = 1; k < 40; k++) {
      const t = k / 40
      const x = p.x + (c.x - p.x) * t
      const z = p.z + (c.z - p.z) * t
      if (Math.abs(x) > this.relieve.ladoX / 2 || Math.abs(z) > this.relieve.ladoZ / 2) break
      const y = p.y + (c.y - p.y) * t
      if (yEn(this.relieve, x, z) > y + 8) return true
    }
    return false
  }

  private avisar() {
    if (!this.oyentes.size) return
    const { clientWidth: w, clientHeight: h } = this.lienzo
    const v = new THREE.Vector3()
    const ojo = new THREE.Vector3()
    const lista = this.anclas.map((a): EnPantalla => {
      v.set(a.x, a.y ?? yEn(this.relieve, a.x, a.z) + (a.alto ?? 0), a.z)
      const distancia = v.distanceTo(this.camara.position)
      const tapado = this.tapado(a.ojo === undefined ? v : ojo.set(a.x, Math.max(v.y, a.ojo), a.z))
      v.project(this.camara)
      const visible = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && !tapado
      return { id: a.id, x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, visible, distancia }
    })
    this.oyentes.forEach((o) => o(lista))
  }

  // ---------------------------------------------------------------- dibujo

  /** Los camiones andan solo si hay para qué: la escena a la vista, la cámara cerca y sin pedido de menos movimiento. */
  private andan() {
    return !!this.instalaciones && !this.quietos && this.aLaVista && this.controles.getDistance() < DISTANCIA_CAMIONES
  }

  pedir() {
    if (this.pendiente) return
    this.pendiente = requestAnimationFrame((ahora) => {
      this.pendiente = 0
      const volando = this.avanzarVuelo(performance.now())
      const moviendo = this.controles.update()
      const andan = this.andan()
      // si lo único que se mueve son los camiones, basta con unos 30 cuadros por segundo
      if (andan && !volando && !moviendo && !this.sucia && ahora - this.ultimo < 30) return this.pedir()
      if (andan) {
        this.medirRitmo(ahora - this.ultimo)
        this.reloj += Math.min(0.1, (ahora - this.ultimo) / 1000)
        this.instalaciones!.camiones.mover(this.reloj)
      }
      this.ultimo = ahora
      this.sucia = false
      this.render.render(this.escena, this.camara)
      this.avisar()
      if (volando || moviendo || andan) this.pedir()
    })
  }

  /** Si el equipo no alcanza a dibujar unos 12 cuadros por segundo, los camiones se detienen: vale más que la página responda. */
  private medirRitmo(ms: number) {
    // un corte largo (otra pestaña, la primera carga) no cuenta
    if (ms > 1500) return
    this.lentos = ms > 85 ? this.lentos + 1 : Math.max(0, this.lentos - 1)
    if (this.lentos >= 8) this.quietos = true
  }

  /** Algo cambió: dibujar el próximo cuadro aunque los camiones no lo pidan. */
  private ensuciar() {
    this.sucia = true
    this.pedir()
  }

  liberar() {
    this.observador.disconnect()
    this.mirador.disconnect()
    cancelAnimationFrame(this.pendiente)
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
    this.render.dispose()
    this.lienzo.remove()
  }
}
