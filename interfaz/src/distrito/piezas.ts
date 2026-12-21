// Las piezas con que se arman las instalaciones: galpones, estanques, espesadores, correas, equipos móviles. Son
// modelos simples del tamaño aproximado de los de verdad. Al final todo se funde en una malla por material, para que la
// tarjeta de video dibuje la mina entera en unas pocas pasadas.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// ---------------------------------------------------------------- materiales

/** Una plancha acanalada: líneas finas a lo largo, con algo de polvo del desierto abajo. Se repite cada 8 m. */
function plancha(color: string, polvo: number) {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  g.fillStyle = color
  g.fillRect(0, 0, 64, 64)
  for (let x = 0; x < 64; x += 8) {
    g.fillStyle = 'rgba(0,0,0,0.13)'
    g.fillRect(x, 0, 2, 64)
    g.fillStyle = 'rgba(255,255,255,0.12)'
    g.fillRect(x + 4, 0, 2, 64)
  }
  const grad = g.createLinearGradient(0, 0, 0, 64)
  grad.addColorStop(0, 'rgba(160,120,85,0)')
  grad.addColorStop(1, `rgba(160,120,85,${polvo})`)
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

const liso = (color: string, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
const acanalado = (color: string, polvo = 0.22) => new THREE.MeshStandardMaterial({ map: plancha(color, polvo), roughness: 0.6 })

export const MAT = {
  muro: acanalado('#d9d4c8'),
  muroAzul: acanalado('#9fb0c2'),
  muroOscuro: acanalado('#7c8288'),
  techoCrema: acanalado('#ece3c2', 0.06),
  techoAmarillo: acanalado('#dccf95', 0.06),
  techoAzul: acanalado('#b9c9e4', 0.05),
  techoGris: acanalado('#b8bcbb', 0.08),
  techoArena: acanalado('#dcc7ab', 0.06),
  techoRojo: acanalado('#c4523f', 0.06),
  techoBlanco: acanalado('#ece9e1', 0.05),
  hormigon: liso('#b3a797', 0.95),
  patio: liso('#5f5a54', 0.98),
  acero: liso('#b9bec0', 0.5, 0.1),
  aceroOscuro: liso('#666d72', 0.55, 0.1),
  tanque: liso('#e2e3e0', 0.45, 0.05),
  tanqueOscuro: liso('#565b5b', 0.6, 0.05),
  oxido: liso('#8d5c3f', 0.9),
  mineral: liso('#75695d', 1),
  correa: liso('#4b5054', 0.7),
  galeria: acanalado('#b9bcba', 0.1),
  espuma: liso('#6d665b', 0.5),
  pulpa: liso('#26433f', 0.16, 0.1),
  agua: new THREE.MeshStandardMaterial({ color: '#1d5746', roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }),
  solucion: new THREE.MeshStandardMaterial({ color: '#16211f', roughness: 0.12, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2 }),
  verde: liso('#3f8a6c', 0.3),
  aguaVerde: liso('#22392d', 0.1, 0.1),
  aguaTurquesa: liso('#2a5a52', 0.1, 0.1),
  aguaOliva: liso('#7d7b4a', 0.2, 0.05),
  aguaClara: liso('#a9c7bd', 0.15, 0.05),
  geomembrana: liso('#33363c', 0.45, 0.05),
  tierra: liso('#b18e6c', 0.98),
  techoVerde: acanalado('#7fbf86', 0.05),
  techoCeleste: acanalado('#a9c4dd', 0.05),
  equipo: liso('#e0a92c', 0.55, 0.1),
  amarillo: liso('#dba62f', 0.6),
  naranja: liso('#d2662e', 0.6),
  azul: liso('#3f6fa8', 0.55),
  goma: liso('#26272a', 0.92),
  blanco: liso('#f0efea', 0.6),
  vidrio: liso('#38444d', 0.2, 0.4),
}
export type NombreMaterial = keyof typeof MAT

// ---------------------------------------------------------------- piezas básicas

export function caja(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const geo = new THREE.BoxGeometry(w, h, d)
  if ((mat as THREE.MeshStandardMaterial).map) {
    // la plancha se repite cada 8 m en cada cara, mida lo que mida
    const uv = geo.getAttribute('uv')
    const lados = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]
    for (let i = 0; i < uv.count; i++) {
      const [a, b] = lados[Math.floor(i / 4)]
      uv.setXY(i, (uv.getX(i) * a) / 8, (uv.getY(i) * b) / 8)
    }
  }
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y + h / 2, z)
  return m
}

