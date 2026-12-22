// Un taller para armar equipos con miles de piezas chicas sin crear miles de mallas: cada pieza se escribe directo en el
// lote de su material y al final sale una sola malla por material. Medidas en metros; y hacia arriba, el suelo en 0.
import * as THREE from 'three'
import { MAT, type NombreMaterial } from '../piezas'

export type V3 = [x: number, y: number, z: number]
export type Mat = THREE.Material | NombreMaterial
type Eje = 'x' | 'y' | 'z'

interface Lote {
  p: number[]
  n: number[]
  u: number[]
}
interface Pieza {
  p: ArrayLike<number>
  n: ArrayLike<number>
  u: ArrayLike<number>
}

const deGeometria = (g: THREE.BufferGeometry): Pieza => {
  const s = g.index ? g.toNonIndexed() : g
  return { p: s.getAttribute('position').array, n: s.getAttribute('normal').array, u: s.getAttribute('uv').array }
}

let cubo: Pieza | null = null
const cilindros = new Map<string, Pieza>()
/** Un cilindro (o cono trunco) de radio y alto 1, con la base en el origen. */
function cilindroBase(lados: number, razon: number, abierto: boolean) {
  const clave = `${lados}|${razon.toFixed(3)}|${abierto}`
  let c = cilindros.get(clave)
  if (!c) {
    const g = new THREE.CylinderGeometry(razon, 1, 1, lados, 1, abierto)
    g.translate(0, 0.5, 0)
    cilindros.set(clave, (c = deGeometria(g)))
  }
  return c
}

const v = new THREE.Vector3()
const EJES: Record<Eje, THREE.Quaternion> = {
  x: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2),
  y: new THREE.Quaternion(),
  z: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2),
}
const ARRIBA = new THREE.Vector3(0, 1, 0)
const grados = (g: number) => (g * Math.PI) / 180

export interface Lugar {
  x?: number
  y?: number
  z?: number
  /** Giros en grados: `giro` alrededor de la vertical, y después `rx` y `rz`. */
  giro?: number
  rx?: number
  rz?: number
}

export class Obra {
  private lotes = new Map<THREE.Material, Lote>()
  private m = new THREE.Matrix4()

  /** Lo que se arme dentro de `f` va corrido y girado. */
  en({ x = 0, y = 0, z = 0, giro = 0, rx = 0, rz = 0 }: Lugar, f: () => void) {
    const antes = this.m.clone()
    this.m.multiply(new THREE.Matrix4().compose(v.set(x, y, z).clone(), new THREE.Quaternion().setFromEuler(new THREE.Euler(grados(rx), grados(giro), grados(rz), 'YXZ')), new THREE.Vector3(1, 1, 1)))
    f()
    this.m.copy(antes)
    return this
  }

  private lote(mat: Mat) {
    const m = typeof mat === 'string' ? MAT[mat] : mat
    let l = this.lotes.get(m)
    if (!l) this.lotes.set(m, (l = { p: [], n: [], u: [] }))
    return { l, paso: (m.userData.paso as number | undefined) ?? 8 }
  }

