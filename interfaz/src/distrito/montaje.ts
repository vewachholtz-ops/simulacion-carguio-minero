// Los equipos puestos en la mina. De lejos cada unidad se dibuja tosca (el volumen que se ve en la foto); al acercarse se arma
// la detallada, de a un equipo por cuadro para no trabar, y se cambia una por otra. También sabe qué equipo hay bajo el cursor.
import * as THREE from 'three'
import type { Equipo } from './demo'
import { construirEquipo, EXCAVACION, LARGO_ZANJA, type Modelo } from './equipos'
import { interior } from './equipos/nave'
import { Obra } from './equipos/obra'
import { caja, celdas, cilindro, EQUIPOS_MOVILES, espesador, fundir, MAT, nave } from './piezas'
import type { Relieve } from './relieve'
import type { Hoyo } from './terreno'
import { type EnUnidad, matrizDe, pisoDe, tamanoDe, tipoDe, type Unidad } from './unidades'

export interface EquipoPuesto {
  codigo: string
  sector: string
  tipo: string
  equipo: Equipo
  /** De su lugar a la escena. */
  matriz: THREE.Matrix4
  giro: number
  /** Su caja, en sus propias medidas: centro y tamaño. */
  centro: THREE.Vector3
  tamano: THREE.Vector3
  /** Sobre qué punto de la escena va su etiqueta. */
  ancla: THREE.Vector3
  modelo?: Modelo
}

interface Montada {
  u: Unidad
  y: number
  centro: THREE.Vector3
  /** A qué distancia de la cámara pasa a la versión detallada. */
  alcance: number
  tosca: THREE.Object3D
  fina: THREE.Group | null
  faltan: EnUnidad[]
  modelos: { modelo: Modelo; anda: boolean }[]
  /** Las filas de pilares de sus edificios, con las mallas que se esconden si tapan la vista. */
  filas: { z: number; aLocal: THREE.Matrix4; mallas: THREE.Mesh[]; escondida: boolean }[]
  deCerca: boolean
}

/** Lo escondido no se dibuja, pero sigue dando sombra: al girar la cámara, el suelo no cambia. */
const ESCONDIDO = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })

export class Montaje {
  readonly grupo = new THREE.Group()
  readonly equipos = new Map<string, EquipoPuesto>()
  private montadas: Montada[]
  private deUnidad = new Map<string, Montada>()

  constructor(
    lista: Unidad[],
    r: Relieve,
    demo: Map<string, Equipo>,
    /** Los equipos con aviso, y las palas a las que ya van los camiones de una ruta. */
    private avisos: Set<string>,
    private conRuta: Set<string>,
    /** La altura del agua de la laguna, para lo que flota. */
    agua: number,
  ) {
    this.grupo.name = 'equipos'
    this.montadas = lista.map((u) => {
      const tipo = tipoDe(u.equipos[0])
      const y = u.y ?? (tipo === 'BA' ? agua : pisoDe(r, u))
      const [w, d] = u.suelo
      const m: Montada = {
        u,
        y,
        centro: new THREE.Vector3(u.x, y + 8, u.z),
        alcance: THREE.MathUtils.clamp(Math.max(w, d) * u.escala * 13, 1000, 2600),
        tosca: tosca(u, matrizDe(u, y)),
        fina: null,
        faltan: [],
        modelos: [],
        filas: [],
        deCerca: false,
      }
      this.grupo.add(m.tosca)
      for (const e of u.equipos) {
        const equipo = demo.get(e.codigo)
        if (!equipo) continue
        const [ew, eh, ed] = u.nave && u.equipos.length === 1 ? [u.nave.w, u.nave.h, u.nave.d] : tamanoDe(e)
        const matriz = matrizDe(u, y, e)
        this.deUnidad.set(e.codigo, m)
        this.equipos.set(e.codigo, {
          codigo: e.codigo,
          sector: equipo.sector,
          tipo: tipoDe(e),
          equipo,
          matriz,
          giro: u.giro + ((e.giro ?? 0) * Math.PI) / 180,
          centro: new THREE.Vector3(0, eh / 2, 0),
          tamano: new THREE.Vector3(ew, eh, ed),
          ancla: new THREE.Vector3(0, Math.min(eh, 26) + 3, 0).applyMatrix4(matriz),
        })
      }
      return m
    })
  }