export function cilindro(r: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, lados = 28) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, lados), mat)
  m.position.set(x, y + h / 2, z)
  return m
}

/** Una malla de cuadriláteros y triángulos, con la textura en metros (se repite cada 8). */
function caras(lista: THREE.Vector3[][], mat: THREE.Material) {
  const pos: number[] = []
  const uv: number[] = []
  const normal = new THREE.Vector3()
  for (const v of lista) {
    const a = v[1].clone().sub(v[0])
    normal.copy(a).cross(v[2].clone().sub(v[0])).normalize()
    const u = a.normalize()
    const w = normal.clone().cross(u)
    const de = (p: THREE.Vector3) => {
      const q = p.clone().sub(v[0])
      pos.push(p.x, p.y, p.z)
      uv.push(q.dot(u) / 8, q.dot(w) / 8)
    }
    for (let k = 1; k + 1 < v.length; k++) [v[0], v[k], v[k + 1]].forEach(de)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return new THREE.Mesh(g, mat)
}

export interface DefNave {
  /** Largo (en x), ancho (en z) y alto hasta el alero, en metros. */
  w: number
  d: number
  h: number
  techo: NombreMaterial
  muro?: NombreMaterial
  /** Cuántos techos a dos aguas, uno al lado del otro. */
  aguas?: number
}

/** Un galpón industrial: muros de plancha, uno o más techos a dos aguas, ventilaciones, portones y zócalo. */
export function nave({ w, d, h, techo, muro = 'muro', aguas = 1 }: DefNave) {
  const g = new THREE.Group()
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const x = w / 2
  const muros: THREE.Vector3[][] = [
    [v(-x, -14, d / 2), v(x, -14, d / 2), v(x, h, d / 2), v(-x, h, d / 2)],
    [v(x, -14, -d / 2), v(-x, -14, -d / 2), v(-x, h, -d / 2), v(x, h, -d / 2)],
    [v(x, -14, d / 2), v(x, -14, -d / 2), v(x, h, -d / 2), v(x, h, d / 2)],
    [v(-x, -14, -d / 2), v(-x, -14, d / 2), v(-x, h, d / 2), v(-x, h, -d / 2)],
  ]
  const cubierta: THREE.Vector3[][] = []
  const paso = d / aguas
  const alto = Math.min(paso * 0.2, 9)
  const e = 1.2
  for (let k = 0; k < aguas; k++) {
    const z0 = -d / 2 + k * paso
    const zm = z0 + paso / 2
    const z1 = z0 + paso
    muros.push([v(x, h, z1), v(x, h, z0), v(x, h + alto, zm)], [v(-x, h, z0), v(-x, h, z1), v(-x, h + alto, zm)])
    cubierta.push(
      [v(x + e, h + alto, zm), v(x + e, h - 0.2, z0), v(-x - e, h - 0.2, z0), v(-x - e, h + alto, zm)],
      [v(-x - e, h + alto, zm), v(-x - e, h - 0.2, z1), v(x + e, h - 0.2, z1), v(x + e, h + alto, zm)],
    )
    // ventilaciones en la cumbrera
    for (let i = 0; i < Math.floor(w / 26); i++) g.add(caja(7, 2, 3, MAT.techoGris, -w / 2 + 13 + i * 26, h + alto - 0.8, zm))
  }
  g.add(caras(muros, MAT[muro]), caras(cubierta, MAT[techo]))
  // portones, y una franja de ventanas bajo el alero
  g.add(caja(9, Math.min(10, h * 0.5), 0.8, MAT.aceroOscuro, -w * 0.28, 0, d / 2), caja(9, Math.min(10, h * 0.5), 0.8, MAT.aceroOscuro, w * 0.3, 0, -d / 2))
  if (h > 18) for (const s of [-1, 1]) g.add(caja(w * 0.86, 2, 0.5, MAT.vidrio, 0, h * 0.72, (s * d) / 2))
  return g
}

/** Un edificio de proceso a la vista: pilares, dos pisos de vigas y un techo parcial. Lo de adentro se ve. */
export function naveAbierta(w: number, d: number, h: number, techo: NombreMaterial) {
  const g = new THREE.Group()
  const n = Math.max(2, Math.round(w / 14))
  for (let i = 0; i <= n; i++)
    for (const z of [-d / 2, d / 2]) g.add(caja(1.5, h + 12, 1.5, MAT.acero, -w / 2 + (i * w) / n, -12, z))
  for (const y of [h * 0.5, h - 1.2])
    for (const z of [-d / 2, d / 2]) g.add(caja(w, 1.3, 1.3, MAT.acero, 0, y, z))
  for (let i = 0; i <= n; i++) g.add(caja(1.1, 1.1, d, MAT.acero, -w / 2 + (i * w) / n, h - 1.2, 0))
  g.add(caja(w + 3, 1.2, d * 0.52, MAT[techo], 0, h, -d * 0.24))
  // el puente grúa
  g.add(caja(3, 2.6, d, MAT.amarillo, w * 0.18, h * 0.8, 0))
  return g
}

/** Un molino visto de costado: el tambor con sus corazas, los muñones, el motor y sus bases. */
export function molino(r: number, largo: number, color: NombreMaterial = 'tanque') {
  const g = new THREE.Group()
  const eje = r + 4
  const tubo = (radio: number, l: number, x: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(radio, radio, l, 30), mat)
    m.rotation.z = Math.PI / 2
    m.position.set(x, eje, 0)
    return m
  }
  g.add(tubo(r, largo, 0, MAT[color]))
  for (const k of [-0.32, 0, 0.32]) g.add(tubo(r + 0.35, 0.8, largo * k, MAT.aceroOscuro))
  g.add(tubo(r * 1.12, 1.6, largo * 0.5, MAT.aceroOscuro))
  for (const s of [-1, 1]) {
    g.add(tubo(r * 0.42, 5, s * (largo / 2 + 2.5), MAT.acero))
    g.add(caja(5, eje + 12, r * 1.3, MAT.hormigon, s * (largo / 2 + 3), -12, 0))
  }
  g.add(caja(7, 5, 6, MAT.azul, largo / 2 + 9, 1, r * 0.9))
  return g
}