  private sumar(mat: Mat, g: Pieza, local: THREE.Matrix4, uv: (i: number) => [number, number]) {
    const { l } = this.lote(mat)
    const m = new THREE.Matrix4().multiplyMatrices(this.m, local)
    const nm = new THREE.Matrix3().getNormalMatrix(m)
    for (let i = 0; i < g.p.length / 3; i++) {
      v.set(g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]).applyMatrix4(m)
      l.p.push(v.x, v.y, v.z)
      v.set(g.n[i * 3], g.n[i * 3 + 1], g.n[i * 3 + 2]).applyMatrix3(nm).normalize()
      l.n.push(v.x, v.y, v.z)
      l.u.push(...uv(i))
    }
  }

  private cuboEn(mat: Mat, w: number, h: number, d: number, local: THREE.Matrix4) {
    cubo ??= deGeometria(new THREE.BoxGeometry(1, 1, 1))
    const { paso } = this.lote(mat)
    const lados = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]
    const c = cubo
    this.sumar(mat, c, local, (i) => {
      const [a, b] = lados[Math.floor(i / 6)]
      return [(c.u[i * 2] * a) / paso, (c.u[i * 2 + 1] * b) / paso]
    })
  }

  /** Una caja apoyada en `y`, centrada en `x` y `z`. */
  caja(mat: Mat, w: number, h: number, d: number, x = 0, y = 0, z = 0, giro = 0) {
    this.cuboEn(mat, w, h, d, new THREE.Matrix4().compose(new THREE.Vector3(x, y + h / 2, z), new THREE.Quaternion().setFromAxisAngle(ARRIBA, grados(giro)), new THREE.Vector3(w, h, d)))
    return this
  }

  /** Una barra de sección rectangular entre dos puntos. */
  barra(mat: Mat, a: V3, b: V3, ancho = 0.3, alto = ancho) {
    const A = new THREE.Vector3(...a)
    const B = new THREE.Vector3(...b)
    const largo = A.distanceTo(B)
    if (largo < 1e-4) return this
    const dir = B.clone().sub(A).normalize()
    // el ancho queda horizontal
    const lado = Math.abs(dir.y) > 0.999 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3().crossVectors(ARRIBA, dir).normalize()
    const sube = new THREE.Vector3().crossVectors(dir, lado)
    const m = new THREE.Matrix4().makeBasis(dir, sube, lado.clone().negate()).setPosition(A.add(B).multiplyScalar(0.5))
    this.cuboEn(mat, largo, alto, ancho, m.scale(new THREE.Vector3(largo, alto, ancho)))
    return this
  }

  /** Un cilindro (o cono, con `r2` arriba). Con eje y, apoyado en `y`; con eje x o z, centrado. */
  cil(mat: Mat, r: number, h: number, x = 0, y = 0, z = 0, { r2 = r, eje = 'y' as Eje, lados = 16, abierto = false } = {}) {
    const g = cilindroBase(lados, r ? r2 / r : 1, abierto)
    const q = EJES[eje]
    const base = eje === 'y' ? new THREE.Vector3(x, y, z) : new THREE.Vector3(x, y, z).addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(q), -h / 2)
    const { paso } = this.lote(mat)
    // en las tapas la textura va plana; en el manto, enrollada
    this.sumar(mat, g, new THREE.Matrix4().compose(base, q, new THREE.Vector3(r, h, r)), (i) =>
      Math.abs(g.n[i * 3 + 1]) > 0.99 ? [(g.p[i * 3] * r) / paso, (g.p[i * 3 + 2] * r) / paso] : [(g.u[i * 2] * 2 * Math.PI * r) / paso, (g.u[i * 2 + 1] * h) / paso],
    )
    return this
  }

  /** Un tubo entre dos puntos. */
  tubo(mat: Mat, a: V3, b: V3, r: number, lados = 10, r2 = r) {
    const A = new THREE.Vector3(...a)
    const d = new THREE.Vector3(...b).sub(A)
    const h = d.length()
    if (h < 1e-4) return this
    const g = cilindroBase(lados, r2 / r, false)
    const { paso } = this.lote(mat)
    this.sumar(mat, g, new THREE.Matrix4().compose(A, new THREE.Quaternion().setFromUnitVectors(ARRIBA, d.normalize()), new THREE.Vector3(r, h, r)), (i) => [(g.u[i * 2] * 2 * Math.PI * r) / paso, (g.u[i * 2 + 1] * h) / paso])
    return this
  }

  /** Una cañería por varios puntos, con sus codos y una brida en cada unión. */
  cano(mat: Mat, puntos: V3[], r: number, bridas = true) {
    for (let i = 0; i + 1 < puntos.length; i++) {
      const [a, b] = [puntos[i], puntos[i + 1]]
      this.tubo(mat, a, b, r, 12)
      if (i > 0) this.bola(mat, r * 1.02, ...a)
      const largo = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
      if (!bridas || largo < r * 6) continue
      for (const t of [(r * 2) / largo, 1 - (r * 2) / largo]) {
        const en = (s: number): V3 => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s]
        this.tubo('aceroOscuro', en(t - (r * 0.18) / largo), en(t + (r * 0.18) / largo), r * 1.4, 12)
      }
    }
    return this
  }

  bola(mat: Mat, r: number, x: number, y: number, z: number, achatada = 1) {
    let g = cilindros.get('bola')
    if (!g) cilindros.set('bola', (g = deGeometria(new THREE.SphereGeometry(1, 14, 10))))
    const p = g
    this.sumar(mat, p, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(r, r * achatada, r)), (i) => [p.u[i * 2], p.u[i * 2 + 1]])
    return this
  }

  /** Un aro de sección redonda. */
  aro(mat: Mat, R: number, r: number, x = 0, y = 0, z = 0, { eje = 'y' as Eje, seg = 48, lados = 8 } = {}) {
    const g = deGeometria(new THREE.TorusGeometry(R, r, lados, seg))
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(eje === 'x' ? 1 : 0, eje === 'y' ? 1 : 0, eje === 'z' ? 1 : 0))
    this.sumar(mat, g, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1)), (i) => [g.u[i * 2], g.u[i * 2 + 1]])
    return this
  }

  /**
   * Un cuerpo de revolución: el perfil (radio, altura) girado alrededor del eje. Con `arco` menor que 360 queda un corte,
   * y si el perfil es cerrado, `corte` pinta sus dos caras.
   */
  torno(mat: Mat, perfil: [r: number, y: number][], x = 0, y = 0, z = 0, { lados = 40, desde = 0, arco = 360, corte = null as Mat | null, eje = 'y' as Eje, afuera = 1 } = {}) {
    const { l, paso } = this.lote(mat)
    const base = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), EJES[eje], new THREE.Vector3(1, 1, 1))
    const m = new THREE.Matrix4().multiplyMatrices(this.m, base)
    const nm = new THREE.Matrix3().getNormalMatrix(m)
    const n = Math.max(3, Math.round((lados * arco) / 360))
    const poner = (r: number, h: number, a: number, nr: number, ny: number, s: number) => {
      v.set(Math.sin(a) * r, h, Math.cos(a) * r).applyMatrix4(m)
      l.p.push(v.x, v.y, v.z)
      v.set(Math.sin(a) * nr, ny, Math.cos(a) * nr).applyMatrix3(nm).normalize()
      l.n.push(v.x, v.y, v.z)
      l.u.push((a * Math.max(r, 0.5)) / paso, s / paso)
    }
    let s = 0
    for (let i = 0; i + 1 < perfil.length; i++) {
      const [r0, h0] = perfil[i]
      const [r1, h1] = perfil[i + 1]
      const largo = Math.hypot(r1 - r0, h1 - h0) || 1
      const nr = ((h1 - h0) / largo) * afuera
      const ny = (-(r1 - r0) / largo) * afuera
      for (let k = 0; k < n; k++) {
        const a = grados(desde + (arco * k) / n)
        const b = grados(desde + (arco * (k + 1)) / n)
        const orden: [number, number, number, number][] = [[r0, h0, a, s], [r0, h0, b, s], [r1, h1, b, s + largo], [r0, h0, a, s], [r1, h1, b, s + largo], [r1, h1, a, s + largo]]
        for (const [r, h, ang, t] of afuera > 0 ? orden : orden.reverse()) poner(r, h, ang, nr, ny, t)
      }
      s += largo
    }
    if (corte && arco < 360) {
      const contorno = perfil.map(([r, h]) => new THREE.Vector2(r, h))
      const tris = THREE.ShapeUtils.triangulateShape(contorno, [])
      const mc = new THREE.Matrix4()
      for (const [ang, lado] of [[desde, -1], [desde + arco, 1]] as const) {
        const a = grados(ang)
        const { l: lc } = this.lote(corte)
        mc.copy(m)
        const normal = new THREE.Vector3(Math.cos(a) * lado, 0, -Math.sin(a) * lado).applyMatrix3(nm).normalize()
        for (const t of tris)
          for (const q of [t[0], t[1], t[2], t[0], t[2], t[1]]) {
            v.set(Math.sin(a) * contorno[q].x, contorno[q].y, Math.cos(a) * contorno[q].x).applyMatrix4(mc)
            lc.p.push(v.x, v.y, v.z)
            lc.n.push(normal.x, normal.y, normal.z)
            lc.u.push(contorno[q].x / 4, contorno[q].y / 4)
          }
      }
    }
    return this
  }

  /** Un perfil (x, y) extruido a lo ancho, de z0 a z1. */
  prisma(mat: Mat, perfil: [x: number, y: number][], z0: number, z1: number) {
    const pts = perfil.map(([x, y]) => new THREE.Vector2(x, y))
    if (THREE.ShapeUtils.area(pts) < 0) pts.reverse()
    const tris = THREE.ShapeUtils.triangulateShape(pts, [])
    for (const t of tris) {
      this.cara(mat, t.map((i): V3 => [pts[i].x, pts[i].y, z1]))
      this.cara(mat, [...t].reverse().map((i): V3 => [pts[i].x, pts[i].y, z0]))
    }
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length]
      this.cara(mat, [[a.x, a.y, z0], [b.x, b.y, z0], [b.x, b.y, z1], [a.x, a.y, z1]])
    })
    return this
  }

  /** Una cara plana (convexa); con `doble`, se ve por los dos lados. */
  cara(mat: Mat, puntos: V3[], doble = false) {
    const { l, paso } = this.lote(mat)
    const P = puntos.map((p) => new THREE.Vector3(...p).applyMatrix4(this.m))
    const normal = P[1].clone().sub(P[0]).cross(P[2].clone().sub(P[0]))
    if (normal.lengthSq() < 1e-12) return this
    normal.normalize()
    const eu = P[1].clone().sub(P[0]).normalize()
    const ew = normal.clone().cross(eu)
    const poner = (q: THREE.Vector3, s: number) => {
      l.p.push(q.x, q.y, q.z)
      l.n.push(normal.x * s, normal.y * s, normal.z * s)
      v.copy(q).sub(P[0])
      l.u.push(v.dot(eu) / paso, v.dot(ew) / paso)
    }
    for (let k = 1; k + 1 < P.length; k++) {
      for (const q of [P[0], P[k], P[k + 1]]) poner(q, 1)
      if (doble) for (const q of [P[0], P[k + 1], P[k]]) poner(q, -1)
    }
    return this
  }

  // ---------------------------------------------------------------- piezas de faena

  /** Una baranda de seguridad por varios puntos: postes, pasamanos y travesaño. */
  baranda(puntos: V3[], alto = 1.1, mat: Mat = 'amarillo') {
    for (let i = 0; i + 1 < puntos.length; i++) {
      const [a, b] = [puntos[i], puntos[i + 1]]
      const largo = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
      const n = Math.max(1, Math.round(largo / 2.4))
      for (let k = i ? 1 : 0; k <= n; k++) {
        const t = k / n
        const p: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
        this.barra(mat, p, [p[0], p[1] + alto, p[2]], 0.09)
      }
      for (const h of [alto, alto * 0.55]) this.barra(mat, [a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.08)
    }
    return this
  }

  /** Una pasarela de parrilla entre dos puntos, con barandas a los lados que se pidan. */
  pasarela(a: V3, b: V3, ancho = 1.4, lados: 'ambos' | 'izquierdo' | 'derecho' | 'ninguno' = 'ambos') {
    const dx = b[0] - a[0]
    const dz = b[2] - a[2]
    const largo = Math.hypot(dx, dz) || 1
    const [nx, nz] = [(-dz / largo) * (ancho / 2), (dx / largo) * (ancho / 2)]
    this.cara('parrilla', [[a[0] - nx, a[1], a[2] - nz], [a[0] + nx, a[1], a[2] + nz], [b[0] + nx, b[1], b[2] + nz], [b[0] - nx, b[1], b[2] - nz]], true)
    for (const s of [-1, 1]) {
      const p: V3 = [a[0] + nx * s, a[1], a[2] + nz * s]
      const q: V3 = [b[0] + nx * s, b[1], b[2] + nz * s]
      this.barra('acero', [p[0], p[1] - 0.12, p[2]], [q[0], q[1] - 0.12, q[2]], 0.1, 0.26)
      if (lados === 'ambos' || (lados === 'izquierdo' && s < 0) || (lados === 'derecho' && s > 0)) this.baranda([p, q])
    }
    return this
  }

  /** Una plataforma rectangular de parrilla con baranda; `abiertos` dice los lados sin baranda. */
  plataforma(x: number, y: number, z: number, w: number, d: number, abiertos = '') {
    this.cara('parrilla', [[x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2]], true)
    const [x0, x1, z0, z1] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2]
    const bordes: [string, V3, V3][] = [['s', [x0, y, z1], [x1, y, z1]], ['n', [x0, y, z0], [x1, y, z0]], ['o', [x0, y, z0], [x0, y, z1]], ['e', [x1, y, z0], [x1, y, z1]]]
    for (const [cual, a, b] of bordes) {
      this.barra('acero', [a[0], y - 0.14, a[2]], [b[0], y - 0.14, b[2]], 0.12, 0.28)
      if (!abiertos.includes(cual)) this.baranda([a, b])
    }
    return this
  }

  /** Una escala recta entre dos puntos: zancas, peldaños y pasamanos. */
  escala(a: V3, b: V3, ancho = 1) {
    const dx = b[0] - a[0]
    const dz = b[2] - a[2]
    const largo = Math.hypot(dx, dz) || 1
    const [nx, nz] = [(-dz / largo) * (ancho / 2), (dx / largo) * (ancho / 2)]
    for (const s of [-1, 1]) {
      const p: V3 = [a[0] + nx * s, a[1], a[2] + nz * s]
      const q: V3 = [b[0] + nx * s, b[1], b[2] + nz * s]
      this.barra('acero', p, q, 0.08, 0.26)
      this.barra('amarillo', [p[0], p[1] + 1, p[2]], [q[0], q[1] + 1, q[2]], 0.07)
      const n = Math.max(1, Math.round(largo / 2.2))
      for (let k = 0; k <= n; k++) {
        const t = k / n
        const x = p[0] + (q[0] - p[0]) * t
        const y = p[1] + (q[1] - p[1]) * t
        const z = p[2] + (q[2] - p[2]) * t
        this.barra('amarillo', [x, y, z], [x, y + 1, z], 0.07)
      }
    }
    const n = Math.max(2, Math.round(Math.abs(b[1] - a[1]) / 0.32))
    for (let k = 1; k < n; k++) {
      const t = k / n
      const [x, y, z] = [a[0] + dx * t, a[1] + (b[1] - a[1]) * t, a[2] + dz * t]
      this.barra('aceroOscuro', [x - nx, y, z - nz], [x + nx, y, z + nz], 0.3, 0.05)
    }
    return this
  }

  /** Un pilar o una viga de perfil H entre dos puntos. */
  viga(mat: Mat, a: V3, b: V3, s = 0.5) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
    const lado = Math.abs(d.y) > 0.999 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3().crossVectors(ARRIBA, d).normalize()
    const sube = new THREE.Vector3().crossVectors(d, lado).multiplyScalar(s * 0.44)
    const mas = (p: V3, k: number): V3 => [p[0] + sube.x * k, p[1] + sube.y * k, p[2] + sube.z * k]
    this.barra(mat, mas(a, 1), mas(b, 1), s, s * 0.12)
    this.barra(mat, mas(a, -1), mas(b, -1), s, s * 0.12)
    this.barra(mat, a, b, s * 0.12, s * 0.88)
    return this
  }

  /** Un motor eléctrico con sus aletas, el ventilador y la base; el eje sale hacia +x. */
  motor(x: number, y: number, z: number, r = 0.8, largo = 2.4, mat: Mat = 'azulMaquina', giro = 0) {
    return this.en({ x, y, z, giro }, () => {
      this.cil(mat, r, largo, 0, r * 1.25, 0, { eje: 'x', lados: 18 })
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2
        this.barra(mat, [-largo * 0.42, r * 1.25 + Math.sin(a) * r, Math.cos(a) * r], [largo * 0.42, r * 1.25 + Math.sin(a) * r, Math.cos(a) * r], 0.05, r * 0.16)
      }
      this.cil('aceroOscuro', r * 0.98, largo * 0.12, -largo * 0.55, r * 1.25, 0, { eje: 'x', lados: 18 })
      this.cil('cromo', r * 0.16, largo * 0.4, largo * 0.66, r * 1.25, 0, { eje: 'x', lados: 10 })
      this.caja(mat, largo * 0.34, r * 0.6, r * 0.5, 0, r * 1.25, r * 0.98)
      this.caja('aceroOscuro', largo * 0.9, r * 0.32, r * 1.9, 0, 0, 0)
    })
  }

  /** Una bomba de pulpa: la voluta, la succión, la descarga hacia arriba y el motor atrás. */
  bomba(x: number, y: number, z: number, e = 1, giro = 0, mat: Mat = 'rojoMaquina') {
    return this.en({ x, y, z, giro }, () => {
      this.caja('hormigon', 6.4 * e, 0.5 * e, 2.4 * e, -1.4 * e, 0, 0)
      this.cil(mat, 1.15 * e, 0.8 * e, 1.1 * e, 1.8 * e, 0, { eje: 'x', lados: 22 })
      this.cil(mat, 0.42 * e, 1.6 * e, 1.1 * e, 2 * e, 0.8 * e, { lados: 12 })
      this.cil('aceroOscuro', 0.62 * e, 0.16 * e, 1.1 * e, 3.5 * e, 0.8 * e, { lados: 14 })
      this.cil(mat, 0.5 * e, 1.2 * e, 2 * e, 1.8 * e, 0, { eje: 'x', lados: 14 })
      this.cil('aceroOscuro', 0.72 * e, 0.16 * e, 2.6 * e, 1.8 * e, 0, { eje: 'x', lados: 14 })
      this.cil('aceroOscuro', 0.36 * e, 2 * e, -0.2 * e, 1.8 * e, 0, { eje: 'x', lados: 12 })
      this.caja('aceroOscuro', 1.6 * e, 1.3 * e, 1 * e, -0.2 * e, 0.5 * e, 0)
      this.caja('amarillo', 0.9 * e, 1 * e, 1 * e, -1.6 * e, 1.3 * e, 0)
      this.motor(-3.3 * e, 0.5 * e, 0, 0.95 * e, 2.4 * e)
    })
  }

  /** Una persona con casco y chaleco: da la escala. */
  persona(x: number, y: number, z: number, giro = 0, chaleco: Mat = 'naranja') {
    return this.en({ x, y, z, giro }, () => {
      for (const s of [-0.13, 0.13]) this.cil('mezclilla', 0.1, 0.85, s, 0, 0, { lados: 8 })
      this.cil(chaleco, 0.2, 0.66, 0, 0.82, 0, { r2: 0.25, lados: 10 })
      this.cil('blanco', 0.255, 0.07, 0, 1.12, 0, { lados: 10 })
      for (const s of [-1, 1]) this.tubo(chaleco, [s * 0.27, 1.42, 0], [s * 0.33, 0.9, 0.12], 0.07, 7)
      this.bola('piel', 0.12, 0, 1.62, 0)
      this.bola('blanco', 0.155, 0, 1.68, 0, 0.8)
      this.cil('blanco', 0.2, 0.03, 0, 1.66, 0.03, { lados: 12 })
    })
  }

  /** Un poste con focos. */
  foco(x: number, y: number, z: number, alto = 12, giro = 0) {
    return this.en({ x, y, z, giro }, () => {
      this.caja('hormigon', 0.9, 0.5, 0.9)
      this.cil('acero', 0.16, alto, 0, 0.4, 0, { r2: 0.09, lados: 8 })
      this.caja('aceroOscuro', 1.8, 0.14, 0.14, 0, alto + 0.3, 0)
      for (const s of [-0.6, 0.6]) this.en({ x: s, y: alto + 0.4, z: 0.2, rx: 35 }, () => this.caja('luz', 0.6, 0.14, 0.45).caja('aceroOscuro', 0.66, 0.2, 0.5, 0, 0.12, 0))
    })
  }

  /** Un letrero pintado: el código del equipo sobre un muro, mirando hacia +z. */
  letrero(texto: string, alto: number, x: number, y: number, z: number, { giro = 0, fondo = '#1f6f67', letra = '#ffffff', ancho = 0 } = {}) {
    if (!texto) return this
    const { material, razon } = materialLetrero(texto, fondo, letra)
    const w = ancho || alto * razon
    this.en({ x, y, z, giro }, () => {
      const { l } = this.lote(material)
      const puntos: V3[] = [[-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, alto, 0], [-w / 2, 0, 0], [w / 2, alto, 0], [-w / 2, alto, 0]]
      const uvs = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]
      const nm = new THREE.Matrix3().getNormalMatrix(this.m)
      const n = new THREE.Vector3(0, 0, 1).applyMatrix3(nm).normalize()
      puntos.forEach((p, i) => {
        v.set(...p).applyMatrix4(this.m)
        l.p.push(v.x, v.y, v.z)
        l.n.push(n.x, n.y, n.z)
        l.u.push(uvs[i][0], uvs[i][1])
      })
    })
    return this
  }

  /** Una roca suelta, de caras planas y siempre la misma para cada semilla. */
  roca(mat: Mat, r: number, x: number, y: number, z: number, semilla = 1) {
    let g = cilindros.get('roca')
    if (!g) cilindros.set('roca', (g = deGeometria(new THREE.IcosahedronGeometry(1, 1))))
    const azar = (a: number, b: number, c: number) => (Math.abs(Math.sin(a * 91.7 + b * 47.3 + c * 13.1 + semilla * 7.77) * 43758.5453) % 1) * 0.5 + 0.7
    const p = Array.from({ length: g.p.length / 3 }, (_, i): V3 => {
      const [a, b, c] = [g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]].map((k) => Math.round(k * 100) / 100)
      const k = r * azar(a, b, c)
      return [x + a * k, y + b * k * 0.8, z + c * k]
    })
    for (let i = 0; i < p.length; i += 3) this.cara(mat, [p[i], p[i + 1], p[i + 2]])
    return this
  }

  /** Mineral suelto: un montón de piedras irregulares sobre un montículo. Siempre igual. */
  monton(mat: Mat, r: number, alto: number, x = 0, y = 0, z = 0, lados = 22) {
    const anillos = 5
    const azar = (i: number, j: number) => (Math.abs(Math.sin(i * 12.9898 + j * 78.233 + r * 3.7) * 43758.5453) % 1) - 0.5
    const p = (i: number, j: number): V3 => {
      const t = i / anillos
      const a = ((j % lados) / lados) * Math.PI * 2
      const rr = r * t * (1 + 0.12 * azar(i, j % lados))
      return [x + Math.cos(a) * rr, y + alto * (1 - t) ** 0.9 * (1 + (i ? 0.14 * azar(i + 9, j % lados) : 0)), z + Math.sin(a) * rr]
    }
    for (let i = 0; i < anillos; i++)
      for (let j = 0; j < lados; j++) {
        if (i === 0) this.cara(mat, [p(0, 0), p(1, j + 1), p(1, j)])
        else this.cara(mat, [p(i, j), p(i, j + 1), p(i + 1, j + 1)]).cara(mat, [p(i, j), p(i + 1, j + 1), p(i + 1, j)])
      }
    return this
  }

  /** Una malla por material, lista para la escena. */
  listo(nombre = ''): THREE.Group {
    const g = new THREE.Group()
    g.name = nombre
    for (const [mat, l] of this.lotes) {
      if (!l.p.length) continue
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(l.p, 3))
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(l.n, 3))
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(l.u, 2))
      const m = new THREE.Mesh(geo, mat)
      const transparente = mat.transparent
      m.castShadow = !transparente && !mat.userData.sinSombra
      m.receiveShadow = true
      g.add(m)
    }
    return g
  }
}

