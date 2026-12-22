// Puerto Coloso, la otra punta de la mina: el muelle con su barco, los edificios, los estanques y la caleta, cada cosa sobre
// la que se ve en la foto. Las posiciones van en píxeles de la foto (10 m cada uno), desde la esquina noroeste. Lo que hay
// adentro de cada edificio es ilustrativo.
import * as THREE from 'three'
import type { Equipo } from './demo'
import { barco } from './equipos'
import { lugar, Obra, repetir } from './equipos/obra'
import type { Instalaciones } from './instalaciones'
import { conLuces, enPuntos } from './luces'
import type { NombreMaterial } from './materiales'
import { Montaje } from './montaje'
import { caja, cilindro, correaAerea, fundir, MAT, nave } from './piezas'
import defs from './puerto.json'
import { aEscena, type Relieve, yEn } from './relieve'
import { tramoDeCorrea, type Unidad } from './unidades'

type Px = [x: number, y: number]

/** La altura de la losa del muelle sobre el mar. */
const MUELLE = 9
/** Cuánto sube el mar sobre la cota cero: nada, pero lo que flota se mide desde aquí. */
const MAR = 0

const enEscena = (r: Relieve, [px, py]: Px) => ({ x: px * 10 - r.ladoX / 2, z: py * 10 - r.ladoZ / 2 })
const rad = (g: number) => (g * Math.PI) / 180

/** El trazado del muelle: de la orilla al cabezal, y el cabezal a lo largo del barco. */
const PUENTE: Px[] = [[651.1, 649], [660, 635.2], [661.7, 629.4]]
const CABEZAL = { centro: [660.2, 628.3] as Px, giro: -7.5, largo: 156, ancho: 17 }
const BARCO = { centro: [658.6, 625.15] as Px, giro: -7.5 }

type Edificio = [centro: Px, giro: number, w: number, d: number, h: number, techo: NombreMaterial, muro?: NombreMaterial, aguas?: number]

/** Los edificios que se ven en la foto y que no son un equipo. */
const EDIFICIOS: Edificio[] = [
  [[626.4, 695.4], 43, 112, 19, 9, 'techoCrema', 'muro', 1],
  [[613.4, 700], 43, 40, 23, 9, 'techoCrema', 'muro', 1],
  [[601.6, 698.2], 40, 78, 27, 12, 'techoGris', 'muroOscuro', 2],
  [[617, 692.4], 44, 46, 18, 8, 'techoGris', 'muro', 1],
  [[612.4, 690.6], 44, 30, 14, 7, 'techoRojo', 'muro', 1],
  [[624.6, 688], 44, 26, 16, 7, 'techoBlanco', 'muro', 1],
  [[619.4, 698.8], 43, 28, 14, 6, 'techoCeleste', 'muro', 1],
  // la planta de filtros vieja y sus salas
  [[624.6, 668.6], 47, 54, 22, 14, 'techoGris', 'muroOscuro', 1],
  [[617.6, 675.4], 47, 42, 18, 10, 'techoGris', 'muroOscuro', 1],
  [[613.4, 671.2], 52, 28, 14, 7, 'techoRojo', 'muro', 1],
  [[637.2, 667.4], 80, 34, 14, 8, 'techoGris', 'muro', 1],
  // detrás de la desaladora: pretratamiento, salas eléctricas y químicos
  ...([[596.2, 709.9], [594.2, 712.4], [592, 714.8], [589.8, 717.2], [587.6, 719.8]] as Px[]).map((c, i): Edificio => [c, 40, i % 2 ? 62 : 70, 13, 7.5, i % 2 ? 'techoAzul' : 'techoCeleste', 'muroAzul', 1]),
  [[599.4, 716.4], 38, 30, 14, 6, 'techoBlanco', 'muro', 1],
  [[578.4, 724.6], 52, 34, 20, 8, 'techoGris', 'muro', 1],
  [[573.4, 731], 52, 44, 26, 7, 'techoGris', 'muroOscuro', 1],
  [[585.8, 724.2], 40, 16, 12, 5, 'techoAmarillo', 'muro', 1],
  [[570.8, 723.6], 60, 26, 14, 5, 'techoBlanco', 'muro', 1],
]

