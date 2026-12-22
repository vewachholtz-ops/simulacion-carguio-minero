// Los equipos del puerto: los filtros que le sacan el agua al concentrado, la bodega techada, el cargador de barcos, los
// trenes de la desaladora y las bombas que mandan el agua a la mina. Y el barco, que no es un equipo pero está atracado.
import * as THREE from 'three'
import type { EstadoEquipo } from '../demo'
import { MAT } from '../materiales'
import { cuadrilla } from './mina'
import { type Modelo, correrTextura, materialQueCorre } from './modelo'
import { lugar, Obra, repetir, type V3 } from './obra'

/** Un filtro prensa de placas horizontales: el paquete se cierra, exprime, y se abre para botar la torta. */
export function filtro(codigo: string, estado: EstadoEquipo): Modelo {
  const o = new Obra()
  const placas = 15
  const [x, z] = [3.1, 2.3]
  // la base, las cuatro columnas y el puente de arriba con sus cilindros
  o.caja('hormigon', 9, 1.4, 6.4, 0, 0.25, 0).caja('azulMaquina', 7.4, 0.9, 5.4, 0, 1.6, 0)
  for (const a of [-x, x]) for (const b of [-z, z]) o.cil('cromo', 0.24, 8.4, a, 2.4, b, { lados: 14 }).cil('azulMaquina', 0.44, 0.8, a, 10.7, b, { lados: 14 })
  o.caja('azulMaquina', 7.4, 1.3, 5.4, 0, 9.5, 0)
  for (const a of [-1.6, 1.6]) o.cil('grisMaquina', 0.55, 1.8, a, 10.8, 0, { lados: 18 }).cil('aceroOscuro', 0.6, 0.24, a, 12.6, 0, { lados: 18 })
  // los rodillos que tensan la tela, a un lado
  for (const [y, r] of [[2.4, 0.3], [4.2, 0.22], [9.2, 0.3]] as const) o.cil('grisMaquina', r, 4.4, 4.5, y, 0, { eje: 'z', lados: 16 })
  o.cara('blanco', [[4.8, 2.4, 2], [4.8, 9.2, 2], [4.8, 9.2, -2], [4.8, 2.4, -2]], true)
  // la pulpa entra por un colector con una manguera a cada placa
  o.cano('grisMaquina', [[-6.6, 0.6, 3], [-5.2, 0.6, 3], [-5.2, 8.8, 3]], 0.3)
  // los chutes por donde cae la torta, y la correa de abajo
  for (const s of [-1, 1]) {
    o.cara('aceroGastado', [[s * 3.8, 3, 2.3], [s * 6, 1.7, 2.3], [s * 6, 1.7, -2.3], [s * 3.8, 3, -2.3]], true)
    o.caja('acero', 0.2, 1.6, 4.8, s * 6.1, 1.2, 0)
  }
  o.caja('correa', 1.6, 0.16, 15, 6.7, 1, 0.4)
  for (let k = 0; k < 9; k++) o.monton('concentrado', 0.62, 0.34, 6.7, 1.12, -6 + k * 1.6, 9)
  for (const c of [-6.8, 7.6]) o.viga('acero', [6.1, 0.3, c], [6.1, 1, c], 0.24).viga('acero', [7.3, 0.3, c], [7.3, 1, c], 0.24)
  // la plataforma de operación, la unidad hidráulica y el tablero
  o.plataforma(-0.4, 5.4, -4.6, 9.4, 2.4).escala([7.4, 0.3, -4.6], [4.2, 5.4, -4.6], 1)
  for (const a of [-4.6, 4]) o.viga('acero', [a, 0.3, -5.6], [a, 5.4, -5.6], 0.28)
  o.caja('grisMaquina', 3.2, 1.3, 2, -3.4, 0.3, 5.4).motor(-3.9, 1.6, 5.4, 0.42, 1.2, 'azulMaquina').cil('rojoMaquina', 0.3, 1.2, -2.3, 1.6, 5.8, { lados: 14 })
  o.caja('cremaMaquina', 1.8, 2.3, 0.8, 2.2, 0.3, 5.6).caja('ventana', 0.8, 0.5, 0.05, 2.2, 1.7, 6.02)
  o.letrero(codigo, 1.15, 0, 9.62, 2.72).persona(0.4, 0.3, 6.6, 170).persona(-2, 5.4, -4.6, 0, 'balizaVerde')
  if (estado !== 'operativo') cuadrilla(o, 1.6, 8.6, estado)
  const grupo = o.listo(codigo)
  // el paquete de placas: cada una con su marco, su tela y la torta que asoma
  const p = new Obra()
  p.caja('azulClaro', 6, 0.2, 4.2, 0, 0, 0).caja('blanco', 6.3, 0.05, 4.05, 0, 0.2, 0).caja('concentrado', 5.8, 0.07, 3.9, 0, -0.07, 0)
  p.cil('goma', 0.08, 1.9, -4.2, 0.1, 2.6, { eje: 'x', lados: 8 })
  const paquete = repetir(
    p.listo(),
    Array.from({ length: placas }, () => new THREE.Matrix4()),
  )
  grupo.add(paquete)
  const m = new THREE.Matrix4()
  const abrir = (cuanto: number) => {
    const paso = 0.3 + 0.14 * cuanto
    for (let i = 0; i < placas; i++) {
      m.makeTranslation(0, 2.65 + i * paso + (cuanto ? 0 : 0), 0)
      for (const c of paquete.children as THREE.InstancedMesh[]) c.setMatrixAt(i, m)
    }
    for (const c of paquete.children as THREE.InstancedMesh[]) {
      c.instanceMatrix.needsUpdate = true
      c.computeBoundingSphere()
    }
  }
  // en mantención queda abierto: así se cambian las telas
  abrir(estado === 'mantencion' ? 1 : 0)
  const fase = Number(codigo.slice(-1)) * 0.31
  return {
    grupo,
    animar: (t) => {
      // un ciclo: cerrado casi todo el tiempo, y se abre un rato para botar la torta
      const c = (t / 16 + fase) % 1
      abrir(THREE.MathUtils.smoothstep(c, 0.72, 0.8) - THREE.MathUtils.smoothstep(c, 0.92, 1))
    },
    caja: { w: 16, h: 12.6, d: 13, y: 5 },
    vista: { azimut: 32, altura: 18, distancia: 34 },
    partes: [
      { nombre: 'Placas', texto: 'Entre placa y placa hay una cámara que se llena de pulpa y se exprime a unas 15 veces la presión del aire.', en: [1.4, 5.6, 2.2] },
      { nombre: 'Cilindros de cierre', texto: 'Mantienen el paquete apretado mientras filtra.', en: [1.6, 12.4, 0.4] },
      { nombre: 'Tela', texto: 'Deja pasar el agua y retiene el concentrado. Se cambia cuando se tapa o se rompe.', en: [4.8, 7.4, 1.6] },
      { nombre: 'Torta de concentrado', texto: 'Cae a la correa con 8 a 9 % de humedad: seca para embarcar, pero sin hacer polvo.', en: [6.7, 1.7, 4] },
    ],
  }
}

