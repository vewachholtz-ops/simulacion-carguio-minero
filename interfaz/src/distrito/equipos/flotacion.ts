// La flotación: las filas de celdas, con su espuma cargada de cobre, sus agitadores y sus canaletas; y las columnas de
// limpieza con el molino de remolienda.
import * as THREE from 'three'
import { MAT } from '../materiales'
import type { Modelo } from './modelo'
import { Obra, lugar, repetir, type V3 } from './obra'

/** Un disco con la textura en metros, que se puede girar solo. */
function disco(r: number, mat: THREE.Material) {
  const g = new THREE.CircleGeometry(r, 36)
  g.rotateX(-Math.PI / 2)
  const p = g.getAttribute('position')
  const uv = g.getAttribute('uv')
  const paso = (mat.userData.paso as number) ?? 4
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / paso, p.getZ(i) / paso)
  return g
}

export function flotacion(codigo: string, filas = 2, cuantas = 8, r = 6.2): Modelo {
  const paso = r * 2 + 2.4
  const entre = r * 2 + 7
  const alto = 8.6
  const largo = (cuantas - 1) * paso
  const zDe = (f: number) => (f - (filas - 1) / 2) * entre
  const o = new Obra()
  const [W, D] = [largo + r * 2 + 34, filas * entre + 10]
  o.caja('loza', W, 9, D, 2, -8.75, 0)

  for (let f = 0; f < filas; f++) {
    const z = zDe(f)
    const [x0, x1] = [-largo / 2 - r, largo / 2 + r]
    // el cajón donde llega la pulpa y el de las colas
    o.caja('aguaMaquina', 4.2, alto + 0.9, 5.4, x0 - 2.6, 0.25, z).caja('pulpaMolino', 3.6, 0.2, 4.8, x0 - 2.6, alto + 1.05, z)
    o.cano('grisMaquina', [[x0 - 2.6, alto + 5, z], [x0 - 2.6, alto + 1.6, z]], 0.7).cano('grisMaquina', [[x0 - 2.6, alto + 5, z], [x0 - 9, alto + 5, z]], 0.7)
    o.caja('aguaMaquina', 3.6, alto - 0.6, 4.4, x1 + 2.2, 0.25, z).cano('grisMaquina', [[x1 + 4, 2, z], [x1 + 9, 2, z], [x1 + 9, 1, z + 2]], 0.7)
    // la canaleta que junta la espuma, al frente de cada fila
    const zc = z + r + 1.5
    o.prisma('grisMaquina', [[x0, 4.4], [x0, 6.2], [x0 + 0.1, 6.2], [x0 + 0.1, 4.6], [x1 + 3, 3.9], [x1 + 3, 5.6], [x1 + 3.1, 5.6], [x1 + 3.1, 3.7]], zc - 0.75, zc - 0.65)
    o.prisma('grisMaquina', [[x0, 4.4], [x0, 6.2], [x1 + 3.1, 5.6], [x1 + 3.1, 3.7]], zc + 0.65, zc + 0.75)
    o.cara('espuma', [[x0, 5.6, zc + 0.65], [x1 + 3, 5, zc + 0.65], [x1 + 3, 5, zc - 0.65], [x0, 5.6, zc - 0.65]])
    o.cano('naranja', [[x1 + 3.4, 4.6, zc], [x1 + 5.4, 4.6, zc], [x1 + 5.4, 1, zc], [x1 + 12, 1, zc]], 0.5)
    // el pasillo para mirar la espuma, y la cañería de aire
    o.pasarela([x0 - 1, alto + 0.5, zc + 1.7], [x1 + 1, alto + 0.5, zc + 1.7], 1.9)
    for (let i = 0; i <= cuantas; i++) o.viga('acero', [-largo / 2 - r + i * paso, 0.2, zc + 2.6], [-largo / 2 - r + i * paso, alto + 0.3, zc + 2.6], 0.3)
    o.cano('blanco', [[x0 - 6, alto + 3.9, z - r - 0.7], [x1, alto + 3.9, z - r - 0.7]], 0.42)
    for (let i = 0; i < cuantas; i += 2) o.viga('acero', [-largo / 2 + i * paso, 0.2, z - r - 1.1], [-largo / 2 + i * paso, alto + 3.5, z - r - 1.1], 0.26)
  }
  // los sopladores de aire, la escala y el puesto del operador
  const xi = -largo / 2 - r - 6
  o.cano('blanco', [[xi, alto + 3.9, zDe(0) - r - 0.7], [xi, alto + 3.9, zDe(filas - 1) - r - 0.7]], 0.55).cano('blanco', [[xi, alto + 3.9, zDe(0) - r - 0.7], [xi, 3, zDe(0) - r - 0.7], [xi - 2.2, 3, zDe(0) - r - 0.7]], 0.55)
  for (const k of [0, 1]) {
    o.en({ x: xi - 5, y: 0.25, z: zDe(0) - r + 1 + k * 5.6 }, () => {
      o.caja('hormigon', 7, 0.5, 3.6).cil('azulMaquina', 1.5, 1.4, 1.4, 2.2, 0, { eje: 'x', lados: 26 }).cil('blanco', 0.6, 1.6, 2.7, 2.2, 0, { eje: 'x', lados: 16 }).motor(-1.7, 0.5, 0, 1, 2.6, 'verdeMaquina')
    })
  }
  const xe = largo / 2 + r + 1
  const zp = zDe(filas - 1) + r + 3.2
  o.escala([xe + 9.6, 0.3, zp], [xe + 1, alto + 0.5, zp], 1.2)
  o.letrero(codigo, 2, -largo / 2 + paso, 1.2, zDe(filas - 1) + r + 0.35)
  o.persona(-paso * 0.6, alto + 0.5, zDe(filas - 1) + r + 3.4, 200).persona(paso * 1.4, alto + 0.5, zDe(filas - 1) + r + 3, 170, 'balizaVerde').persona(xe + 4, 0.3, zDe(filas - 1) + r + 5, 210)

  // ---- una celda, que se repite
  const c = new Obra()
  c.caja('hormigon', r * 1.7, 0.6, r * 1.7, 0, 0.2, 0)
  c.torno('aguaMaquina', [[0, 0.8], [r, 0.8], [r, alto], [r - 0.16, alto], [r - 0.16, alto - 1]], 0, 0, 0, { lados: 44 })
  c.aro('aguaMaquina', r + 0.06, 0.14, 0, alto, 0, { seg: 44, lados: 6 }).aro('aguaMaquina', r + 0.05, 0.1, 0, 3.6, 0, { seg: 44, lados: 6 })
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2
    c.barra('aguaMaquina', [Math.cos(a) * (r + 0.1), 0.8, Math.sin(a) * (r + 0.1)], [Math.cos(a) * (r + 0.1), alto, Math.sin(a) * (r + 0.1)], 0.12, 0.24)
  }
  // el cono que empuja la espuma hacia afuera y la canaleta interior
  c.torno('acero', [[r * 0.2, alto + 1.2], [r * 0.46, alto - 0.6]], 0, 0, 0, { lados: 30 })
  c.torno('acero', [[r * 0.72, alto - 0.5], [r * 0.72, alto - 0.05], [r * 0.7, alto - 0.05], [r * 0.7, alto - 0.5]], 0, 0, 0, { lados: 36 })
  // el puente con el reductor, la correa y el motor
  for (const s of [-0.75, 0.75]) c.viga('aceroOscuro', [s, alto + 1.5, -r - 0.4], [s, alto + 1.5, r + 0.4], 0.44)
  for (const s of [-1, 1]) c.barra('aceroOscuro', [-0.75, alto, s * r], [-0.75, alto + 1.4, s * r], 0.24).barra('aceroOscuro', [0.75, alto, s * r], [0.75, alto + 1.4, s * r], 0.24)
  c.cil('grisMaquina', 0.95, 1.5, 0, alto + 1.7, 0, { r2: 0.75, lados: 20 }).cil('cromo', 0.2, 2.4, 0, alto - 0.6, 0, { lados: 10 })
  c.caja('amarilloMaquina', 1.5, 0.6, 3.3, 0, alto + 3.2, -0.9).cil('azulMaquina', 0.6, 2, 0, alto + 1.4, -2.1, { lados: 18 }).cil('aceroOscuro', 0.64, 0.24, 0, alto + 1.2, -2.1, { lados: 18 })
  c.cano('blanco', [[0, alto + 3.9, -r - 0.7], [0, alto + 3, -r - 0.7], [0, alto + 2.6, -2.9], [0, alto + 2.6, -0.9]], 0.2, false).caja('rojoMaquina', 0.5, 0.5, 0.5, 0, alto + 2.9, -r - 0.7)
  // la válvula de dardo entre celda y celda, y la bajada de la espuma
  c.caja('aguaMaquina', 2.6, 4.6, 2.4, paso / 2, 0.8, -r * 0.42).cil('azulMaquina', 0.26, 1.3, paso / 2 - 0.5, 6, -r * 0.42, { lados: 12 }).cil('azulMaquina', 0.26, 1.3, paso / 2 + 0.5, 6, -r * 0.42, { lados: 12 })
  for (const s of [-0.5, 0.5]) c.cil('cromo', 0.07, 1, paso / 2 + s, 5.2, -r * 0.42, { lados: 8 })
  c.cara('grisMaquina', [[-0.8, alto - 0.3, r - 0.1], [0.8, alto - 0.3, r - 0.1], [0.8, 6, r + 1.3], [-0.8, 6, r + 1.3]], true)
  const centros: V3[] = []
  for (let f = 0; f < filas; f++) for (let i = 0; i < cuantas; i++) centros.push([-largo / 2 + i * paso, 0, zDe(f)])

  const grupo = o.listo(codigo)
  grupo.add(...repetir(c.listo(), centros.map((p) => lugar(...p))).children)
  // la espuma de cada celda gira despacio
  const espumas = new THREE.InstancedMesh(disco(r - 0.18, MAT.espuma), MAT.espuma, centros.length)
  espumas.receiveShadow = true
  espumas.frustumCulled = false
  grupo.add(espumas)
  const animar = (t: number) => {
    centros.forEach(([x, , z], i) => espumas.setMatrixAt(i, lugar(x, alto - 0.22 + 0.04 * Math.sin(t * 1.3 + i), z, ((t * 5 + i * 47) * (i % 2 ? 1 : -1)) % 360)))
    espumas.instanceMatrix.needsUpdate = true
  }
  animar(0)
  const zf = zDe(filas - 1)
  const xm = -largo / 2 + paso * Math.floor(cuantas / 2 - 1)
  return {
    grupo,
    animar,
    caja: { w: largo + r * 2 + 12, h: alto + 5, d: filas * entre, y: alto * 0.7 },
    vista: { azimut: 26, altura: 34, distancia: Math.min(118, 46 + largo * 0.56) },
    partes: [
      { nombre: 'Espuma', texto: 'El sulfuro de cobre se pega a las burbujas y sale por el borde.', en: [xm, alto, zf + r * 0.6] },
      { nombre: 'Agitador', texto: 'Un rotor al fondo mezcla la pulpa con el aire.', en: [xm + paso, alto + 3.8, zf - 0.6] },
      { nombre: 'Canaleta de concentrado', texto: 'Junta la espuma de toda la fila.', en: [xm + paso * 1.5, 5.6, zf + r + 1.5] },
      { nombre: 'Válvula de dardo', texto: 'Regula el nivel de cada celda.', en: [xm + paso * 1.5, 7.3, zf - r * 0.42] },
      { nombre: 'Aire', texto: 'Llega de los sopladores y forma las burbujas.', en: [xm - paso * 0.4, alto + 4.3, zf - r - 0.7] },
    ],
  }
}