/** Estanques con techo o con agua: centro, radio, alto y con qué. */
const ESTANQUES: [centro: Px, r: number, h: number, agua: NombreMaterial | null][] = [
  [[630.4, 681.6], 24, 5, 'aguaClara'],
  [[622, 681.4], 11, 11, null],
  [[616, 681.6], 5.4, 8, null],
  [[614.4, 688], 5.4, 8, null],
  [[620.8, 689.2], 7, 9, null],
  [[600.4, 707.8], 17, 7, 'aguaTurquesa'],
  [[604.5, 705.2], 17, 7, 'aguaTurquesa'],
  [[575, 715.6], 34, 5, 'agua'],
  [[618.6, 685.2], 4.4, 7, null],
  [[626.8, 676.4], 6, 9, null],
]

/** Dónde va cada equipo del puerto. */
export function unidadesDelPuerto(r: Relieve): Unidad[] {
  const de = (c: Px, giro: number, resto: Omit<Unidad, 'sector' | 'x' | 'z' | 'giro' | 'escala'>): Unidad => ({ sector: 'puerto-coloso', ...enEscena(r, c), giro: rad(giro), escala: 1, ...resto })
  const correa = defs.instalaciones[0]
  const t = tramoDeCorrea(r, correa.puntos as [number, number][])
  return [
    de([642.4, 650], 8, { suelo: [170, 46], nave: { w: 170, d: 46, h: 22, techo: 'techoAzul', muro: 'muroAzul', aguas: 2 }, equipos: [{ codigo: 'BC-01' }] }),
    de([631.5, 659.5], 46, {
      suelo: [88, 42],
      nave: { w: 88, d: 42, h: 22, techo: 'techoGris', muro: 'muroOscuro', aguas: 2, grua: '20 t', puente: 0.86 },
      equipos: [{ codigo: 'FI-01', x: -27 }, { codigo: 'FI-02', x: -3 }, { codigo: 'FI-03', x: 21 }],
    }),
    de([631.4, 671.2], 0, { suelo: [56, 56], equipos: [{ codigo: 'ES-03', radio: 26 }] }),
    de([584.4, 706.5], 36, {
      suelo: [140, 54],
      nave: { w: 140, d: 54, h: 15, techo: 'techoCeleste', muro: 'muroAzul', aguas: 2 },
      equipos: [{ codigo: 'DS-01', x: -33, z: 4 }, { codigo: 'DS-02', x: 33, z: 4 }],
    }),
    de([591.4, 706.3], 36, { suelo: [52, 26], nave: { w: 52, d: 26, h: 12, techo: 'techoAzul', muro: 'muroAzul', aguas: 1 }, equipos: [{ codigo: 'BI-01' }] }),
    { sector: 'puerto-coloso', x: t.x, z: t.z, giro: t.giro, escala: 1, suelo: [120, 6], y: MUELLE, equipos: [{ codigo: 'CV-06', tramo: [120, 0] }] },
    // sobre la losa del cabezal, al lado de la bodega abierta del barco
    { ...de(CABEZAL.centro, CABEZAL.giro, { suelo: [18, 14], y: MUELLE, equipos: [{ codigo: 'CB-01', x: -36 }] }) },
  ]
}

/** Las calles que se ven en la foto: la de la planta, por el pie del cerro, y la que llega a la caleta. */
const CALLES: { ancho: number; puntos: Px[] }[] = [
  { ancho: 10, puntos: [[651.6, 651.6], [646, 656.4], [641.4, 662], [641.6, 672], [643, 682], [641.6, 690], [634.6, 697.4], [624, 704.8], [612, 713.2], [600, 722.2], [590.6, 730.4], [589, 740], [584, 748]] },
  { ancho: 9, puntos: [[646, 656.4], [654, 655.6], [662.6, 660.2], [670, 665.4], [679, 668.2], [690, 667.2], [702, 663.4], [716, 659.8], [723.6, 655]] },
  { ancho: 8, puntos: [[641.6, 672], [636, 676.4], [626, 685.6], [615, 695.2], [604.4, 702.6], [597, 706.8], [586.6, 715.4], [578.4, 721.4], [571, 727]] },
  { ancho: 7, puntos: [[718, 660.6], [719.6, 672], [721, 684], [722.4, 698], [729, 708]] },
]