/** Un espesador: el estanque circular, la pulpa oscura, el puente de la rastra y su accionamiento. */
export function espesador(r: number, giro: number) {
  const g = new THREE.Group()
  g.add(cilindro(r + 1.2, 20, MAT.hormigon, 0, -14, 0, 56))
  const pulpa = new THREE.Mesh(new THREE.CircleGeometry(r, 56), MAT.pulpa)
  pulpa.rotation.x = -Math.PI / 2
  pulpa.position.y = 6.05
  g.add(pulpa)
  const canal = new THREE.Mesh(new THREE.TorusGeometry(r - 1.2, 0.7, 6, 56), MAT.acero)
  canal.rotation.x = Math.PI / 2
  canal.position.y = 6.3
  g.add(canal)
  const puente = new THREE.Group()
  puente.add(caja(r, 1.4, 2.6, MAT.acero, r / 2, 7.4, 0), caja(r, 0.4, 0.3, MAT.amarillo, r / 2, 10, 1.2), caja(r, 0.4, 0.3, MAT.amarillo, r / 2, 10, -1.2))
  puente.add(cilindro(r * 0.07, 5, MAT.aceroOscuro, 0, 5, 0, 18), caja(4, 3, 4, MAT.azul, 0, 9, 0))
  puente.rotation.y = giro
  g.add(puente)
  return g
}