  /** Arma un equipo de una unidad y lo deja en su lugar. */
  private armar(m: Montada, e: EnUnidad) {
    const puesto = this.equipos.get(e.codigo)
    const estado = puesto?.equipo.estado ?? 'operativo'
    const modelo = construirEquipo({ ...e, estado, aviso: this.avisos.has(e.codigo), conCamion: !this.conRuta.has(e.codigo) })
    const g = new THREE.Group()
    g.matrixAutoUpdate = false
    g.matrix.copy(puesto?.matriz ?? matrizDe(m.u, m.y, e))
    g.add(modelo.grupo)
    m.fina!.add(g)
    m.modelos.push({ modelo, anda: estado === 'operativo' })
    if (!puesto) return
    puesto.modelo = modelo
    const c = modelo.caja
    puesto.tamano.set(c.w, c.h, c.d)
    puesto.centro.set(c.x ?? 0, c.y ?? c.h / 2, c.z ?? 0)
    puesto.ancla.set(c.x ?? 0, puesto.centro.y + c.h / 2 + 1.5, c.z ?? 0).applyMatrix4(puesto.matriz)
  }

  private empezar(m: Montada) {
    m.fina = new THREE.Group()
    m.faltan = [...m.u.equipos]
    if (m.u.nave) {
      const o = new Obra()
      const filas = interior(o, m.u.nave)
      const g = o.listo('nave')
      g.add(...filas)
      g.matrixAutoUpdate = false
      g.matrix.copy(matrizDe(m.u, m.y))
      m.fina.add(g)
    }
  }

  private mostrar(m: Montada, deCerca: boolean) {
    if (m.deCerca === deCerca) return false
    m.deCerca = deCerca
    m.tosca.visible = !deCerca
    if (deCerca) this.grupo.add(m.fina!)
    else this.grupo.remove(m.fina!)
    if (deCerca && !m.filas.length) {
      m.fina!.updateMatrixWorld(true)
      m.fina!.traverse((fila) => {
        if (fila.userData.fila === undefined) return
        const mallas: THREE.Mesh[] = []
        fila.traverse((x) => x instanceof THREE.Mesh && mallas.push(x))
        m.filas.push({ z: fila.userData.fila, aLocal: fila.matrixWorld.clone().invert(), mallas, escondida: false })
      })
    }
    return true
  }

  /** Los pilares que quedan entre la cámara y lo que se mira se esconden: el edificio se abre por ese costado. */
  private despejar(m: Montada, ojo: THREE.Vector3, mira: THREE.Vector3) {
    const p = new THREE.Vector3()
    for (const f of m.filas) {
      const lado = (q: THREE.Vector3) => p.copy(q).applyMatrix4(f.aLocal).z - f.z
      const tapa = lado(ojo) * lado(mira) < 0
      if (tapa === f.escondida) continue
      f.escondida = tapa
      for (const x of f.mallas) {
        x.userData.material ??= x.material
        x.material = tapa ? ESCONDIDO : x.userData.material
      }
    }
  }

  /** Se llama en cada cuadro: cambia lo que toque según dónde está la cámara y qué mira. Dice si algo cambió y si queda por armar. */
  acercar(ojo: THREE.Vector3, mira: THREE.Vector3): { cambio: boolean; pendiente: boolean } {
    let cambio = false
    let pendiente = false
    for (const m of this.montadas) {
      const d = m.centro.distanceTo(ojo)
      if (d > m.alcance * (m.deCerca ? 1.25 : 1)) {
        cambio = this.mostrar(m, false) || cambio
        continue
      }
      if (!m.fina) this.empezar(m)
      if (m.faltan.length) {
        // uno por cuadro, y uno solo entre todas las unidades
        if (!pendiente) this.armar(m, m.faltan.shift()!)
        pendiente = true
        if (m.faltan.length) continue
      }
      cambio = this.mostrar(m, true) || cambio
      if (m.filas.length) this.despejar(m, ojo, mira)
    }
    return { cambio, pendiente }
  }

  /** Arma ya la unidad de un equipo, para volar hacia él. */
  detallar(codigo: string): EquipoPuesto | null {
    const m = this.deUnidad.get(codigo)
    if (!m) return null
    if (!m.fina) this.empezar(m)
    while (m.faltan.length) this.armar(m, m.faltan.shift()!)
    this.mostrar(m, true)
    return this.equipos.get(codigo) ?? null
  }