/** La bodega techada, por dentro: el montón largo, la correa que lo reparte desde arriba y los cargadores. */
export function bodega(codigo: string): Modelo {
  const o = new Obra()
  const largo = 128
  // el montón: una loma larga con sus dos puntas
  const n = 26
  const perfil: [number, number][] = [[-17, 0], [-13.4, 2.6], [-8, 6.4], [-3, 9.8], [0, 10.9], [3, 9.7], [8, 6.3], [13.2, 2.5], [17, 0]]
  const p = (i: number, j: number): V3 => {
    const x = -largo / 2 + (i / n) * largo
    const punta = Math.min(1, Math.min(i, n - i) / 3.2)
    const sube = Math.sin((punta * Math.PI) / 2) * (0.88 + 0.12 * Math.sin(i * 1.7) + 0.05 * Math.sin(i * 4.1 + j))
    return [x, perfil[j][1] * sube + 0.26, perfil[j][0] * (0.62 + 0.38 * Math.sin((punta * Math.PI) / 2)) + 0.6 * Math.sin(i * 1.1 + j * 2)]
  }
  for (let i = 0; i < n; i++) for (let j = 0; j + 1 < perfil.length; j++) o.cara('concentrado', [p(i, j), p(i, j + 1), p(i + 1, j + 1)]).cara('concentrado', [p(i, j), p(i + 1, j + 1), p(i + 1, j)])
  // los muros bajos que lo contienen y la correa de arriba con su carro repartidor
  for (const s of [-1, 1]) o.caja('hormigon', 150, 3.2, 0.7, 0, 0.2, s * 20.4)
  for (const z of [-1.4, 1.4]) o.barra('acero', [-80, 17.4, z], [80, 17.4, z], 0.3, 0.7)
  o.caja('correa', 158, 0.14, 1.5, 0, 17.9, 0).pasarela([-80, 17.6, 2.6], [80, 17.6, 2.6], 1.3, 'derecho')
  o.caja('amarilloMaquina', 5, 2.4, 3.6, 22, 17.9, 0).caja('grisMaquina', 1.4, 2.6, 1.4, 22, 15.2, 0)
  // la tolva por donde sale hacia el barco
  o.torno('aceroGastado', [[4.6, 4.6], [1.6, 0.8]], 72, 0, 0, { lados: 4, desde: 45 }).caja('correa', 12, 0.2, 1.6, 76, 0.7, 0)
  for (const [x, z] of [[68, -4], [76, -4], [68, 4], [76, 4]]) o.viga('acero', [x, 0.3, z], [x, 4.6, z], 0.3)
  // dos cargadores empujando
  for (const [x, z, g] of [[60, 9, 200], [-70, 6, 20]] as const)
    o.en({ x, y: 0.25, z, giro: g }, () => {
      o.caja('amarilloMaquina', 6.4, 1.7, 2.8, -0.6, 1.1, 0).caja('amarilloMaquina', 2.6, 1.4, 2.5, -3, 2.6, 0).caja('vidrio', 2, 1.7, 2.2, 0, 2.8, 0).caja('amarilloMaquina', 2.2, 0.2, 2.4, 0, 4.5, 0)
      for (const a of [-2.8, 1.8]) for (const s of [-1, 1]) o.cil('goma', 0.95, 0.8, a, 0.95, s * 1.5, { eje: 'z', lados: 18 })
      o.barra('amarilloMaquina', [1.6, 2, 0.8], [4.6, 1, 0.8], 0.3).barra('amarilloMaquina', [1.6, 2, -0.8], [4.6, 1, -0.8], 0.3)
      o.cara('aceroGastado', [[4.4, 0.2, -1.8], [4.4, 1.8, -1.8], [4.4, 1.8, 1.8], [4.4, 0.2, 1.8]], true).cara('aceroGastado', [[4.4, 0.2, -1.8], [6.2, 0.2, -1.8], [6.2, 0.2, 1.8], [4.4, 0.2, 1.8]], true).monton('concentrado', 1.4, 0.9, 5.2, 0.3, 0, 10)
    })
  for (let k = 0; k < 6; k++) o.cil('techoGris', 1.1, 0.8, -70 + k * 28, 10, -22.4, { eje: 'z', lados: 20 })
  o.letrero(codigo, 2.6, 30, 3.6, 20.9).persona(48, 0.3, 17, 200)
  const grupo = o.listo(codigo)
  // el chorro que cae del carro
  const cae = materialQueCorre(MAT.concentrado as THREE.MeshStandardMaterial)
  const c = new Obra().cil(cae, 0.35, 5.6, 22, 9.6, 0, { r2: 0.55, lados: 10, abierto: true }).listo()
  grupo.add(c)
  return {
    grupo,
    animar: (t) => {
      if (cae.map) cae.map.offset.y = (t * 1.4) % 1
    },
    caja: { w: 166, h: 20, d: 44, y: 7 },
    vista: { azimut: 32, altura: 33, distancia: 150 },
    partes: [
      { nombre: 'Concentrado', texto: 'Un polvo fino y oscuro con 36 a 41 % de cobre. Va bajo techo para que no vuele ni se moje.', en: [-20, 11.4, 0] },
      { nombre: 'Carro repartidor', texto: 'Recorre la bodega y va dejando el concentrado a lo largo del montón.', en: [22, 20.4, 0] },
      { nombre: 'Tolva a la correa de embarque', texto: 'Los cargadores la llenan cuando hay un barco atracado.', en: [72, 4.8, 0] },
      { nombre: 'Extractores', texto: 'Mantienen el aire hacia adentro: el polvo no sale.', en: [14, 11, -21.6] },
    ],
  }
}