/** Una fila de celdas de flotación: la cuba con su espuma, el motor arriba y la pasarela al costado. */
export function celdas(cuantas: number, r: number, paso: number) {
  const g = new THREE.Group()
  const largo = (cuantas - 1) * paso
  for (let i = 0; i < cuantas; i++) {
    const x = -largo / 2 + i * paso
    g.add(cilindro(r, 9 + 12, MAT.tanque, x, -12, 0, 20), cilindro(r * 0.93, 0.3, MAT.espuma, x, 9, 0, 20))
    g.add(cilindro(r * 0.16, 4.5, MAT.azul, x, 9.4, 0, 8), caja(r * 2, 0.6, 1, MAT.aceroOscuro, x, 10, 0))
  }
  g.add(caja(largo + r * 2, 0.7, 2, MAT.acero, 0, 9.2, r + 1.2), caja(largo + r * 2, 0.25, 0.25, MAT.amarillo, 0, 12, r + 2.1))
  return g
}

/** Un parrón de cañerías: marcos cada tantos metros y varios tubos encima, entre dos puntos. */
export function parron(a: THREE.Vector3, b: THREE.Vector3, alto = 8) {
  const g = new THREE.Group()
  const largo = Math.hypot(b.x - a.x, b.z - a.z)
  const n = Math.max(2, Math.round(largo / 16))
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * largo
    for (const z of [-2.4, 2.4]) g.add(caja(0.7, alto + 10, 0.7, MAT.aceroOscuro, x, -10, z))
    g.add(caja(0.6, 0.6, 5.6, MAT.aceroOscuro, x, alto, 0))
  }
  const tubos: [NombreMaterial, number, number][] = [
    ['acero', 0.75, -1.7],
    ['verde', 0.5, -0.4],
    ['blanco', 0.6, 0.7],
    ['naranja', 0.4, 1.8],
  ]
  for (const [mat, r, z] of tubos) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, largo, 8), MAT[mat])
    t.rotation.z = Math.PI / 2
    t.position.set(largo / 2, alto + 0.6 + r, z)
    g.add(t)
  }
  g.position.copy(a)
  g.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x)
  return g
}

/** El acopio de mineral grueso: el cono y el pie que lo rodea. */
export function acopio(r: number) {
  const g = new THREE.Group()
  const cono = new THREE.Mesh(new THREE.ConeGeometry(r, r * 0.72, 48, 6), MAT.mineral)
  // el cono deja de ser perfecto: el mineral rueda distinto por cada lado
  const p = cono.geometry.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i))
    const k = 1 + 0.05 * Math.sin(a * 5 + 1) + 0.035 * Math.sin(a * 11)
    p.setX(i, p.getX(i) * k)
    p.setZ(i, p.getZ(i) * k)
  }
  cono.geometry.computeVertexNormals()
  cono.position.y = r * 0.36 - 2
  g.add(cono)
  return g
}

/** Una correa elevada entre dos puntos de la escena: la galería con su enrejado y las patas hasta el suelo. */
export function correaAerea(a: THREE.Vector3, b: THREE.Vector3, suelo: (x: number, z: number) => number) {
  const g = new THREE.Group()
  const largo = a.distanceTo(b)
  const marco = new THREE.Group()
  marco.position.copy(a).add(b).multiplyScalar(0.5)
  marco.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x)
  const cuerpo = new THREE.Group()
  cuerpo.rotation.z = Math.asin((b.y - a.y) / largo)
  cuerpo.add(caja(largo, 3.4, 4.4, MAT.galeria, 0, 0, 0), caja(largo, 0.7, 5.2, MAT.aceroOscuro, 0, -0.9, 0))
  marco.add(cuerpo)
  g.add(marco)
  const patas = Math.floor(largo / 34)
  for (let i = 1; i <= patas; i++) {
    const p = a.clone().lerp(b, i / (patas + 1))
    const alto = p.y - suelo(p.x, p.z)
    if (alto < 5) continue
    for (const s of [-1, 1]) g.add(caja(1, alto + 4, 1, MAT.acero, p.x + s * 1.8, p.y - alto - 4, p.z + s * 1.2))
  }
  return g
}