  /** Mueve los equipos que están a la vista; los detenidos o en mantención se quedan quietos. */
  animar(t: number, ojo: THREE.Vector3) {
    for (const m of this.montadas) {
      if (!m.deCerca || m.centro.distanceTo(ojo) > 1700) continue
      for (const { modelo, anda } of m.modelos) if (anda) modelo.animar?.(t)
    }
  }

  /** Las excavaciones de los chancadores que se ven abiertos. */
  hoyos(): Hoyo[] {
    return this.montadas.flatMap((m) => {
      if (!m.deCerca || tipoDe(m.u.equipos[0]) !== 'CH') return []
      const [c, s] = [Math.cos(m.u.giro), Math.sin(m.u.giro)]
      return EXCAVACION.map((h) => ({ x: m.u.x + h.x * c + h.z * s, z: m.u.z - h.x * s + h.z * c, mx: h.mx, mz: h.mz, giro: m.u.giro }))
    })
  }

  /** El equipo que toca un rayo, si hay uno: el más cercano. */
  tocado(rayo: THREE.Ray, hasta: number): EquipoPuesto | null {
    const inversa = new THREE.Matrix4()
    const local = new THREE.Ray()
    const caja = new THREE.Box3()
    const p = new THREE.Vector3()
    let mejor: EquipoPuesto | null = null
    let d = hasta
    for (const e of this.equipos.values()) {
      local.copy(rayo).applyMatrix4(inversa.copy(e.matriz).invert())
      caja.setFromCenterAndSize(e.centro, e.tamano)
      if (!local.intersectBox(caja, p)) continue
      const q = p.applyMatrix4(e.matriz).distanceTo(rayo.origin)
      // un equipo adentro de otro más grande gana: se toca lo más específico
      const chico = e.tamano.x * e.tamano.z
      if (q < d - 4 || (Math.abs(q - d) <= 4 && mejor && chico < mejor.tamano.x * mejor.tamano.z)) {
        mejor = e
        d = Math.min(d, q)
      }
    }
    return mejor
  }
}

