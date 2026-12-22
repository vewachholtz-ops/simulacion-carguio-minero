// La calzada de los caminos mineros: tierra compactada con sus huellas, y a los lados el pretil que no deja caer a un camión.
import * as THREE from 'three'
import { MAT } from './materiales'
import { type Camino, type Relieve, yDe, yEn } from './relieve'

/** El corte de la calzada: distancia al eje, altura sobre él (m) y qué parte de la textura le toca. Los pretiles van a 2,6 m. */
const CORTE: [d: number, y: number, v: number][] = [
  [-20.6, 0, 0.055],
  [-19.6, -0.3, 0.095],
  [-17.4, 2.6, 0.145],
  [-16.6, 2.6, 0.162],
  [-14.6, 0.35, 0.2],
  [0, 0.6, 0.5],
  [14.6, 0.35, 0.8],
  [16.6, 2.6, 0.838],
  [17.4, 2.6, 0.855],
  [19.6, -0.3, 0.905],
  [20.6, 0, 0.945],
]
const BORDE = 19.6
const LARGO_TEXTURA = 46

function textura() {
  if (typeof document === 'undefined') return null
  const L = 1024
  const c = document.createElement('canvas')
  c.width = c.height = L
  const g = c.getContext('2d')!
  let s = 97
  const azar = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
  g.fillStyle = '#b79c7e'
  g.fillRect(0, 0, L, L)
  // los pretiles, de material más grueso
  for (const [a, b] of [[0, 0.2], [0.8, 1]]) {
    g.fillStyle = '#a88e70'
    g.fillRect(0, a * L, L, (b - a) * L)
  }
  // las huellas: dos por sentido, más oscuras y pulidas
  for (const v of [0.29, 0.383, 0.617, 0.71]) {
    const [y, m] = [v * L, 0.036 * L]
    const gr = g.createLinearGradient(0, y - m, 0, y + m)
    gr.addColorStop(0, 'rgba(96,78,60,0)')
    gr.addColorStop(0.5, 'rgba(96,78,60,0.4)')
    gr.addColorStop(1, 'rgba(96,78,60,0)')
    g.fillStyle = gr
    g.fillRect(0, y - m, L, m * 2)
  }
  for (let i = 0; i < 70000; i++) {
    g.fillStyle = azar() > 0.5 ? `rgba(255,240,215,${azar() * 0.14})` : `rgba(50,36,24,${azar() * 0.16})`
    const r = 0.7 + azar() * 2.2
    g.fillRect(azar() * L, azar() * L, r * (1 + azar() * 2.4), r)
  }
  // el ripio de los pretiles: cada piedra con su lado al sol y su sombra
  for (let i = 0; i < 5200; i++) {
    const v = azar() * 0.19
    const [x, y, r, giro] = [azar() * L, (azar() > 0.5 ? v : 1 - v) * L, 0.9 + azar() ** 2 * 4.2, azar() * 3]
    const piedra = (color: string, dx: number, dy: number, k: number) => {
      g.fillStyle = color
      g.beginPath()
      g.ellipse(x + dx, y + dy, r * k, r * k * 0.72, giro, 0, 7)
      g.fill()
    }
    const t = Math.round(128 + azar() * 58)
    piedra('rgba(58,44,32,0.42)', r * 0.3, r * 0.38, 1.05)
    piedra(`rgb(${t},${Math.round(t * 0.86)},${Math.round(t * 0.71)})`, 0, 0, 1)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

/** Una cinta por cada camino; donde uno va por encima de otro, se dibuja una sola vez. */
export function construirCaminos(r: Relieve) {
  const grupo = new THREE.Group()
  grupo.name = 'caminos'
  const material = new THREE.MeshStandardMaterial({ map: textura(), roughness: 0.98, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
  material.userData = { ...MAT.ripio.userData }
  type Puntos = Camino['puntos']
  const hechos: Puntos = []
  /** Lo que se dibuja, en orden: donde dos se cruzan manda el primero. */
  const trazos: { puntos: Puntos; de: number }[] = []
  ;(r.caminos ?? []).forEach((c, de) => {
    const propio = c.puntos.map(([x, z]) => !hechos.some(([a, b]) => Math.abs(a - x) < 9 && Math.abs(b - z) < 9))
    // tramos seguidos de camino propio, con un punto de sobra en cada punta para que empalmen
    let desde = -1
    propio.forEach((p, i) => {
      if (p && desde < 0) desde = Math.max(0, i - 1)
      if ((!p || i === propio.length - 1) && desde >= 0) {
        if (i - desde > 2) trazos.push({ puntos: c.puntos.slice(desde, i + 1), de })
        desde = -1
      }
    })
    hechos.push(...c.puntos)
  })
  for (const t of trazos) {
    const deOtros = (cuales: (de: number) => boolean) => trazos.flatMap((q) => (cuales(q.de) ? q.puntos : []))
    grupo.add(cinta(r, t.puntos, material, deOtros((de) => de < t.de), deOtros((de) => de > t.de)))
  }
  return grupo
}

/** `antes` y `despues`: los otros caminos, los que mandan en un cruce y los que ceden. */
function cinta(r: Relieve, puntos: Camino['puntos'], material: THREE.Material, antes: Camino['puntos'], despues: Camino['puntos']) {
  const n = puntos.length
  const m = CORTE.length
  const pos = new Float32Array(n * m * 3)
  const uv = new Float32Array(n * m * 2)
  const costado = puntos.map((_, i) => {
    const [ax, az] = puntos[Math.max(0, i - 1)]
    const [bx, bz] = puntos[Math.min(n - 1, i + 1)]
    const l = Math.hypot(bx - ax, bz - az) || 1
    return [-(bz - az) / l, (bx - ax) / l]
  })
  /** Cuánto queda el suelo sobre el camino (o bajo él), a `d` metros del eje. */
  const suelo = (i: number, d: number) => yEn(r, puntos[i][0] + costado[i][0] * d, puntos[i][1] + costado[i][1] * d) - yDe(r, puntos[i][2])
  /** A cuántos metros de la calzada `i`, a `d` del eje, pasa otro camino. */
  const cercanos = [antes, despues].map((otros) => puntos.map(([x, z]) => otros.filter(([a, b]) => Math.abs(a - x) < 50 && Math.abs(b - z) < 50)))
  const alOtro = (cual: 0 | 1, i: number, d: number) => {
    const [x, z] = [puntos[i][0] + costado[i][0] * d, puntos[i][1] + costado[i][1] * d]
    return Math.min(Infinity, ...cercanos[cual][i].map(([a, b]) => Math.hypot(a - x, b - z)))
  }
  // el pretil va hacia el vacío; del lado del cerro no hace falta, ahí está la pared, y en un cruce estorbaría
  const vacio = [-1, 1].map((lado) => {
    const v = puntos.map((_, i) => {
      const cruce = Math.min(alOtro(0, i, lado * 17), alOtro(1, i, lado * 17))
      return (1 - THREE.MathUtils.smoothstep(suelo(i, lado * BORDE), 0.4, 1.7)) * THREE.MathUtils.smoothstep(cruce, 19, 24)
    })
    return v.map((_, i) => {
      const cerca = v.slice(Math.max(0, i - 4), i + 5)
      return cerca.reduce((a, b) => a + b, 0) / cerca.length
    })
  })
  let andado = 0
  for (let i = 0; i < n; i++) {
    const [nx, nz] = costado[i]
    const [x, z, cota] = puntos[i]
    if (i) andado += Math.hypot(x - puntos[i - 1][0], z - puntos[i - 1][1])
    // en las puntas el pretil baja: por ahí entran y salen los camiones
    const punta = Math.min(1, Math.min(i, n - 1 - i) / 4)
    CORTE.forEach(([d, y, v], j) => {
      const k = i * m + j
      const cruce = alOtro(0, i, d)
      let alto = y > 1 ? 0.35 + (y - 0.35) * punta * vacio[d < 0 ? 0 : 1][i] : y
      // la orilla se hunde en el suelo, esté a la altura que esté: no queda en el aire ni asoma sobre los bancos
      if (Math.abs(d) > BORDE) alto = Math.min(-0.3, suelo(i, d)) - 2.2
      // al llegar a un camino que manda, este toma su pendiente y pasa por debajo de su calzada
      else if (cruce < 34) alto += suelo(i, d) * (1 - THREE.MathUtils.smoothstep(cruce, 17, 34))
      alto -= 1.6 * (1 - THREE.MathUtils.smoothstep(cruce, 13, 17))
      pos.set([x + nx * d, yDe(r, cota) + alto, z + nz * d], k * 3)
      uv.set([andado / LARGO_TEXTURA, v], k * 2)
    })
  }
  const idx: number[] = []
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < m - 1; j++) {
      const a = i * m + j
      idx.push(a, a + 1, a + m, a + m, a + 1, a + m + 1)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  // el orden de las caras depende del sentido del camino: que miren hacia arriba
  const normal = g.getAttribute('normal')
  let arriba = 0
  for (let k = 5; k < n * m; k += m) arriba += normal.getY(k)
  if (arriba < 0) {
    g.setIndex(idx.map((_, k) => idx[k - (k % 3) + [0, 2, 1][k % 3]]))
    g.computeVertexNormals()
  }
  const malla = new THREE.Mesh(g, material)
  malla.receiveShadow = true
  malla.castShadow = true
  return malla
}