/** El cargador de barcos. El barco queda hacia -z; el riel va a lo largo de x. */
export function cargadorDeBarcos(codigo: string, estado: EstadoEquipo): Modelo {
  const o = new Obra()
  // el pórtico sobre sus cuatro carros
  for (const x of [-6, 6]) for (const z of [-4.6, 4.6]) {
    o.caja('azulMaquina', 4.6, 1.2, 1.3, x, 1.2, z)
    for (const k of [-1.3, 1.3]) o.cil('aceroOscuro', 0.6, 0.5, x + k, 0.65, z, { eje: 'z', lados: 18 })
    o.barra('amarilloMaquina', [x, 2.2, z], [x * 0.62, 14, z * 0.8], 1, 1)
  }
  for (const z of [-4.6, 4.6]) o.barra('amarilloMaquina', [-5.3, 5, z * 0.95], [5.3, 5, z * 0.95], 0.7, 0.8)
  o.caja('amarilloMaquina', 9.4, 1, 9, 0, 13.8, 0).cil('grisMaquina', 3.4, 1.1, 0, 14.8, 0, { lados: 32 })
  // la torre que gira: sala de máquinas, cabina y mástil
  o.caja('blanco', 7, 4, 6.4, 0, 16, 3.4).caja('ventana', 6.2, 1, 6.46, 0, 18, 3.4).caja('techoCeleste', 7.6, 0.3, 7, 0, 20, 3.4)
  o.caja('blanco', 2.6, 2.6, 3, 4.4, 16.6, -4.6).caja('vidrio', 2.64, 1.3, 2.4, 4.4, 17.5, -5)
  for (const x of [-1.6, 1.6]) o.barra('amarilloMaquina', [x, 16, -1], [x * 0.4, 31, 2.6], 0.7).barra('amarilloMaquina', [x, 20, 6.4], [x * 0.4, 31, 2.6], 0.5)
  // la pluma, sobre el barco
  const [y0, y1, fin] = [17.4, 21.6, -34]
  for (const x of [-1.5, 1.5]) {
    o.barra('amarilloMaquina', [x, y0, 2], [x, y1, fin], 0.36, 0.9).barra('amarilloMaquina', [x, y0 + 2.6, 0], [x, y1 + 2.2, fin], 0.26, 0.4)
    for (let k = 0; k < 9; k++) {
      const [a, b] = [k / 9, (k + 1) / 9]
      const en = (t: number, s: number): V3 => [x, y0 + (y1 - y0) * t + s, 2 + (fin - 2) * t]
      o.barra('amarilloMaquina', en(a, 0), en(b, 2.4), 0.2)
    }
    o.tubo('cromo', [x * 0.5, 30.8, 2.6], [x, y1 + 2.2, fin * 0.62], 0.1, 6).tubo('cromo', [x * 0.5, 30.8, 2.6], [x, y1 + 2.2, fin * 0.96], 0.1, 6)
  }
  o.pasarela([2.6, y0 + 0.4, 1], [2.6, y1 + 0.4, fin + 1], 1.1, 'derecho')
  // el contrapeso
  for (const x of [-1.5, 1.5]) o.barra('amarilloMaquina', [x, y0, 2], [x, y0 + 0.4, 14], 0.4, 1)
  o.caja('hormigon', 4.4, 3.2, 3.4, 0, 16.2, 13)
  // la correa que sube desde el muelle por atrás
  o.barra('acero', [15, 3, 6.6], [0, 15.4, 6.6], 0.5, 1.2).caja('galeria', 3, 3, 3.4, 15.6, 1.6, 6.6)
  // la punta: el cabezal y el tubo telescópico que entra a la bodega
  o.caja('grisMaquina', 3.4, 3.4, 3.4, 0, y1 - 0.6, fin - 1).cil('amarilloMaquina', 1.15, 5, 0, y1 - 5.4, fin - 1, { lados: 22 }).cil('grisMaquina', 0.95, 5, 0, y1 - 9.6, fin - 1, { lados: 22 }).cil('goma', 1.3, 1.1, 0, y1 - 10.6, fin - 1, { r2: 0.95, lados: 22 })
  for (const s of [-1, 1]) o.tubo('cromo', [s * 1.3, y1, fin - 1], [s * 1.1, y1 - 10, fin - 1], 0.07, 6)
  o.letrero(codigo, 1.7, 0, 16.9, 6.66).persona(4.6, 0.2, 7.4, 200).persona(2.6, y0 + 2.6, -16, 0, 'balizaVerde').escala([-9.6, 0.2, 6.4], [-4.4, 13.8, 5], 1)
  for (const [x, z] of [[-1, fin + 1], [1, fin + 1]] as const) o.caja('luz', 0.5, 0.3, 0.4, x * 1.4, y1 - 0.9, z)
  if (estado !== 'operativo') cuadrilla(o, -14, 6, estado)
  const grupo = o.listo(codigo)
  const cinta = materialQueCorre(MAT.cinta as THREE.MeshStandardMaterial)
  const cae = materialQueCorre(MAT.concentrado as THREE.MeshStandardMaterial)
  const c = new Obra()
  c.barra(cinta, [0, y0 + 1, 2], [0, y1 + 1, fin], 1.5, 0.12)
  c.cil(cae, 0.5, 7, 0, y1 - 17.4, fin - 1, { r2: 0.62, lados: 12, abierto: true })
  const movil = c.listo()
  if (estado === 'operativo') grupo.add(movil)
  const baliza = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 8), MAT.baliza)
  baliza.position.set(0, 31.6, 2.6)
  grupo.add(baliza)
  return {
    grupo,
    animar: (t) => {
      correrTextura(cinta, t * 0.5)
      if (cae.map) cae.map.offset.y = (t * 1.8) % 1
      baliza.scale.setScalar(t % 1.4 < 0.7 ? 1 : 0.55)
    },
    caja: { w: 26, h: 32, d: 56, y: 13, z: -10 },
    vista: { azimut: 128, altura: 16, distancia: 92 },
    partes: [
      { nombre: 'Pluma', texto: 'Gira y avanza por el muelle para alcanzar cada bodega del barco.', en: [0, 23.6, -18] },
      { nombre: 'Tubo telescópico', texto: 'Baja hasta adentro de la bodega: así el concentrado cae cerca y no levanta polvo.', en: [0.8, 14, fin - 1] },
      { nombre: 'Cabina', texto: 'Desde aquí el operador reparte la carga para que el barco quede parejo.', en: [4.6, 18.6, -5.4] },
      { nombre: 'Carros sobre rieles', texto: 'Mueven toda la máquina a lo largo del barco.', en: [6, 1.8, 5.2] },
    ],
  }
}