/** Una calle que sigue el terreno: una cinta de asfalto con las esquinas redondeadas. */
function calle(r: Relieve, { ancho, puntos }: (typeof CALLES)[number]) {
  const curva = new THREE.CatmullRomCurve3(
    puntos.map((p) => new THREE.Vector3(enEscena(r, p).x, 0, enEscena(r, p).z)),
    false,
    'catmullrom',
    0.3,
  )
  const largo = curva.getLength()
  const n = Math.ceil(largo / 6)
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  const p = new THREE.Vector3()
  const t = new THREE.Vector3()
  for (let i = 0; i <= n; i++) {
    curva.getPointAt(i / n, p)
    curva.getTangentAt(i / n, t)
    const [nx, nz] = [-t.z, t.x]
    // a lo ancho va pareja, a la altura más alta de sus tres puntos: así el terreno no la tapa
    const y = Math.max(...[-0.5, 0, 0.5].map((s) => yEn(r, p.x + nx * ancho * s, p.z + nz * ancho * s))) + 0.22
    for (const s of [-0.5, 0.5]) {
      pos.push(p.x + nx * ancho * s, y, p.z + nz * ancho * s)
      uv.push((i / n) * (largo / 10), s + 0.5)
    }
    if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const m = new THREE.Mesh(geo, MAT.asfalto)
  m.receiveShadow = true
  return m
}

/** La losa sobre pilotes, de la orilla al cabezal, con sus luces, sus duques de alba y los cabos del barco. */
function muelle(r: Relieve) {
  const o = new Obra()
  const tablero = (a: { x: number; z: number }, b: { x: number; z: number }, ancho: number) => {
    const largo = Math.hypot(b.x - a.x, b.z - a.z)
    const giro = (-Math.atan2(b.z - a.z, b.x - a.x) * 180) / Math.PI
    o.en({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, giro }, () => {
      o.caja('hormigon', largo + 2, 1.1, ancho, 0, MUELLE - 1.1, 0).caja('hormigon', largo + 2, 0.4, 0.4, 0, MUELLE, -ancho / 2 + 0.2).caja('hormigon', largo + 2, 0.4, 0.4, 0, MUELLE, ancho / 2 - 0.2)
      const n = Math.max(1, Math.round(largo / 18))
      for (let k = 0; k <= n; k++) {
        const x = -largo / 2 + (largo * k) / n
        for (let s = -1; s <= 1; s += ancho > 14 ? 1 : 2) o.cil('aceroGastado', 0.55, MUELLE + 7, x, -8, s * (ancho / 2 - 1.4), { lados: 12 })
        o.caja('hormigon', 1.6, 1, ancho - 0.6, x, MUELLE - 2, 0)
        if (k % 2 && ancho < 14) o.foco(x, MUELLE, ancho / 2 - 0.5, 9, 180)
      }
    })
  }
  const p = PUENTE.map((q) => enEscena(r, q))
  for (let i = 0; i + 1 < p.length; i++) tablero(p[i], p[i + 1], 11)
  const c = enEscena(r, CABEZAL.centro)
  const g = rad(CABEZAL.giro)
  const en = (x: number, z: number) => ({ x: c.x + x * Math.cos(g) + z * Math.sin(g), z: c.z - x * Math.sin(g) + z * Math.cos(g) })
  tablero(en(-CABEZAL.largo / 2, 0), en(CABEZAL.largo / 2, 0), CABEZAL.ancho)
  o.en({ x: c.x, z: c.z, giro: CABEZAL.giro }, () => {
    for (const z of [-4.6, 4.6]) o.caja('aceroOscuro', CABEZAL.largo - 6, 0.22, 0.24, 0, MUELLE, z)
    // las defensas de goma contra el casco, los bitones y dos focos altos
    for (let k = 0; k < 9; k++) o.cil('goma', 0.9, 1.4, -68 + k * 17, MUELLE - 3.4, -CABEZAL.ancho / 2 - 0.7, { eje: 'z', lados: 16 }).cil('aceroOscuro', 0.35, 0.9, -68 + k * 17, MUELLE, -CABEZAL.ancho / 2 + 0.9, { lados: 12 })
    for (const x of [-60, 60]) o.foco(x, MUELLE, CABEZAL.ancho / 2 - 1, 18, 180)
    // la correa baja del muelle a lo largo del cabezal, hasta la cola del cargador
    o.caja('galeria', 32, 2.6, 3, -4, MUELLE + 1.4, 6.6)
    for (const x of [-18, -8, 2, 10]) o.caja('acero', 0.4, 1.4, 2.6, x, MUELLE, 6.6)
    o.caja('blanco', 7, 3, 3, 52, MUELLE, 5.4).persona(-14, MUELLE, 1, 200).persona(40, MUELLE, 4.6, 150, 'balizaVerde')
    // los duques de alba, con su pasarela
    for (const s of [-1, 1]) {
      const x = s * (CABEZAL.largo / 2 + 34)
      o.caja('hormigon', 9, 2.4, 9, x, MUELLE - 2.4, 2)
      for (const [a, b] of [[-3, -1], [3, -1], [-3, 5], [3, 5]]) o.cil('aceroGastado', 0.6, MUELLE + 6, x + a, -8, b, { lados: 12 })
      o.pasarela([s * (CABEZAL.largo / 2), MUELLE - 0.2, 4], [x - s * 4.5, MUELLE - 0.2, 4], 1.3).cil('aceroOscuro', 0.4, 1, x, MUELLE, 0, { lados: 12 })
      // los cabos hasta el barco
      o.tubo('blanco', [x, MUELLE + 0.7, 0], [s * 84, 12.4, -20], 0.09, 5).tubo('blanco', [s * 66, MUELLE + 0.7, -7.6], [s * 80, 12.2, -17], 0.09, 5)
    }
  })
  return o.listo('muelle')
}

/** La caleta: casas chicas en hileras que siguen la calle, mirando a la bahía. */
function caleta(r: Relieve) {
  const modelos = (['techoRojo', 'techoGris', 'techoBlanco', 'techoCeleste'] as const).map((techo) => {
    const o = new Obra()
    o.caja('muro', 7.4, 3, 6.4, 0, -1.4, 0).prisma(techo, [[-4.1, 1.6], [4.1, 1.6], [0, 3]], -3.6, 3.6).caja('ventana', 1.2, 0.8, 0.1, -1.8, 0, 3.22).caja('oxido', 0.9, 1.7, 0.1, 1.4, -0.6, 3.22)
    return o.listo()
  })
  const lugares: THREE.Matrix4[][] = modelos.map(() => [])
  let s = 7
  const azar = () => (s = (s * 16807) % 2147483647) / 2147483647
  const [c, q] = [Math.cos(rad(13)), Math.sin(rad(13))]
  for (let fila = 0; fila < 9; fila++)
    for (let k = 0; k < 34; k++) {
      if (azar() < 0.12) continue
      const [u, v] = [k * 10.4 + (fila % 2) * 3, fila * 15 + (fila > 3 ? 9 : 0)]
      const e = enEscena(r, [681.4, 668])
      const [x, z] = [e.x + u * c + v * q, e.z - u * q + v * c]
      // solo donde la foto muestra casas: una cuña que se abre hacia el este
      if (u < 60 && v > 40 + u) continue
      if (v > 128 || (u > 300 && v < 24)) continue
      const y = yEn(r, x, z)
      if (y < 3) continue
      lugares[Math.floor(azar() * modelos.length)].push(lugar(x, y, z, 13 + (azar() < 0.5 ? 0 : 180) + (azar() - 0.5) * 8))
    }
  const g = new THREE.Group()
  modelos.forEach((m, i) => lugares[i].length && g.add(repetir(m, lugares[i])))
  g.name = 'caleta'
  return g
}

export function construirPuerto(r: Relieve, equipos: Equipo[]): Instalaciones {
  const grupo = new THREE.Group()
  grupo.name = 'puerto'
  const fijo = new THREE.Group()
  const luces: number[] = []
  const suelo = (x: number, z: number) => yEn(r, x, z)
  /** El piso de un edificio: el punto más alto de su planta. */
  const piso = (x: number, z: number, w: number, d: number, giro: number) => {
    let y = -Infinity
    const [c, s] = [Math.cos(giro), Math.sin(giro)]
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) y = Math.max(y, suelo(x + (i * w * c) / 4 + (j * d * s) / 4, z - (i * w * s) / 4 + (j * d * c) / 4))
    return y
  }
  for (const [c, giro, w, d, h, techo, muro, aguas] of EDIFICIOS) {
    const { x, z } = enEscena(r, c)
    const m = nave({ w, d, h, techo, muro, aguas })
    m.add(caja(w + 2, 12, d + 2, MAT.hormigon, 0, -11.9, 0))
    m.position.set(x, piso(x, z, w, d, rad(giro)), z)
    m.rotation.y = rad(giro)
    fijo.add(m)
    luces.push(x, m.position.y + h + 1, z)
  }
  for (const [c, radio, h, agua] of ESTANQUES) {
    const { x, z } = enEscena(r, c)
    const y = piso(x, z, radio * 2, radio * 2, 0)
    const g = new THREE.Group()
    g.add(cilindro(radio, h + 8, agua ? MAT.hormigon : MAT.tanque, 0, -8, 0, 44))
    if (agua) g.add(cilindro(radio * 0.94, 0.3, MAT[agua], 0, h - 0.1, 0, 44))
    else g.add(cilindro(radio * 0.98, 0.5, MAT.blanco, 0, h, 0, 44))
    if (radio > 15) g.add(caja(radio * 2, 0.7, 1.4, MAT.acero, 0, h + 0.6, 0), caja(2.4, 1.6, 2.4, MAT.azulMaquina, 0, h + 1.2, 0))
    g.position.set(x, y, z)
    fijo.add(g)
  }
  // los patios: una losa de ripio en cada explanada nivelada
  for (const n of defs.nivelar) {
    const { x, z } = aEscena(r, n.lon, n.lat)
    const redonda = n.nombre === 'Agua producto' || n.nombre === 'Espesador' || n.nombre === 'Clarificador'
    const m = redonda ? cilindro(n.largo * 0.52, 1.2, MAT.ripio, 0, -1.06, 0, 40) : caja(n.largo * 0.98, 1.2, n.ancho * 0.96, MAT.ripio, 0, -1.06, 0)
    m.position.set(x, m.position.y + n.cota, z)
    m.rotation.y = rad(n.giro)
    fijo.add(m)
  }
  for (const c of CALLES) grupo.add(calle(r, c))
  // la correa de embarque: de la bodega al cabezal, siempre sobre la losa
  const puntos = (defs.instalaciones[0].puntos as [number, number][]).map(([lon, lat]) => aEscena(r, lon, lat))
  const t = tramoDeCorrea(r, defs.instalaciones[0].puntos as [number, number][])
  const alto = (x: number, z: number) => Math.max(MUELLE, suelo(x, z) - 2)
  const en = (p: { x: number; z: number }) => new THREE.Vector3(p.x, alto(p.x, p.z) + 9, p.z)
  const tender = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(b.x - a.x, b.z - a.z) > 2 && fijo.add(correaAerea(en(a), en(b), alto))
  puntos.forEach((a, i) => {
    const b = puntos[i + 1]
    if (b && i === t.tramo) {
      tender(a, t.desde)
      tender(t.hasta, b)
    } else if (b) tender(a, b)
    if (i === 0) return
    const torre = nave({ w: 12, d: 11, h: 15, techo: 'techoGris', muro: 'muroOscuro' })
    torre.position.set(a.x, MUELLE, a.z)
    fijo.add(torre)
  })

  const solido = fundir(fijo)
  const nuevos = [solido, muelle(r), caleta(r)]
  const { x, z } = enEscena(r, BARCO.centro)
  const nav = barco()
  nav.position.set(x, MAR, z)
  nav.rotation.y = rad(BARCO.giro)
  nuevos.push(nav)
  for (const n of nuevos) {
    n.traverse((m) => {
      if (!(m as THREE.Mesh).isMesh) return
      m.castShadow = true
      m.receiveShadow = true
    })
    grupo.add(n)
  }
  const montaje = new Montaje(
    unidadesDelPuerto(r),
    r,
    new Map(equipos.map((e) => [e.codigo, e])),
    new Set(equipos.filter((e) => e.nota && e.estado === 'operativo').map((e) => e.codigo)),
    new Set(),
    MAR,
  )
  grupo.add(montaje.grupo)
  luces.push(...enPuntos(montaje))
  const c = enEscena(r, CABEZAL.centro)
  for (let k = -3; k <= 3; k++) luces.push(c.x + k * 24, MUELLE + 12, c.z + k * 3)
  for (const p of PUENTE) luces.push(enEscena(r, p).x, MUELLE + 9, enEscena(r, p).z)
  for (let k = 0; k < 4; k++) luces.push(x - 76 + k, 16 + k * 3, z + 12 - k)
  const { nodo, encender } = conLuces(luces)
  grupo.add(nodo)
  return {
    grupo,
    montaje,
    encender,
    // el barco se mece apenas con la marejada
    vivir: (s) => {
      nav.position.y = MAR + 0.22 * Math.sin(s * 0.7)
      nav.rotation.x = 0.006 * Math.sin(s * 0.52)
      nav.rotation.z = 0.002 * Math.sin(s * 0.41 + 1)
    },
  }
}