/** Un polígono corrido hacia afuera (o hacia adentro, si es negativo) en el plano. */
function correr(p: THREE.Vector2[], d: number) {
  const area = p.reduce((s, a, i) => s + a.x * p[(i + 1) % p.length].y - p[(i + 1) % p.length].x * a.y, 0)
  const lado = area > 0 ? 1 : -1
  return p.map((v, i) => {
    const antes = v.clone().sub(p[(i + p.length - 1) % p.length]).normalize()
    const despues = p[(i + 1) % p.length].clone().sub(v).normalize()
    const n1 = new THREE.Vector2(antes.y, -antes.x)
    const n2 = new THREE.Vector2(despues.y, -despues.x)
    const m = n1.clone().add(n2).normalize()
    return v.clone().addScaledVector(m, (lado * d) / Math.max(0.5, m.dot(n1)))
  })
}

/**
 * Un embalse o una piscina: el pretil de tierra alrededor (parejo por arriba, con el talud hasta donde esté el suelo), la
 * pared de adentro y el agua.
 */
export function embalse(borde: THREE.Vector2[], suelo: (x: number, z: number) => number, agua: NombreMaterial, alto: number) {
  const corona = Math.max(...borde.map((p) => suelo(p.x, p.y))) + alto
  const ancho = Math.min(7, 2 + alto)
  const afuera = correr(borde, ancho)
  const pie = correr(borde, ancho + alto * 2.6)
  const fondo = correr(borde, -alto * 0.9)
  const en = (p: THREE.Vector2, y: number) => new THREE.Vector3(p.x, y, p.y)
  const talud: THREE.Vector3[][] = []
  const revestida: THREE.Vector3[][] = []
  for (let i = 0; i < borde.length; i++) {
    const j = (i + 1) % borde.length
    const base = (p: THREE.Vector2) => en(p, Math.min(suelo(p.x, p.y), corona) - 3)
    talud.push([en(borde[i], corona), en(afuera[i], corona), en(afuera[j], corona), en(borde[j], corona)])
    talud.push([en(afuera[i], corona), base(pie[i]), base(pie[j]), en(afuera[j], corona)])
    revestida.push([en(fondo[i], corona - alto * 0.7), en(borde[i], corona), en(borde[j], corona), en(fondo[j], corona - alto * 0.7)])
  }
  // las caras miran hacia arriba sea cual sea el sentido del borde
  const arriba = (cs: THREE.Vector3[][]) =>
    cs.map((c) => (c[1].clone().sub(c[0]).cross(c[2].clone().sub(c[0])).y < 0 ? [...c].reverse() : c))
  const g = new THREE.Group()
  g.add(caras(arriba(talud), MAT.tierra), caras(arriba(revestida), MAT.geomembrana))
  const espejo = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(fondo.map((p) => new THREE.Vector2(p.x, -p.y)))), MAT[agua])
  espejo.rotation.x = -Math.PI / 2
  espejo.position.y = corona - alto * 0.62
  g.add(espejo)
  return g
}

/** Un cordón de material acopiado (pretil, neumáticos, testigos): una loma larga y baja entre dos puntos. */
export function cordon(largo: number, ancho: number, alto: number, material: NombreMaterial) {
  const x = largo / 2
  const v = (a: number, b: number, c: number) => new THREE.Vector3(a, b, c)
  const t = ancho * 0.22
  return caras(
    [
      [v(-x, -4, ancho / 2 + 4), v(x, -4, ancho / 2 + 4), v(x, alto, t), v(-x, alto, t)],
      [v(x, -4, -ancho / 2 - 4), v(-x, -4, -ancho / 2 - 4), v(-x, alto, -t), v(x, alto, -t)],
      [v(-x, alto, t), v(x, alto, t), v(x, alto, -t), v(-x, alto, -t)],
      [v(x, -4, ancho / 2 + 4), v(x, -4, -ancho / 2 - 4), v(x, alto, -t), v(x, alto, t)],
      [v(-x, -4, -ancho / 2 - 4), v(-x, -4, ancho / 2 + 4), v(-x, alto, t), v(-x, alto, -t)],
    ],
    MAT[material],
  )
}

// ---------------------------------------------------------------- equipos móviles