/** Medio tren de la desaladora: los bastidores con sus tubos de membranas, las bombas de alta presión y las cañerías. */
export function desaladora(codigo: string, estado: EstadoEquipo): Modelo {
  const o = new Obra()
  const [filas, cols] = [7, 9]
  const bastidores = [-19, 0, 19]
  const tubos: THREE.Matrix4[] = []
  for (const bx of bastidores) {
    for (const z of [-15, -8.6]) {
      for (let k = 0; k <= 3; k++) {
        const x = bx - 6.6 + k * 4.4
        o.viga('azulMaquina', [x, 0.3, z - 0.3], [x, 7.4, z - 0.3], 0.2)
      }
      for (let f = 0; f <= filas; f++) o.barra('azulMaquina', [bx - 6.8, 0.8 + f * 0.92, z - 0.3], [bx + 6.8, 0.8 + f * 0.92, z - 0.3], 0.12)
    }
    for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) tubos.push(lugar(bx - 5.9 + c * 1.48, 1.35 + f * 0.92, -11.8))
    // los colectores de cada bastidor: entra el agua de mar, sale la desalada y la salmuera
    for (let c = 0; c < cols; c += 2) o.cil('aguaMaquina', 0.2, 6.6, bx - 5.9 + c * 1.48, 0.8, -7.3, { lados: 12 })
    o.cano('aguaMaquina', [[bx - 6.6, 0.95, -7.3], [bx + 6.8, 0.95, -7.3]], 0.42, false).cano('azulClaro', [[bx - 6.6, 7.7, -16], [bx + 6.8, 7.7, -16]], 0.3, false)
    // su bomba de alta presión, con el recuperador de energía al lado
    o.caja('hormigon', 9, 0.7, 2.6, bx, 0.3, 0.4).motor(bx - 2.4, 1, 0.4, 0.95, 3, 'verdeMaquina').cil('azulMaquina', 0.75, 2.8, bx + 2, 2, 0.4, { eje: 'x', lados: 22 })
    for (let k = 0; k < 4; k++) o.cil('azulMaquina', 0.86, 0.18, bx + 1 + k * 0.66, 2, 0.4, { eje: 'x', lados: 22 })
    o.cano('aguaMaquina', [[bx + 2.6, 2.6, 0.4], [bx + 2.6, 4.4, 0.4], [bx + 2.6, 4.4, -7.3], [bx + 2.6, 1.4, -7.3]], 0.3)
    for (let k = 0; k < 6; k++) o.cil('cremaMaquina', 0.34, 2.1, bx - 3.4 + k * 0.95, 0.5, 5.2, { lados: 16 })
    o.cano('verde', [[bx - 4, 2.9, 5.2], [bx + 2.4, 2.9, 5.2], [bx + 2.4, 2.9, 7.4], [bx + 2.4, 0.4, 7.4]], 0.24)
  }
  // las tres matrices: agua de mar, agua desalada y salmuera
  o.cano('aguaMaquina', [[-30, 1.6, 3], [30, 1.6, 3]], 0.7).cano('azulClaro', [[-30, 8.6, -16.6], [30, 8.6, -16.6]], 0.6).cano('verde', [[-30, 0.9, 7.4], [30, 0.9, 7.4]], 0.5)
  for (const x of [-26, -10, 10, 26]) o.viga('acero', [x, 0.3, -16.6], [x, 8, -16.6], 0.3).caja('hormigon', 1.2, 0.7, 1.6, x, 0.3, 3)
  o.pasarela([-28, 4.6, -5.6], [28, 4.6, -5.6], 1.5).escala([-31.6, 0.3, -5.6], [-28, 4.6, -5.6], 1)
  for (const x of [-27, -9, 9, 27]) o.viga('acero', [x, 0.3, -6.2], [x, 4.6, -6.2], 0.24)
  o.letrero(codigo, 1.3, 0, 3, -5.5).persona(9, 0.3, 9.4, 180).persona(-14, 4.6, -5.6, 10, 'balizaVerde')
  if (estado !== 'operativo') cuadrilla(o, 6, 10, estado)
  const grupo = o.listo(codigo)
  const t = new Obra().cil('blanco', 0.31, 8, 0, 0, 0, { eje: 'z', lados: 14 }).cil('azulClaro', 0.33, 0.35, 0, 0, 4, { eje: 'z', lados: 14 }).cil('azulClaro', 0.33, 0.35, 0, 0, -4, { eje: 'z', lados: 14 })
  grupo.add(repetir(t.listo(), tubos))
  const ejes = bastidores.map((bx) => {
    const a = new Obra()
    for (let k = 0; k < 4; k++) a.en({ rx: k * 90 }, () => a.caja('cromo', 0.4, 0.1, 0.34, 0, 0.18, 0))
    const g = a.listo()
    g.position.set(bx + 0.15, 2, 0.4)
    grupo.add(g)
    return g
  })
  return {
    grupo,
    animar: (s) => ejes.forEach((g) => (g.rotation.x = s * 15)),
    caja: { w: 60, h: 10, d: 28, y: 3.5, z: -4 },
    vista: { azimut: 30, altura: 24, distancia: 58 },
    partes: [
      { nombre: 'Membranas', texto: 'Adentro de cada tubo blanco: dejan pasar el agua y atajan la sal.', en: [0, 7.4, -9] },
      { nombre: 'Bomba de alta presión', texto: 'Empuja el agua de mar contra las membranas a unas 60 veces la presión del aire.', en: [2, 3, 0.8] },
      { nombre: 'Recuperador de energía', texto: 'Aprovecha la presión con que sale la salmuera para empujar agua nueva: ahorra cerca de la mitad de la electricidad.', en: [-19, 2.8, 5.4] },
      { nombre: 'Salmuera', texto: 'El agua con la sal que sobró vuelve al mar, lejos de la orilla.', en: [14, 1.5, 7.6] },
      { nombre: 'Agua desalada', texto: 'Va al estanque, y de ahí a las bombas que la suben a la mina.', en: [-12, 9.3, -16.4] },
    ],
  }
}

