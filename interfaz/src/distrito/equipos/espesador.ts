// El espesador: un estanque enorme y calmo donde el sólido se va al fondo y el agua clara rebalsa por el borde.
import * as THREE from 'three'
import { MAT } from '../materiales'
import type { Modelo } from './modelo'
import { Obra, type V3 } from './obra'

export function espesadorDetallado(codigo: string, deConcentrado: boolean, R = 61): Modelo {
  const o = new Obra()
  const yw = 5.4
  // el muro, el canal del rebalse con su borde dentado y el piso de alrededor
  o.torno('loza', [[R + 9, -9], [R + 9, 0.2], [R + 1, 0.2]], 0, 0, 0, { lados: 96 })
  o.torno('hormigon', [[R + 1.1, -6], [R + 1.1, 6.6], [R + 0.5, 6.6], [R + 0.5, 4.6], [R - 1.1, 4.6], [R - 1.1, yw + 0.35], [R - 1.3, yw + 0.35], [R - 1.3, 3]], 0, 0, 0, { lados: 96 })
  o.torno('aguaClara', [[R - 1.1, 5], [R + 0.5, 5]], 0, 0, 0, { lados: 96, afuera: -1 })
  o.torno('aceroOscuro', [[R - 4.4, yw - 0.6], [R - 4.4, yw + 0.4], [R - 4.52, yw + 0.4], [R - 4.52, yw - 0.6]], 0, 0, 0, { lados: 96 })
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * Math.PI * 2
    const p = (r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r]
    o.barra('hormigon', p(R + 1.4, 0), p(R + 1.4, 6.4), 0.6, 0.6)
    if (k % 2 === 0) o.barra('aceroOscuro', p(R - 1.2, yw + 0.3), p(R - 4.4, yw + 0.3), 0.12)
  }
  const orilla: V3[] = Array.from({ length: 81 }, (_, k) => [Math.cos((k / 80) * Math.PI * 2) * (R + 0.8), 6.6, Math.sin((k / 80) * Math.PI * 2) * (R + 0.8)])
  for (const h of [1.1, 0.55]) for (let k = 0; k < 80; k++) o.barra('amarillo', [orilla[k][0], 6.6 + h, orilla[k][2]], [orilla[k + 1][0], 6.6 + h, orilla[k + 1][2]], 0.09)
  for (let k = 0; k < 80; k++) o.barra('amarillo', orilla[k], [orilla[k][0], 7.7, orilla[k][2]], 0.1)

  // ---- el puente: dos cerchas con el pasillo al medio, del borde al centro
  const [xa, xb] = [2, R + 6]
  for (const z of [-1.9, 1.9]) {
    o.barra('acero', [xa, 8.2, z], [xb, 8.2, z], 0.4, 0.5).barra('acero', [xa, 11.6, z], [xb, 11.6, z], 0.34, 0.4)
    const n = Math.round((xb - xa) / 4)
    for (let k = 0; k <= n; k++) {
      const x = xa + ((xb - xa) * k) / n
      o.barra('acero', [x, 8.2, z], [x, 11.6, z], 0.2)
      if (k < n) o.barra('acero', [x, k % 2 ? 8.2 : 11.6, z], [x + (xb - xa) / n, k % 2 ? 11.6 : 8.2, z], 0.18)
    }
  }
  for (let x = xa; x <= xb; x += 8) o.barra('acero', [x, 8.2, -1.9], [x, 8.2, 1.9], 0.24)
  o.pasarela([xa, 8.6, 0], [xb, 8.6, 0], 2)
  for (const z of [-1.9, 1.9]) o.viga('hormigon', [xb - 1, 0.2, z], [xb - 1, 8, z], 1.1)
  o.escala([xb + 9, 0.3, 0], [xb, 8.6, 0], 1.3)
  // la alimentación viene por el puente hasta el pozo del centro
  o.cano('grisMaquina', [[xb + 6, 12.6, -3.4], [5.4, 12.6, -3.4], [3.6, 9.6, -2.4]], 0.62)
  for (let x = 10; x < xb; x += 10) o.barra('acero', [x, 11.6, -1.9], [x, 12, -3.6], 0.18)
  o.cano('naranja', [[xb, 9.4, 2.4], [4, 9.4, 2.4], [3.4, 8, 2]], 0.14, false)

  // ---- el centro: la columna, el pozo de alimentación y el accionamiento
  o.cil('hormigon', 1.8, 6, 0, 2, 0, { lados: 24 })
  o.torno('grisMaquina', [[6.6, 3.8], [6.6, 7.2], [6.4, 7.2], [6.4, 3.8]], 0, 0, 0, { lados: 40 }).torno('pulpaMolino', [[1.8, 6], [6.4, 6]], 0, 0, 0, { lados: 40, afuera: -1 })
  for (let k = 0; k < 6; k++) o.barra('acero', [Math.cos(k * 1.047) * 1.6, 7.6, Math.sin(k * 1.047) * 1.6], [Math.cos(k * 1.047) * 6.5, 7, Math.sin(k * 1.047) * 6.5], 0.26)
  o.plataforma(0, 8.6, 0, 9.4, 9.4, 'e').cil('grisMaquina', 2.1, 1.2, 0, 8.7, 0, { lados: 30 }).cil('azulMaquina', 1.5, 0.8, 0, 9.9, 0, { lados: 30 })
  for (let k = 0; k < 4; k++) {
    const a = k * 1.571 + 0.785
    o.cil('verdeMaquina', 0.46, 1.3, Math.cos(a) * 1.7, 9.9, Math.sin(a) * 1.7, { lados: 14 }).cil('azulMaquina', 0.34, 0.9, Math.cos(a) * 1.7, 11.2, Math.sin(a) * 1.7, { lados: 12 })
  }
  o.caja('blanco', 1.6, 2, 0.8, -3.2, 8.6, 3.4).cil('acero', 0.12, 5, -3.8, 8.6, -3.8, { lados: 8 }).bola('balizaVerde', 0.3, -3.8, 13.8, -3.8)
  o.letrero(codigo, 1.7, 0, 9.4, 4.86)

  // ---- las bombas que sacan el fondo, al pie del puente
  o.en({ x: R + 7.5, z: 12 }, () => {
    o.caja('loza', 16, 0.5, 14, 2, 0, 0).bomba(3, 0.5, -3.4, 1.1).bomba(3, 0.5, 2.6, 1.1)
    o.cano(deConcentrado ? 'naranja' : 'grisMaquina', [[4.2, 4.4, -2.5], [4.2, 5.6, -2.5], [4.2, 5.6, 8], [12, 5.6, 8]], 0.42)
    o.letrero(deConcentrado ? 'A concentraducto' : 'A tranque', 0.8, 4, 3, 6.4)
  })
  o.persona(R + 3, 8.6, 0.4, 270).persona(3.6, 8.6, 3, 220, 'balizaVerde').persona(R + 13, 0.5, 17, 200)
  const grupo = o.listo(codigo)

  const mat = deConcentrado ? MAT.aguaConcentrado : MAT.aguaEspesador
  const g = new THREE.CircleGeometry(R - 1.3, 80)
  g.rotateX(-Math.PI / 2)
  const agua = new THREE.Mesh(g, mat)
  agua.position.y = yw
  agua.receiveShadow = true
  // las rastras: se adivinan bajo el agua
  const rastras = new Obra()
  for (const s of [-1, 1]) {
    rastras.barra('aceroOscuro', [s * 5, 0, 0], [s * (R - 7), 0, 0], 1, 0.06)
    for (let k = 1; k < 13; k++) rastras.barra('aceroOscuro', [s * (5 + k * ((R - 14) / 13)), 0, 0], [s * (5 + k * ((R - 14) / 13)) - s * 1.6, 0, s * 2.6], 0.44, 0.06)
  }
  const r = rastras.listo('rastras')
  const sumergido = new THREE.MeshBasicMaterial({ color: '#12241f', transparent: true, opacity: 0.26, depthWrite: false })
  for (const m of r.children as THREE.Mesh[]) {
    m.material = sumergido
    m.castShadow = false
  }
  r.position.y = yw + 0.05
  const disco = new THREE.Group()
  disco.add(agua)
  grupo.add(disco, r)
  return {
    grupo,
    animar: (t) => {
      r.rotation.y = -t * 0.035
      disco.rotation.y = -t * 0.012
    },
    caja: { w: R * 2 + 4, h: 14, d: R * 2 + 4, y: 6 },
    vista: { azimut: 34, altura: 27, distancia: 176 },
    partes: [
      { nombre: 'Agua clara', texto: 'Rebalsa por el borde y vuelve a la planta.', en: [R * 0.62, yw + 0.4, R * 0.72] },
      { nombre: 'Pozo de alimentación', texto: 'Calma la pulpa que llega y le agrega floculante, para que decante rápido.', en: [-4, 7.4, 5.2] },
      { nombre: 'Accionamiento', texto: 'Mueve las rastras del fondo. Si el torque sube, hay sólido acumulado.', en: [0, 12, 0.6] },
      { nombre: 'Rastras', texto: 'Giran muy lento y arrastran el sólido hacia el centro.', en: [-R * 0.5, yw + 0.3, 4] },
      { nombre: 'Bombas de descarga', texto: deConcentrado ? 'Mandan el concentrado espeso al concentraducto.' : 'Mandan el relave espeso al tranque.', en: [R + 9, 4.4, 12] },
    ],
  }
}