/** Un camión de extracción: chasis, tolva con su visera, cabina y ruedas. Mide unos 15 m y mira hacia +x. */
export function camion() {
  const g = new THREE.Group()
  g.add(caja(13, 1.7, 5, MAT.goma, 0, 1.8, 0))
  const tolva = caja(10.4, 3.4, 7.6, MAT.equipo, -1.7, 3.7, 0)
  tolva.rotation.z = 0.06
  g.add(tolva, caja(8.8, 0.9, 6.4, MAT.mineral, -1.8, 7, 0), caja(4.2, 0.6, 7.6, MAT.equipo, 5, 7.4, 0))
  g.add(caja(3, 3, 6.6, MAT.equipo, 5.3, 2.8, 0), caja(2.2, 2, 2.2, MAT.blanco, 5.2, 5.6, -1.9), caja(0.3, 1.1, 1.9, MAT.vidrio, 6.4, 6.1, -1.9))
  for (const [x, zs] of [
    [-4, [-3.1, 3.1]],
    [4.4, [-3.2, 3.2]],
  ] as const)
    for (const z of zs) {
      const rueda = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, x < 0 ? 2.6 : 1.5, 16), MAT.goma)
      rueda.rotation.x = Math.PI / 2
      rueda.position.set(x, 1.95, z)
      g.add(rueda)
    }
  return g
}

function palaElectrica() {
  const g = new THREE.Group()
  g.add(caja(13, 3, 4, MAT.goma, 0, 0, -4.5), caja(13, 3, 4, MAT.goma, 0, 0, 4.5), caja(15, 8, 11, MAT.equipo, -2, 3.4, 0))
  g.add(caja(15, 0.6, 11.4, MAT.blanco, -2, 11.4, 0), caja(4, 3.4, 3.6, MAT.blanco, 4.2, 11, -3.6), caja(0.4, 1.8, 3, MAT.vidrio, 6.3, 12, -3.6))
  const pluma = caja(24, 1.8, 2.4, MAT.equipo)
  pluma.position.set(13.5, 13, 0)
  pluma.rotation.z = 0.72
  const brazo = caja(16, 1.4, 1.4, MAT.acero)
  brazo.position.set(14, 10.5, 0)
  brazo.rotation.z = -0.22
  g.add(pluma, brazo, caja(4.6, 4.6, 5, MAT.aceroOscuro, 22.5, 5.5, 0))
  return g
}

function perforadora() {
  const g = new THREE.Group()
  g.add(caja(12, 2.6, 6, MAT.goma, 0, 0, 0), caja(9, 4, 5.5, MAT.equipo, -1, 2.6, 0), caja(2.4, 2.4, 2.4, MAT.blanco, 4, 2.6, -2.2))
  for (const s of [-0.8, 0.8]) g.add(caja(0.5, 20, 0.5, MAT.naranja, 5.4, 3, s))
  g.add(caja(1.4, 1.4, 2.2, MAT.aceroOscuro, 5.4, 15, 0))
  return g
}

function auxiliar() {
  const g = new THREE.Group()
  g.add(caja(8, 2.2, 1.6, MAT.goma, 0, 0, -2), caja(8, 2.2, 1.6, MAT.goma, 0, 0, 2), caja(6, 2.4, 3.4, MAT.equipo, 0, 1.8, 0))
  g.add(caja(2.4, 2.2, 2.6, MAT.vidrio, -1, 4.2, 0), caja(0.8, 3, 6.4, MAT.equipo, 5, 0.2, 0))
  return g
}

export const EQUIPOS_MOVILES: Partial<Record<string, () => THREE.Group>> = {
  PA: palaElectrica,
  CF: auxiliar,
  PE: perforadora,
  BU: auxiliar,
  MO: auxiliar,
}

// ---------------------------------------------------------------- fundir

/** Junta todas las mallas de un grupo en una por material, ya puestas en su lugar. */
export function fundir(grupo: THREE.Object3D) {
  grupo.updateMatrixWorld(true)
  const porMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>()
  grupo.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    for (const nombre of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(nombre)) g.deleteAttribute(nombre)
    g.applyMatrix4(m.matrixWorld)
    m.geometry.dispose()
    const mat = m.material as THREE.Material
    porMaterial.set(mat, [...(porMaterial.get(mat) ?? []), g])
  })
  const sal = new THREE.Group()
  for (const [mat, geos] of porMaterial) sal.add(new THREE.Mesh(mergeGeometries(geos), mat))
  return sal
}