/** Las bombas que suben el agua a la mina: cuatro en línea sobre una matriz común. */
export function impulsion(codigo: string, estado: EstadoEquipo): Modelo {
  const o = new Obra()
  const puestos = [-15, -5, 5, 15]
  for (const x of puestos) {
    o.caja('hormigon', 3.4, 0.9, 12, x, 0.3, 0)
    o.motor(x, 1.2, 3.4, 1.35, 4.4, 'azulMaquina', 90)
    o.cil('verdeMaquina', 1.05, 4.4, x, 2.6, -2.4, { eje: 'z', lados: 26 })
    for (let k = 0; k < 6; k++) o.cil('verdeMaquina', 1.2, 0.24, x, 2.6, -0.8 - k * 0.66, { eje: 'z', lados: 26 })
    o.cano('aguaMaquina', [[x + 0.4, 3, -0.9], [x + 0.4, 5.4, -0.9], [x + 0.4, 5.4, -8.6], [x + 0.4, 2.4, -8.6]], 0.42).cano('azulClaro', [[x - 0.9, 2.2, -4], [x - 2, 2.2, -4], [x - 2, 1.2, 8]], 0.48)
    o.cil('rojoMaquina', 0.66, 0.8, x + 0.4, 5.4, -5, { eje: 'z', lados: 18 }).cil('rojoMaquina', 0.12, 1.1, x + 0.4, 6, -5, { lados: 8 }).aro('rojoMaquina', 0.6, 0.07, x + 0.4, 7.1, -5, { seg: 20, lados: 6 })
    o.caja('cremaMaquina', 2, 2.2, 0.9, x + 3.2, 0.3, 8.8).caja('ventana', 0.7, 0.4, 0.05, x + 3.2, 1.8, 9.27)
  }
  o.cano('aguaMaquina', [[-22, 2.4, -8.6], [22, 2.4, -8.6]], 0.85).cano('azulClaro', [[-22, 1.2, 8], [22, 1.2, 8]], 0.7)
  // el estanque que amortigua los golpes de presión
  o.cil('cremaMaquina', 1.7, 6.4, 20.5, 1.2, -5.2, { lados: 26 }).bola('cremaMaquina', 1.7, 20.5, 7.6, -5.2, 0.6)
  o.letrero(codigo, 1.3, 0, 1.8, -7.7).persona(9.6, 0.3, 5.6, 200).persona(-10, 0.3, 6.6, 150, 'balizaVerde')
  if (estado !== 'operativo') cuadrilla(o, 0, 12, estado)
  const grupo = o.listo(codigo)
  const ejes = puestos.map((x) => {
    const a = new Obra()
    for (let k = 0; k < 4; k++) a.en({ rz: k * 90 }, () => a.caja('cromo', 0.4, 0.12, 0.7, 0, 0.24, 0))
    const g = a.listo()
    g.position.set(x, 2.6, 0.5)
    grupo.add(g)
    return g
  })
  return {
    grupo,
    // tres andando y una de reserva
    animar: (t) => ejes.forEach((g, i) => i < 3 && (g.rotation.z = t * 16)),
    caja: { w: 46, h: 9, d: 20, y: 3 },
    vista: { azimut: 28, altura: 24, distancia: 52 },
    partes: [
      { nombre: 'Bomba de impulsión', texto: 'Es la primera de varias estaciones: el agua tiene que subir 3.100 m por unos 170 km de ducto.', en: [-15, 3.8, -2] },
      { nombre: 'Bomba de reserva', texto: 'Parte sola si una de las otras se detiene.', en: [15, 3.8, -2] },
      { nombre: 'Estanque antigolpe', texto: 'Absorbe el golpe de presión cuando una bomba se detiene de repente.', en: [20.5, 8, -5.2] },
      { nombre: 'Ducto a la mina', texto: 'Los dos ductos llegan juntos arriba.', en: [-8, 3.3, -8.6] },
    ],
  }
}