/** La versión lejana de una unidad, ya en su lugar. */
function tosca(u: Unidad, matriz: THREE.Matrix4): THREE.Object3D {
  const g = new THREE.Group()
  const e = u.equipos[0]
  const tipo = tipoDe(e)
  const [w, h, d] = tamanoDe(e)
  if (u.nave) g.add(nave(u.nave))
  else if (EQUIPOS_MOVILES[tipo]) g.add(EQUIPOS_MOVILES[tipo]!())
  else
    switch (tipo) {
      case 'ES':
      case 'ER':
        g.add(espesador(e.radio ?? 61, 0))
        break
      case 'FL': {
        const [filas, cuantas, r] = e.celdas ?? [2, 8, 6.2]
        for (let f = 0; f < filas; f++) {
          const fila = celdas(cuantas, r, r * 2 + 2.4)
          fila.position.z = (f - (filas - 1) / 2) * (r * 2 + 7)
          g.add(fila)
        }
        g.add(caja(cuantas * (r * 2 + 2.4) + 20, 9, filas * (r * 2 + 7) + 8, MAT.patio, 0, -8.7, 0))
        break
      }
      case 'CO':
        for (let k = 0; k < 4; k++) g.add(cilindro(2.6, 14, MAT.tanque, -14 + k * 9.4, 0, 0, 16))
        g.add(cilindro(2.3, 14, MAT.verdeMaquina, -27.5, 0, 1, 16), caja(60, 9, 24, MAT.patio, -4, -8.8, 1))
        break
      case 'CH': {
        // la losa de los camiones, la sala de control, el pórtico, la excavación (oscura) y la torre de la correa
        g.add(caja(100, 9, 62, MAT.ripio, 0, -8.8, -41), caja(64, 0.4, 52, MAT.patio, 0, 0.1, 16), caja(12.8, 0.4, LARGO_ZANJA - 42, MAT.patio, 0, 0.1, (LARGO_ZANJA + 42) / 2))
        g.add(caja(34, 1.4, 10, MAT.hormigon, 0, 0, -5), caja(10, 5, 9, MAT.techoBlanco, -25, 5, -5), caja(38, 1.6, 3, MAT.amarilloMaquina, 0, 24, -1), caja(1, 24, 4, MAT.amarilloMaquina, -18, 0, -1), caja(1, 24, 4, MAT.amarilloMaquina, 17.4, 0, -1))
        g.add(caja(15, 17, 13, MAT.techoAzul, 0, 0, LARGO_ZANJA + 9))
        break
      }
      case 'CV': {
        const sube = e.tramo?.[1] ?? 0
        const c = new THREE.Group()
        c.add(caja(w, 3.4, 4.4, MAT.galeria, 0, -1.7, 0), caja(w, 0.7, 5.2, MAT.aceroOscuro, 0, -2.4, 0))
        c.position.y = 9
        c.rotation.z = Math.atan2(sube, w)
        g.add(c)
        for (const x of [-40, 0, 40]) g.add(caja(1, 16, 1, MAT.acero, x, -8, 1.8), caja(1, 16, 1, MAT.acero, x, -8, -1.8))
        break
      }
      case 'SX':
        g.add(caja(120, 3.6, 21, MAT.hormigon, 6, 0, 0), caja(118, 0.3, 19.6, MAT.techoBlanco, 6, 3.6, 0), caja(6, 5, 20, MAT.cremaMaquina, -58, 0, 0))
        break
      case 'EW':
        g.add(nave({ w: 430, d: 46, h: 15, techo: 'techoArena' }))
        break
      case 'RC':
        g.add(nave({ w: 92, d: 60, h: 13, techo: 'techoGris', muro: 'muroOscuro', aguas: 2 }))
        break
      case 'RI':
        g.add(caja(86, 0.3, 64, MAT.pilaMojada, 0, 0, 0), caja(94, 1, 1, MAT.aguaMaquina, 0, 0.2, 35))
        break
      case 'AP':
        g.add(caja(132, 1.4, 7, MAT.amarilloMaquina, 0, 9, 0), caja(132, 1, 7, MAT.amarilloMaquina, 0, 14, 0), caja(7, 6, 8, MAT.naranja, 0, 14, 0))
        for (const x of [-58, -29, 0, 29, 58]) g.add(caja(5, 9, 12, MAT.aceroOscuro, x, 0, 0))
        break
      case 'PS':
        g.add(caja(98, 8, 96, MAT.tierra, 0, -6, 0), caja(86, 0.3, 84, MAT.solucionRica, 0, 2, 0))
        break
      case 'BA':
        g.add(caja(27, 2.4, 14, MAT.naranja, 0, 0, 0), caja(4, 3, 3.4, MAT.blanco, -10, 2.4, 4))
        break
      case 'PT':
        g.add(cilindro(4.4, 8, MAT.azulClaro, -16, 0, -5, 22), cilindro(4.4, 8, MAT.azulClaro, -5, 0, -5, 22), caja(14, 5, 4, MAT.blanco, 11, 0, -3))
        break
      case 'CB': {
        // el pórtico, la torre y la pluma sobre el barco
        for (const x of [-5, 5]) for (const z of [-4, 4]) g.add(caja(1.2, 14, 1.2, MAT.amarilloMaquina, x, 0, z))
        g.add(caja(9.4, 1, 9, MAT.amarilloMaquina, 0, 13.8, 0), caja(7, 4, 6.4, MAT.blanco, 0, 16, 3.4), caja(3, 14, 3, MAT.amarilloMaquina, 0, 18, 2.6), caja(3, 2.4, 36, MAT.amarilloMaquina, 0, 19, -16), caja(2.6, 10, 2.6, MAT.grisMaquina, 0, 11, -35))
        const c = new THREE.Group()
        c.add(...g.children)
        c.applyMatrix4(matrizDe({ ...u, x: 0, z: 0, giro: 0, escala: 1 }, 0, e))
        g.add(c)
        break
      }
      default:
        g.add(caja(w * 0.7, h * 0.6, d * 0.6, MAT.techoGris, 0, 0, 0))
    }
  g.applyMatrix4(matriz)
  const f = fundir(g)
  for (const m of f.children as THREE.Mesh[]) {
    m.castShadow = true
    m.receiveShadow = true
  }
  return f
}
