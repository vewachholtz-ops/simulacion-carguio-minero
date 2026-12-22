// Un tramo de correa transportadora: la cinta con su carga sobre los polines, la cubierta contra el viento, el pasillo y la
// estación motriz. Va a lo largo de x.
import * as THREE from 'three'
import type { EstadoEquipo } from '../demo'
import { MAT } from '../materiales'
import { cuadrilla } from './mina'
import { type Modelo, correrTextura, materialQueCorre } from './modelo'
import { Obra, repetir, lugar } from './obra'

/** El tramo que se detalla, en metros. */
export const CORREA = { largo: 120 }

/** `sube`: cuánto más alto queda el extremo de +x que el de -x. El tramo se centra a 9 m del suelo. */
export function correa(codigo: string, estado: EstadoEquipo, conAviso = false, largo = CORREA.largo, sube = 0): Modelo {
  const o = new Obra()
  const ang = Math.atan2(sube, largo)
  const y = (x: number) => 9 + (x / largo) * sube
  const paso = 5
  const n = Math.round(largo / paso)
  const x0 = -largo / 2
  // las cerchas y sus patas
  for (const z of [-1.9, 1.9]) {
    for (const h of [-1.5, 0]) o.barra('acero', [x0, y(x0) + h, z], [-x0, y(-x0) + h, z], 0.22, 0.32)
    for (let k = 0; k < n; k++) {
      const [a, b] = [x0 + k * paso, x0 + (k + 1) * paso]
      o.barra('acero', [a, y(a) - 1.5, z], [a, y(a), z], 0.14).barra('acero', k % 2 ? [a, y(a), z] : [a, y(a) - 1.5, z], k % 2 ? [b, y(b) - 1.5, z] : [b, y(b), z], 0.12)
    }
  }
  for (let k = 0; k <= 5; k++) {
    const x = x0 + 4 + ((largo - 8) * k) / 5
    for (const s of [-1, 1]) o.viga('acero', [x, -8, s * 2.7], [x, y(x) - 1.6, s * 1.8], 0.4).caja('hormigon', 1.6, 8.6, 1.6, x, -8, s * 2.75)
    o.barra('acero', [x, 1, -2.6], [x, y(x) - 2, 1.8], 0.16).barra('acero', [x, 1, 2.6], [x, y(x) - 2, -1.8], 0.16)
  }
  o.pasarela([x0, y(x0) - 0.2, 2.8], [-x0, y(-x0) - 0.2, 2.8], 1.5, 'derecho')
  o.cano('naranja', [[x0, y(x0) - 1, -2.2], [-x0, y(-x0) - 1, -2.2]], 0.1, false).barra('amarillo', [x0, y(x0) + 0.75, 2.1], [-x0, y(-x0) + 0.75, 2.1], 0.04)
  // la estación motriz, al lado
  const xm = -largo * 0.16
  o.caja('loza', 13, 8.6, 8, xm, -8, -7.4)
  for (const x of [-5, 5]) for (const z of [-10.4, -4.4]) o.viga('acero', [xm + x, 0.6, z], [xm + x, y(xm) - 2, z], 0.42)
  o.plataforma(xm, y(xm) - 1.9, -7.4, 12, 7.4, 's')
  o.motor(xm - 2.4, y(xm) - 1.8, -7, 1.1, 3, 'azulMaquina', -90).caja('verdeMaquina', 2.4, 2.2, 2.6, xm - 2.4, y(xm) - 1.8, -3.9).cil('grisMaquina', 1.2, 0.3, xm - 2.4, y(xm) - 0.7, -5.4, { eje: 'z', lados: 22 })
  o.motor(xm + 2.6, y(xm) - 1.8, -7, 1.1, 3, 'azulMaquina', -90).caja('verdeMaquina', 2.4, 2.2, 2.6, xm + 2.6, y(xm) - 1.8, -3.9).cil('grisMaquina', 1.2, 0.3, xm + 2.6, y(xm) - 0.7, -5.4, { eje: 'z', lados: 22 })
  o.escala([xm + 14, 0.6, -9], [xm + 6, y(xm) - 1.9, -9], 1.1).caja('blanco', 3, 2.6, 2.4, xm - 12, 0.4, -8).caja('hormigon', 3.6, 8.4, 3, xm - 12, -8, -8)
  o.letrero(codigo, 1.7, xm, y(xm) + 1.3, 2.02).persona(xm + 5, y(xm) - 0.2, 2.8, 90).persona(xm + 1, y(xm) - 1.9, -9.6, 30, 'balizaVerde')
  if (estado !== 'operativo' || conAviso) cuadrilla(o, 16, 10, estado === 'operativo' ? 'mantencion' : estado, 0)

  // ---- lo que se repite: el bastidor con sus tres polines y el arco de la cubierta
  const p = new Obra()
  p.en({ rz: (ang * 180) / Math.PI }, () => {
    p.barra('acero', [0, 0.05, -1.7], [0, 0.05, 1.7], 0.14)
    p.cil('grisMaquina', 0.15, 1, 0, 0.36, 0, { eje: 'z', lados: 10 })
    for (const s of [-1, 1]) p.tubo('grisMaquina', [0, 0.36, s * 0.55], [0, 0.78, s * 1.45], 0.15, 10).barra('acero', [0, 0.05, s * 1.5], [0, 0.8, s * 1.55], 0.1)
    p.cil('grisMaquina', 0.14, 3, 0, -0.9, 0, { eje: 'z', lados: 10 })
  })
  const arco = new Obra()
  arco.en({ rz: (ang * 180) / Math.PI }, () => {
    const seg = 9
    for (let k = 0; k < seg; k++) {
      const [a, b] = [(k / seg) * Math.PI, ((k + 1) / seg) * Math.PI].map((v) => v * 0.78 + 0.05)
      const q = (t: number, x: number): [number, number, number] => [x, 0.25 + Math.sin(t) * 2.15, -Math.cos(t) * 2.05]
      arco.cara('techoGris', [q(a, -2.3), q(b, -2.3), q(b, 2.3), q(a, 2.3)], true)
    }
  })
  const grupo = o.listo(codigo)
  const polines = Array.from({ length: Math.round(largo / 1.5) }, (_, k) => lugar(x0 + 0.75 + k * 1.5, y(x0 + 0.75 + k * 1.5), 0))
  grupo.add(...repetir(p.listo(), polines).children)
  // la cubierta va por tramos: entre uno y otro se ve pasar el mineral
  const arcos = Array.from({ length: n }, (_, k) => k).filter((k) => k % 4 !== 2 && k % 4 !== 1).map((k) => lugar(x0 + (k + 0.5) * paso, y(x0 + (k + 0.5) * paso), 0))
  grupo.add(...repetir(arco.listo(), arcos).children)
  const cinta = materialQueCorre(MAT.cinta)
  const L = Math.hypot(largo, sube)
  const g = new THREE.PlaneGeometry(L, 2.9, 1, 8)
  g.rotateX(-Math.PI / 2)
  const pos = g.getAttribute('position')
  const uv = g.getAttribute('uv')
  for (let i = 0; i < pos.count; i++) {
    const z = Math.abs(pos.getZ(i))
    pos.setY(i, z > 1.2 ? 0.86 : z > 0.9 ? 0.72 : 0.94 - z * 0.16)
    uv.setX(i, (uv.getX(i) * L) / 6)
  }
  g.computeVertexNormals()
  const banda = new THREE.Mesh(g, cinta)
  banda.receiveShadow = true
  banda.position.y = 9
  banda.rotation.z = ang
  const vuelta = new THREE.Mesh(new THREE.BoxGeometry(L, 0.06, 2.8), MAT.correa)
  vuelta.position.y = 9 - 0.76
  vuelta.rotation.z = ang
  grupo.add(banda, vuelta)
  return {
    grupo,
    animar: (t) => correrTextura(cinta, (-t * (conAviso ? 4.5 : 5)) / 6),
    caja: { w: largo, h: 14, d: 9, y: 8 },
    vista: { azimut: 32, altura: 22, distancia: 58 },
    partes: [
      { nombre: 'Cinta', texto: 'Goma con cables de acero por dentro. Avanza a unos 5 metros por segundo.', en: [5.2, 10.2, 0.3] },
      { nombre: 'Polines', texto: 'Los rodillos que sostienen la cinta. Si uno se traba, la cinta se corre de su lugar.', en: [9.6, 9.5, 1.4] },
      { nombre: 'Motores', texto: 'Mueven la correa completa desde aquí.', en: [xm + 2.6, y(xm) + 1.2, -7] },
      { nombre: 'Cubierta', texto: 'Protege del viento y evita el polvo.', en: [17.4, 11.4, 0.6] },
    ],
  }
}