/** Un granelero de unos 190 m, a lo largo de x con la proa hacia +x, y el agua a la altura 0. `abierta`: la bodega que se carga. */
export function barco(abierta = 1) {
  const o = new Obra()
  const [popa, proa, manga, cubierta] = [-92, 98, 15.2, 11.4]
  // el casco: medio ancho en la cubierta y en el agua, según el largo
  const n = 26
  const ancho = (t: number, abajo: boolean) => {
    const delante = THREE.MathUtils.clamp((1 - t) / (abajo ? 0.2 : 0.13), 0, 1)
    const atras = THREE.MathUtils.clamp(t / (abajo ? 0.16 : 0.05), 0, 1)
    return manga * Math.sqrt(Math.max(0, 1 - (1 - delante) ** 2)) * (abajo ? 0.25 + 0.75 * atras : 0.82 + 0.18 * atras)
  }
  const x = (t: number, y: number) => popa + (proa - popa) * t + (t > 0.9 ? (t - 0.9) * 10 * (y / cubierta) * 5 - (t - 0.9) * 40 : 0)
  const alto = (t: number) => cubierta + (t > 0.86 ? ((t - 0.86) / 0.14) ** 1.5 * 3.2 : 0)
  const niveles = (t: number, s: number): V3[] => {
    const [a, b] = [ancho(t, true), ancho(t, false)]
    const h = alto(t)
    const en = (y: number): V3 => [x(t, y), y, s * (a + (b - a) * THREE.MathUtils.clamp(y / (h * 0.8), 0, 1))]
    return [en(-2.5), en(1.7), en(2.1), en(h)]
  }
  for (let i = 0; i < n; i++) {
    const [t, u] = [i / n, (i + 1) / n]
    for (const s of [-1, 1]) {
      const [a, b] = [niveles(t, s), niveles(u, s)]
      ;(['rojoMaquina', 'blanco', 'casco'] as const).forEach((mat, k) => o.cara(mat, s > 0 ? [a[k], b[k], b[k + 1], a[k + 1]] : [b[k], a[k], a[k + 1], b[k + 1]]))
    }
    const [p, q] = [niveles(t, 1)[3], niveles(u, 1)[3]]
    o.cara('cubierta', [[p[0], p[1], p[2]], [q[0], q[1], q[2]], [q[0], q[1], -q[2]], [p[0], p[1], -p[2]]])
  }
  const [e, f] = [niveles(0, 1), niveles(0, -1)]
  ;(['rojoMaquina', 'blanco', 'casco'] as const).forEach((mat, k) => o.cara(mat, [f[k], e[k], e[k + 1], f[k + 1]]))
  // la borda
  const borde = Array.from({ length: n + 1 }, (_, i) => niveles(i / n, 1)[3])
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) o.barra('blanco', [borde[i][0], borde[i][1] + 1, borde[i][2] * s], [borde[i + 1][0], borde[i + 1][1] + 1, borde[i + 1][2] * s], 0.09)
  // cinco bodegas con sus tapas; una abierta, con el concentrado adentro
  const bodegas = [-46, -20, 6, 32, 58]
  bodegas.forEach((c, i) => {
    for (const s of [-1, 1]) o.caja('rojoMaquina', 19, 1.8, 0.4, c, cubierta, s * 8.2).caja('rojoMaquina', 0.4, 1.8, 16.4, c + s * 9.4, cubierta, 0)
    if (i === abierta) {
      o.cara('tanqueOscuro', [[c - 9.2, cubierta + 0.2, 8], [c + 9.2, cubierta + 0.2, 8], [c + 9.2, cubierta + 0.2, -8], [c - 9.2, cubierta + 0.2, -8]]).monton('concentrado', 7.6, 2.4, c, cubierta - 0.9, 0, 22)
      for (const s of [-1, 1]) o.caja('verdeMaquina', 9.4, 0.9, 5.4, c, cubierta + 2, s * 11.4)
    } else o.caja('verdeMaquina', 19.4, 1, 17, c, cubierta + 1.8, 0).caja('verdeMaquina', 0.5, 0.4, 16.6, c, cubierta + 2.8, 0)
  })
  // las grúas del barco, entre bodega y bodega
  for (const c of [-33, -7, 19, 45]) {
    o.cil('cremaMaquina', 1.5, 9.6, c, cubierta, 0, { lados: 20 }).caja('cremaMaquina', 3.6, 3.4, 3.4, c, cubierta + 9.6, 0).caja('vidrio', 1.4, 1.3, 3.5, c + 1.2, cubierta + 10.8, 0)
    for (const s of [-0.9, 0.9]) o.barra('cremaMaquina', [c - 1.4, cubierta + 10.6, s], [c - 21, cubierta + 14.2, s * 0.4], 0.34, 0.5)
    o.tubo('aceroOscuro', [c, cubierta + 13, 0], [c - 20.6, cubierta + 14.4, 0], 0.07, 5)
  }
  // la casa de popa, con el puente de mando, la chimenea y los botes
  o.caja('blanco', 15, 3.4, 27, -76, cubierta, 0)
  for (let k = 1; k < 5; k++) {
    o.caja('blanco', 13.4 - k * 0.5, 2.9, 22 - k * 0.6, -76, cubierta + 0.5 + k * 2.95, 0).caja('vidrio', 0.1, 0.9, 18, -69.4 - k * 0.25, cubierta + 1.7 + k * 2.95, 0)
    o.baranda([[-68.6, cubierta + 0.4 + k * 2.95, -11.4], [-68.6, cubierta + 0.4 + k * 2.95, 11.4]], 1, 'blanco')
  }
  o.caja('blanco', 10, 2.9, 31, -75, cubierta + 15.2, 0).caja('vidrio', 10.2, 1.1, 30, -75, cubierta + 16.4, 0).caja('blanco', 10.8, 0.3, 31.6, -75, cubierta + 18.1, 0)
  o.caja('azulMaquina', 6, 9, 6, -86.4, cubierta + 3.4, 0).caja('blanco', 6.1, 1.6, 6.1, -86.4, cubierta + 8.6, 0).cil('tanqueOscuro', 0.6, 2, -87, cubierta + 12.4, 1.2, { lados: 12 }).cil('tanqueOscuro', 0.6, 2, -87, cubierta + 12.4, -1.2, { lados: 12 })
  o.cil('blanco', 0.3, 8, -75, cubierta + 18.4, 0, { lados: 10 }).barra('blanco', [-75, cubierta + 23, -2.4], [-75, cubierta + 23, 2.4], 0.3).bola('blanco', 1, -72, cubierta + 19.4, 4)
  for (const s of [-1, 1]) o.en({ x: -84, y: cubierta + 6.6, z: s * 12.4, rz: 0 }, () => o.cil('naranja', 1.4, 6.6, 0, 0, 0, { eje: 'x', lados: 16 }).caja('naranja', 3, 1, 1.8, -1, 0.9, 0))
  // el palo de proa, el ancla y los cabrestantes
  o.cil('blanco', 0.28, 9, 88, cubierta + 1.6, 0, { lados: 10 }).caja('grisMaquina', 2.4, 1.4, 5, 82, cubierta + 0.7, 0).caja('grisMaquina', 2, 1.3, 4, -90, cubierta, 0)
  o.persona(70, cubierta, 11, 40).persona(16, cubierta, -11.6, 190).persona(-60, cubierta, 11.4, 10, 'balizaVerde')
  return o.listo('barco')
}