export function columnas(codigo: string, cuantas = 4): Modelo {
  const [r, H, paso] = [2.5, 13.4, 9.4]
  const largo = (cuantas - 1) * paso
  const o = new Obra()
  o.caja('loza', largo + 34, 9, 24, -4, -8.75, 1)
  const [x0, x1] = [-largo / 2 - 4.4, largo / 2 + 4.4]
  o.plataforma(0, H + 0.2, 4.2, x1 - x0, 3)
  for (let i = 0; i <= cuantas; i++) {
    const x = x0 + ((x1 - x0) * i) / cuantas
    o.viga('acero', [x, 0.2, 5.6], [x, H, 5.6], 0.42).viga('acero', [x, H, -4.2], [x, 0.2, -4.2], 0.42).viga('acero', [x, H - 0.3, -4.2], [x, H - 0.3, 5.6], 0.36)
    if (i < cuantas) o.barra('acero', [x, 0.4, -4.2], [x + (x1 - x0) / cuantas, H * 0.6, -4.2], 0.18)
  }
  for (const y of [H - 0.3, H * 0.5]) o.viga('acero', [x0, y, -4.2], [x1, y, -4.2], 0.36).viga('acero', [x0, y, 5.6], [x1, y, 5.6], 0.36)
  // la torre de la escala
  for (let k = 0; k < 3; k++) {
    const y = (H * k) / 3
    const [a, b] = k % 2 ? [6.6, 0.4] : [0.4, 6.6]
    o.escala([x1 + 1.2 + (k % 2) * 1.5, y + 0.2, a], [x1 + 1.2 + (k % 2) * 1.5, y + H / 3 + 0.2, b], 1).plataforma(x1 + 2, y + H / 3 + 0.2, k % 2 ? -0.6 : 7.6, 3, 2, k % 2 ? 's' : 'n')
  }
  // las cañerías comunes: alimentación, agua de lavado y aire
  o.cano('naranja', [[x0 - 5, 9.6, -3.4], [x1, 9.6, -3.4]], 0.4).cano('aguaMaquina', [[x0 - 2, H + 2.2, -1.4], [x1, H + 2.2, -1.4]], 0.24).cano('blanco', [[x0 - 5, 1.6, 4.4], [x1, 1.6, 4.4]], 0.26)
  o.cano('grisMaquina', [[x0, 0.9, -5.4], [x1 + 4, 0.9, -5.4]], 0.45)
  o.letrero(codigo, 1.5, 0, 6, 5.9)
  o.persona(-2, H + 0.2, 4.6, 200).persona(4.4, 0.3, 8.4, 160, 'balizaVerde')
  // el molino vertical de remolienda
  o.en({ x: x0 - 9, z: 1 }, () => {
    o.caja('hormigon', 7, 1, 7).cil('verdeMaquina', 2.3, 8.4, 0, 1, 0, { lados: 30 })
    for (const y of [1.2, 4, 7, 9.2]) o.aro('verdeMaquina', 2.36, 0.14, 0, y, 0, { seg: 30, lados: 6 })
    o.caja('grisMaquina', 4.4, 0.5, 4.4, 0, 9.4, 0).cil('grisMaquina', 1.7, 2, 0, 9.9, 0, { r2: 1.3, lados: 24 }).cil('azulMaquina', 1.25, 3.2, 0, 11.9, 0, { lados: 24 }).cil('aceroOscuro', 1.3, 0.4, 0, 15.1, 0, { lados: 24 })
    for (const x of [-3, 3]) for (const z of [-3, 3]) o.viga('acero', [x, 1, z], [x, 9.6, z], 0.36)
    o.plataforma(0, 9.7, 3.6, 7, 2.2, 'n').cano('naranja', [[2.2, 8, -0.4], [4.2, 8, -3.4], [6, 9.6, -3.4]], 0.36, false)
    o.letrero('Remolienda', 0.8, 0, 6, 2.42)
  })
  const c = new Obra()
  c.torno('tanque', [[0.5, 0.6], [r, 2.2], [r, H], [r - 0.12, H], [r - 0.12, H - 0.8]], 0, 0, 0, { lados: 34 }).torno('tanque', [[r + 0.7, H - 1.1], [r + 0.7, H + 0.2], [r + 0.6, H + 0.2], [r + 0.6, H - 1], [r, H - 1]], 0, 0, 0, { lados: 34 })
  c.torno('espuma', [[r, H - 0.55], [r + 0.6, H - 0.55]], 0, 0, 0, { lados: 34, afuera: -1 })
  for (const y of [2.4, 5.6, 8.8]) c.aro('acero', r + 0.04, 0.09, 0, y, 0, { seg: 34, lados: 6 })
  for (let k = 0; k < 4; k++) c.viga('acero', [Math.cos(k * 1.57 + 0.78) * r, 0.2, Math.sin(k * 1.57 + 0.78) * r], [Math.cos(k * 1.57 + 0.78) * r, 2.6, Math.sin(k * 1.57 + 0.78) * r], 0.34)
  c.aro('blanco', r + 1, 0.14, 0, 3, 0, { seg: 34, lados: 8 })
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2
    const p = (q: number): V3 => [Math.cos(a) * q, 3, Math.sin(a) * q]
    c.tubo('cromo', p(r - 0.1), p(r + 1.1), 0.07, 8).tubo('rojoMaquina', p(r + 0.5), p(r + 0.78), 0.15, 8)
  }
  c.aro('aguaMaquina', r * 0.6, 0.07, 0, H + 1, 0, { seg: 26, lados: 6 }).cano('aguaMaquina', [[0, H + 2.2, -1.4], [0, H + 1, -1.4]], 0.1, false)
  c.cano('naranja', [[0, 9.6, -3.4], [0, 9.6, -r]], 0.3, false).cano('grisMaquina', [[0, 0.7, 0], [0, 0.9, -5.4]], 0.3, false).caja('blanco', 0.5, 0.9, 0.4, r * 0.7, 4.4, r * 0.8)
  const centros = Array.from({ length: cuantas }, (_, i): V3 => [-largo / 2 + i * paso, 0, 0])
  const grupo = o.listo(codigo)
  grupo.add(...repetir(c.listo(), centros.map((p) => lugar(...p))).children)
  const espumas = new THREE.InstancedMesh(disco(r - 0.14, MAT.espuma), MAT.espuma, cuantas)
  espumas.frustumCulled = false
  grupo.add(espumas)
  const animar = (t: number) => {
    centros.forEach(([x, , z], i) => espumas.setMatrixAt(i, lugar(x, H - 0.15, z, (t * 4 + i * 50) % 360)))
    espumas.instanceMatrix.needsUpdate = true
  }
  animar(0)
  return {
    grupo,
    animar,
    caja: { w: largo + 24, h: H + 3, d: 14, x: -4, y: H * 0.52 },
    vista: { azimut: 28, altura: 24, distancia: 58 },
    partes: [
      { nombre: 'Columnas', texto: 'La espuma sube 13 metros y se lava en el camino: queda el concentrado final.', en: [-largo / 2 + paso, H + 0.2, 1.4] },
      { nombre: 'Agua de lavado', texto: 'Una lluvia suave que arrastra lo que no es cobre.', en: [-largo / 2 + paso * 2, H + 2.2, -1.2] },
      { nombre: 'Inyectores de aire', texto: 'Hacen burbujas finas al fondo.', en: [-largo / 2 + paso * 2, 3, r + 1] },
      { nombre: 'Molino de remolienda', texto: 'Muele otra vez el concentrado, para soltar el cobre de la roca.', en: [x0 - 9, 7.6, 3.4] },
    ],
  }
}
