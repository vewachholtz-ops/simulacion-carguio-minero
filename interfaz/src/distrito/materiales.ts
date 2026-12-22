// Los materiales de las instalaciones. Las texturas se pintan en un lienzo al cargar (plancha, loza, parrilla, roca,
// espuma), siempre iguales; `paso` dice cada cuántos metros se repite cada una. Los que reflejan toman el cielo de la escena.
import * as THREE from 'three'

/** Un azar parejo y repetible. */
function azarDe(semilla: number) {
  let s = semilla >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

type Pintar = (g: CanvasRenderingContext2D, lado: number, azar: () => number) => void

function textura(lado: number, semilla: number, pintar: Pintar) {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = c.height = lado
  pintar(c.getContext('2d')!, lado, azarDe(semilla))
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

interface Opciones {
  roughness?: number
  metalness?: number
  /** Cuánto refleja el cielo, de 0 a 1. */
  refleja?: number
  emissive?: string
  emissiveIntensity?: number
  transparent?: boolean
  opacity?: number
  polygonOffset?: boolean
  polygonOffsetFactor?: number
  alphaTest?: number
  side?: THREE.Side
  depthWrite?: boolean
}

function material(base: { color?: string; map?: THREE.Texture | null; paso?: number }, { refleja = 0, ...o }: Opciones = {}) {
  const m = new THREE.MeshStandardMaterial({ color: base.color ?? '#ffffff', map: base.map ?? null, roughness: 0.8, metalness: 0, ...o })
  m.userData = { paso: base.paso ?? 8, refleja }
  return m
}
const liso = (color: string, roughness = 0.8, metalness = 0, o: Opciones = {}) => material({ color }, { roughness, metalness, ...o })

/** Plancha acanalada: líneas finas a lo largo, con algo de polvo del desierto abajo. */
const acanalado = (color: string, polvo = 0.22) =>
  material(
    {
      paso: 8,
      map: textura(64, 1, (g, lado) => {
        g.fillStyle = color
        g.fillRect(0, 0, lado, lado)
        for (let x = 0; x < lado; x += 8) {
          g.fillStyle = 'rgba(0,0,0,0.13)'
          g.fillRect(x, 0, 2, lado)
          g.fillStyle = 'rgba(255,255,255,0.12)'
          g.fillRect(x + 4, 0, 2, lado)
        }
        const grad = g.createLinearGradient(0, 0, 0, lado)
        grad.addColorStop(0, 'rgba(160,120,85,0)')
        grad.addColorStop(1, `rgba(160,120,85,${polvo})`)
        g.fillStyle = grad
        g.fillRect(0, 0, lado, lado)
      }),
    },
    { roughness: 0.6 },
  )

/** Un grano parejo sobre un color, para que nada se vea de plástico. */
function grano(g: CanvasRenderingContext2D, lado: number, azar: () => number, fuerza: number, cuantos = lado * 14) {
  for (let i = 0; i < cuantos; i++) {
    const claro = azar() > 0.5
    g.fillStyle = claro ? `rgba(255,255,255,${azar() * fuerza})` : `rgba(0,0,0,${azar() * fuerza})`
    const r = 1 + azar() * 2
    g.fillRect(azar() * lado, azar() * lado, r, r)
  }
}

/** Piedras sueltas de varios tamaños, con su luz y su sombra. */
function piedras(g: CanvasRenderingContext2D, lado: number, azar: () => number, tonos: string[], cuantas: number, r0: number, r1: number) {
  for (let i = 0; i < cuantas; i++) {
    const r = r0 + (r1 - r0) * azar() ** 2.2
    const [cx, cy] = [azar() * lado, azar() * lado]
    const n = 6 + Math.floor(azar() * 3)
    const forma = Array.from({ length: n }, (_, k) => {
      const a = (k / n) * Math.PI * 2 + azar() * 0.5
      const q = r * (0.72 + azar() * 0.4)
      return [Math.cos(a) * q, Math.sin(a) * q * 0.85]
    })
    const tono = tonos[Math.floor(azar() * tonos.length)]
    // se repite al otro lado cuando toca el borde: así no se nota la costura
    for (const ox of [-lado, 0, lado])
      for (const oy of [-lado, 0, lado]) {
        if (cx + ox < -r1 || cx + ox > lado + r1 || cy + oy < -r1 || cy + oy > lado + r1) continue
        const trazo = (dx: number, dy: number, color: string) => {
          g.beginPath()
          forma.forEach(([x, y], k) => (k ? g.lineTo(cx + ox + x + dx, cy + oy + y + dy) : g.moveTo(cx + ox + x + dx, cy + oy + y + dy)))
          g.closePath()
          g.fillStyle = color
          g.fill()
        }
        trazo(r * 0.16, r * 0.2, 'rgba(24,17,12,0.5)')
        trazo(0, 0, tono)
        // la cara de arriba, al sol; la de abajo, en sombra
        if (r > 2.4) {
          g.save()
          g.clip()
          const luz = g.createLinearGradient(cx + ox - r * 0.6, cy + oy - r * 0.8, cx + ox + r * 0.6, cy + oy + r * 0.8)
          luz.addColorStop(0, 'rgba(255,238,214,0.2)')
          luz.addColorStop(0.5, 'rgba(255,238,214,0)')
          luz.addColorStop(1, 'rgba(20,12,6,0.3)')
          g.fillStyle = luz
          g.fillRect(cx + ox - r * 1.3, cy + oy - r * 1.3, r * 2.6, r * 2.6)
          g.restore()
        }
      }
  }
}

/** Casi todas del mismo café grisáceo; de vez en cuando una oxidada o una verdosa. */
const TONOS_ROCA = ['#7a6d60', '#73675a', '#807365', '#6c6054', '#87796a', '#776a5d', '#7c7166', '#75695e', '#7e6f5f', '#7f6750', '#727568']

export const MAT = {
  // ---- edificios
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
  techoVerde: acanalado('#7fbf86', 0.05),
  techoCeleste: acanalado('#a9c4dd', 0.05),
  galeria: acanalado('#b9bcba', 0.1),
  // ---- suelos y obras
  hormigon: material(
    { paso: 8, map: textura(256, 7, (g, l, a) => {
      g.fillStyle = '#b3a797'
      g.fillRect(0, 0, l, l)
      grano(g, l, a, 0.07)
      g.fillStyle = 'rgba(60,50,40,0.16)'
      for (const y of [0, 128]) g.fillRect(0, y, l, 1.5)
      g.fillStyle = 'rgba(60,50,40,0.1)'
      for (const x of [0, 85, 170]) g.fillRect(x, 0, 1.5, l)
    }) },
    { roughness: 0.95 },
  ),
  loza: material(
    { paso: 10, map: textura(256, 11, (g, l, a) => {
      g.fillStyle = '#a79f92'
      g.fillRect(0, 0, l, l)
      grano(g, l, a, 0.08)
      for (let i = 0; i < 9; i++) {
        const r = 16 + a() * 34
        const [x, y] = [a() * l, a() * l]
        const gr = g.createRadialGradient(x, y, 0, x, y, r)
        gr.addColorStop(0, `rgba(70,58,46,${0.1 + a() * 0.1})`)
        gr.addColorStop(1, 'rgba(70,58,46,0)')
        g.fillStyle = gr
        g.fillRect(0, 0, l, l)
      }
      g.fillStyle = 'rgba(50,42,34,0.42)'
      for (const k of [0, 128]) {
        g.fillRect(k, 0, 1.6, l)
        g.fillRect(0, k, l, 1.6)
      }
    }) },
    { roughness: 0.95 },
  ),
  patio: material({ paso: 12, map: textura(256, 13, (g, l, a) => {
    g.fillStyle = '#6b645c'
    g.fillRect(0, 0, l, l)
    grano(g, l, a, 0.1, l * 26)
  }) }, { roughness: 0.98 }),
  ripio: material({ paso: 14, map: textura(256, 17, (g, l, a) => {
    g.fillStyle = '#a98d70'
    g.fillRect(0, 0, l, l)
    piedras(g, l, a, ['#b0967a', '#9c8166', '#b9a184', '#a38a70'], 500, 1.2, 4)
    grano(g, l, a, 0.08)
  }) }, { roughness: 0.99 }),
  tierra: liso('#b18e6c', 0.98),
  /** Los paneles de hormigón de un muro de tierra armada. */
  panelTierra: material({ paso: 7.2, map: textura(256, 19, (g, l, a) => {
    for (let j = 0; j < 4; j++)
      for (let i = -1; i < 4; i++) {
        const t = 172 + Math.floor(a() * 22)
        g.fillStyle = `rgb(${t},${t - 10},${t - 24})`
        const x = i * 64 + (j % 2) * 32
        g.fillRect(x, j * 64, 64, 64)
        g.strokeStyle = 'rgba(50,42,34,0.5)'
        g.lineWidth = 2
        g.strokeRect(x, j * 64, 64, 64)
        g.fillStyle = 'rgba(255,255,255,0.06)'
        g.fillRect(x + 3, j * 64 + 3, 58, 4)
      }
    grano(g, l, a, 0.06)
  }) }, { roughness: 0.96 }),
  /** La cara de un corte: lo que se abrió para mirar adentro. */
  corte: material({ paso: 2.4, map: textura(64, 23, (g, l) => {
    g.fillStyle = '#d8604a'
    g.fillRect(0, 0, l, l)
    g.strokeStyle = 'rgba(255,235,225,0.55)'
    g.lineWidth = 3
    for (let k = -l; k < l * 2; k += 16) {
      g.beginPath()
      g.moveTo(k, 0)
      g.lineTo(k + l, l)
      g.stroke()
    }
  }) }, { roughness: 0.85 }),
  peligro: material({ paso: 2, map: textura(64, 29, (g, l) => {
    g.fillStyle = '#e3b12b'
    g.fillRect(0, 0, l, l)
    g.fillStyle = '#26241f'
    for (let k = -l; k < l * 2; k += 32) {
      g.beginPath()
      g.moveTo(k, 0)
      g.lineTo(k + 16, 0)
      g.lineTo(k + 16 + l, l)
      g.lineTo(k + l, l)
      g.fill()
    }
  }) }, { roughness: 0.7 }),
  parrilla: material({ paso: 1.6, map: textura(64, 31, (g, l) => {
    g.clearRect(0, 0, l, l)
    g.fillStyle = '#9aa1a3'
    for (let x = 0; x < l; x += 8) g.fillRect(x, 0, 3.4, l)
    g.fillStyle = '#7e8587'
    for (const y of [0, 32]) g.fillRect(0, y, l, 5)
  }) }, { roughness: 0.6, metalness: 0.3, alphaTest: 0.3, side: THREE.DoubleSide }),
  // ---- metales y pinturas
  acero: liso('#b4babd', 0.5, 0.35, { refleja: 0.5 }),
  aceroOscuro: liso('#5e656a', 0.55, 0.3, { refleja: 0.4 }),
  aceroGastado: material({ paso: 6, map: textura(256, 53, (g, l, a) => {
    g.fillStyle = '#8f8c86'
    g.fillRect(0, 0, l, l)
    grano(g, l, a, 0.08)
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = a() > 0.5 ? `rgba(230,228,220,${0.05 + a() * 0.16})` : `rgba(40,34,28,${0.05 + a() * 0.16})`
      g.lineWidth = 0.6 + a() * 1.6
      const [x, y] = [a() * l, a() * l]
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + (a() - 0.5) * 16, y + 20 + a() * 70)
      g.stroke()
    }
  }) }, { roughness: 0.55, metalness: 0.35, refleja: 0.25 }),
  cromo: liso('#dfe3e4', 0.2, 0.95, { refleja: 1 }),
  tanque: liso('#e2e3e0', 0.42, 0.08, { refleja: 0.35 }),
  tanqueOscuro: liso('#565b5b', 0.6, 0.05),
  oxido: liso('#8d5c3f', 0.9),
  cobre: liso('#d07f52', 0.34, 0.85, { refleja: 1 }),
  bronce: liso('#a9803f', 0.4, 0.7, { refleja: 0.8 }),
  equipo: liso('#e0a92c', 0.5, 0.1, { refleja: 0.35 }),
  amarillo: liso('#e2b02f', 0.6),
  naranja: liso('#d2662e', 0.6),
  azul: liso('#3f6fa8', 0.55),
  azulMaquina: liso('#2b61a3', 0.42, 0.1, { refleja: 0.4 }),
  verdeMaquina: liso('#2c7a63', 0.42, 0.1, { refleja: 0.4 }),
  rojoMaquina: liso('#b8402e', 0.45, 0.08, { refleja: 0.35 }),
  amarilloMaquina: liso('#e3ae24', 0.45, 0.08, { refleja: 0.35 }),
  grisMaquina: liso('#8d969a', 0.46, 0.15, { refleja: 0.4 }),
  cremaMaquina: liso('#e6dfca', 0.5, 0.05, { refleja: 0.3 }),
  blanco: liso('#f0efea', 0.6),
  aguaMaquina: liso('#3c8f8a', 0.45, 0.05, { refleja: 0.3 }),
  ventana: liso('#cfe2ec', 0.3, 0, { emissive: '#bcd6e6', emissiveIntensity: 0.35 }),
  goma: liso('#26272a', 0.92),
  vidrio: liso('#2c3a45', 0.12, 0.5, { refleja: 1 }),
  piel: liso('#c58f6c', 0.8),
  mezclilla: liso('#31435c', 0.9),
  luz: liso('#fff6dd', 0.4, 0, { emissive: '#ffe7ae', emissiveIntensity: 0.9 }),
  baliza: liso('#ff5a3c', 0.4, 0, { emissive: '#ff3a1c', emissiveIntensity: 1.6 }),
  balizaVerde: liso('#4fd08a', 0.4, 0, { emissive: '#2fc777', emissiveIntensity: 1.1 }),
  // ---- lo que se procesa
  mineral: material({ paso: 9, map: textura(256, 37, (g, l, a) => {
    g.fillStyle = '#61564b'
    g.fillRect(0, 0, l, l)
    grano(g, l, a, 0.22, l * 40)
    // el fino abajo, los bolones encima y algo de fino que los tapa
    piedras(g, l, a, TONOS_ROCA, 1500, 1.5, 6)
    piedras(g, l, a, TONOS_ROCA, 300, 4, 15)
    piedras(g, l, a, TONOS_ROCA, 520, 1.2, 3.4)
  }) }, { roughness: 1 }),
  roca: material({ paso: 9, map: textura(128, 59, (g, l, a) => {
    g.fillStyle = '#857868'
    g.fillRect(0, 0, l, l)
    grano(g, l, a, 0.16, l * 30)
  }) }, { roughness: 1 }),
  mineralFino: material({ paso: 5, map: textura(256, 41, (g, l, a) => {
    g.fillStyle = '#6b6056'
    g.fillRect(0, 0, l, l)
    piedras(g, l, a, TONOS_ROCA, 1500, 1.2, 6)
  }) }, { roughness: 1 }),
  /** El concentrado de cobre: un polvo fino, casi negro, con algo de verde. */
  concentrado: material({ paso: 4, map: textura(128, 83, (g, l, a) => {
    g.fillStyle = '#4d5248'
    g.fillRect(0, 0, l, l)
    grano(g, l, a, 0.2, l * 46)
  }) }, { roughness: 0.92, metalness: 0.08 }),
  /** Una calle de asfalto, con su línea al medio (la textura va a lo ancho en v). */
  asfalto: material({ paso: 10, map: textura(256, 89, (g, l, a) => {
    g.fillStyle = '#5a5856'
    g.fillRect(0, 0, l, l)
    grano(g, l, a, 0.1, l * 30)
    g.fillStyle = 'rgba(214,190,150,0.35)'
    g.fillRect(0, 0, l, 14)
    g.fillRect(0, l - 14, l, 14)
    g.fillStyle = 'rgba(240,238,228,0.75)'
    g.fillRect(l * 0.1, l / 2 - 4, l * 0.45, 8)
  }) }, { roughness: 0.95 }),
  casco: liso('#23344a', 0.5, 0.05, { refleja: 0.3 }),
  cubierta: liso('#8a4a3a', 0.75),
  /** La cinta con su carga: goma a los lados y mineral al medio. Se corre a lo largo (en u) para que avance. */
  cinta: material({ paso: 6, map: textura(256, 43, (g, l, a) => {
    g.fillStyle = '#5d534a'
    g.fillRect(0, 0, l, l)
    piedras(g, l, a, TONOS_ROCA, 900, 2, 10)
    for (const [y, h] of [[0, 44], [l - 44, 44]]) {
      g.fillStyle = '#292a2d'
      g.fillRect(0, y, l, h)
    }
    for (const y of [44, l - 44]) {
      const gr = g.createLinearGradient(0, y - 12, 0, y + 12)
      gr.addColorStop(0, y === 44 ? 'rgba(41,42,45,0.9)' : 'rgba(0,0,0,0)')
      gr.addColorStop(0.5, 'rgba(20,18,16,0.6)')
      gr.addColorStop(1, y === 44 ? 'rgba(0,0,0,0)' : 'rgba(41,42,45,0.9)')
      g.fillStyle = gr
      g.fillRect(0, y - 12, l, 24)
    }
  }) }, { roughness: 1 }),
  correa: liso('#3d4145', 0.8),
  /** La espuma de la flotación: burbujas oscuras y brillantes cargadas de cobre. */
  espuma: material({ paso: 4, map: textura(256, 47, (g, l, a) => {
    g.fillStyle = '#4c524d'
    g.fillRect(0, 0, l, l)
    for (let i = 0; i < 900; i++) {
      const r = 2.5 + a() ** 2 * 13
      const [cx, cy] = [a() * l, a() * l]
      for (const ox of [-l, 0, l])
        for (const oy of [-l, 0, l]) {
          const [x, y] = [cx + ox, cy + oy]
          if (x < -r || x > l + r || y < -r || y > l + r) continue
          const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.08, x, y, r)
          gr.addColorStop(0, 'rgba(214,220,205,0.95)')
          gr.addColorStop(0.22, 'rgba(120,130,118,0.9)')
          gr.addColorStop(0.8, 'rgba(66,72,66,0.92)')
          gr.addColorStop(1, 'rgba(38,42,38,0.95)')
          g.fillStyle = gr
          g.beginPath()
          g.arc(x, y, r, 0, Math.PI * 2)
          g.fill()
        }
    }
  }) }, { roughness: 0.32, metalness: 0.12, refleja: 0.5 }),
  /** El espejo de un espesador: turbio al centro, donde entra la pulpa, y claro hacia el borde. La textura cubre el disco. */
  aguaEspesador: material({ map: textura(512, 61, (g, l, a) => {
    const gr = g.createRadialGradient(l / 2, l / 2, l * 0.04, l / 2, l / 2, l / 2)
    gr.addColorStop(0, '#7b7460')
    gr.addColorStop(0.16, '#6a7463')
    gr.addColorStop(0.42, '#3f7468')
    gr.addColorStop(0.8, '#2c756b')
    gr.addColorStop(1, '#2a6b62')
    g.fillStyle = gr
    g.fillRect(0, 0, l, l)
    for (let i = 0; i < 420; i++) {
      const [ang, r] = [a() * Math.PI * 2, (0.08 + a() * 0.4) * l]
      g.strokeStyle = `rgba(${a() > 0.5 ? '225,232,215' : '20,45,42'},${0.03 + a() * 0.07})`
      g.lineWidth = 1 + a() * 3
      g.beginPath()
      g.arc(l / 2, l / 2, r, ang, ang + 0.15 + a() * 0.7)
      g.stroke()
    }
  }) }, { roughness: 0.14, metalness: 0.05, refleja: 0.55 }),
  /** El de concentrado: gris oscuro, casi negro, con algo de espuma. */
  aguaConcentrado: material({ map: textura(512, 67, (g, l, a) => {
    const gr = g.createRadialGradient(l / 2, l / 2, l * 0.04, l / 2, l / 2, l / 2)
    gr.addColorStop(0, '#5b5a50')
    gr.addColorStop(0.25, '#3f4a45')
    gr.addColorStop(0.7, '#2c4a46')
    gr.addColorStop(1, '#274641')
    g.fillStyle = gr
    g.fillRect(0, 0, l, l)
    for (let i = 0; i < 520; i++) {
      const [ang, r] = [a() * Math.PI * 2, (0.06 + a() * 0.42) * l]
      g.strokeStyle = `rgba(${a() > 0.4 ? '190,190,170' : '15,25,24'},${0.04 + a() * 0.1})`
      g.lineWidth = 1 + a() * 4
      g.beginPath()
      g.arc(l / 2, l / 2, r, ang, ang + 0.1 + a() * 0.5)
      g.stroke()
    }
  }) }, { roughness: 0.16, metalness: 0.05, refleja: 0.5 }),
  pulpaMolino: liso('#5d5a50', 0.22, 0.05, { refleja: 0.4 }),
  pulpa: liso('#26433f', 0.16, 0.1, { refleja: 0.5 }),
  agua: liso('#1d5746', 0.1, 0.1, { transparent: true, opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }),
  solucion: liso('#16211f', 0.12, 0.1, { polygonOffset: true, polygonOffsetFactor: -2 }),
  verde: liso('#3f8a6c', 0.3),
  aguaVerde: liso('#22392d', 0.1, 0.1),
  aguaTurquesa: liso('#2a5a52', 0.1, 0.1),
  aguaOliva: liso('#7d7b4a', 0.2, 0.05),
  aguaClara: liso('#a9c7bd', 0.15, 0.05),
  electrolito: liso('#2f7fae', 0.12, 0.1, { refleja: 0.5 }),
  organico: liso('#c98a2d', 0.18, 0.05, { refleja: 0.4 }),
  /** La superficie de una pila de lixiviación, seca y mojada. */
  pila: material({ paso: 11, map: textura(256, 71, (g, l, a) => {
    g.fillStyle = '#a58d74'
    g.fillRect(0, 0, l, l)
    piedras(g, l, a, ['#ab927a', '#98816a', '#b39d85', '#8f7c69', '#9aa08d'], 900, 1.2, 5)
  }) }, { roughness: 1 }),
  pilaMojada: material({ paso: 11, map: textura(256, 73, (g, l, a) => {
    g.fillStyle = '#6f6a58'
    g.fillRect(0, 0, l, l)
    piedras(g, l, a, ['#746f5c', '#666552', '#7b7a62', '#5f6b5c', '#6b7767'], 900, 1.2, 5)
  }) }, { roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1 }),
  arena: material({ paso: 9, map: textura(256, 79, (g, l, a) => {
    g.fillStyle = '#b9ab95'
    g.fillRect(0, 0, l, l)
    grano(g, l, a, 0.1, l * 24)
  }) }, { roughness: 1 }),
  solucionRica: liso('#1f6fa6', 0.12, 0.05, { refleja: 0.6 }),
  organicoLiquido: liso('#b9791f', 0.14, 0.05, { refleja: 0.5 }),
  electrolitoCano: liso('#2f7fae', 0.45, 0.05, { refleja: 0.3 }),
  azulClaro: liso('#a9cfe4', 0.45, 0.05, { refleja: 0.3 }),
  geomembrana: liso('#33363c', 0.45, 0.05),
}
export type NombreMaterial = keyof typeof MAT

/** Pone el cielo en los materiales que reflejan; `fuerza` baja de noche. */
export function reflejar(cielo: THREE.Texture | null, fuerza: number) {
  for (const m of Object.values(MAT)) {
    const k = m.userData.refleja as number
    if (!k) continue
    m.envMap = cielo
    m.envMapIntensity = k * fuerza
    m.needsUpdate = true
  }
}