const letreros = new Map<string, { material: THREE.Material; razon: number }>()
function materialLetrero(texto: string, fondo: string, letra: string) {
  const clave = `${texto}|${fondo}|${letra}`
  let l = letreros.get(clave)
  if (l) return l
  if (typeof document === 'undefined') l = { material: new THREE.MeshStandardMaterial({ color: fondo }), razon: texto.length * 0.62 }
  else {
    const c = document.createElement('canvas')
    const g = c.getContext('2d')!
    const fuente = '700 92px Inter, "Segoe UI", Arial, sans-serif'
    g.font = fuente
    c.width = Math.ceil(g.measureText(texto).width) + 56
    c.height = 128
    g.font = fuente
    g.fillStyle = fondo
    g.fillRect(0, 0, c.width, c.height)
    g.fillStyle = letra
    g.textBaseline = 'middle'
    g.textAlign = 'center'
    g.fillText(texto, c.width / 2, c.height / 2 + 5)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    l = { material: new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), razon: c.width / c.height }
  }
  letreros.set(clave, l)
  return l
}

/** El mismo modelo en muchos lugares: una instancia por matriz, una malla por material. */
export function repetir(modelo: THREE.Group, lugares: THREE.Matrix4[]) {
  const g = new THREE.Group()
  for (const m of modelo.children as THREE.Mesh[]) {
    const inst = new THREE.InstancedMesh(m.geometry, m.material, lugares.length)
    lugares.forEach((l, i) => inst.setMatrixAt(i, l))
    inst.castShadow = m.castShadow
    inst.receiveShadow = true
    inst.computeBoundingSphere()
    g.add(inst)
  }
  return g
}

/** Una matriz: corrida y girada alrededor de la vertical (en grados). */
export const lugar = (x: number, y: number, z: number, giro = 0, escala = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(ARRIBA, grados(giro)), new THREE.Vector3(escala, escala, escala))
