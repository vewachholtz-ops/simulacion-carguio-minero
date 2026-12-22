// Los servicios del campamento: el grupo electrógeno de respaldo y la planta de agua potable.
import type { Modelo } from './modelo'
import { Obra } from './obra'

export function electrogeno(codigo: string): Modelo {
  const o = new Obra()
  o.caja('loza', 34, 5, 22, 0, -4.7, 0)
  for (const z of [-4.6, 4.6]) {
    o.en({ z }, () => {
      o.caja('grisMaquina', 14, 4, 3.8, 0, 0.9, 0).caja('aceroOscuro', 14.2, 0.5, 4, 0, 0.35, 0).caja('blanco', 14.2, 0.2, 4, 0, 4.9, 0)
      for (let k = 0; k < 3; k++) o.caja('aceroOscuro', 2.8, 2.4, 0.06, -4.4 + k * 3.4, 1.7, 1.93)
      for (let k = 0; k < 9; k++) o.caja('aceroOscuro', 0.06, 0.12, 3.3, 7.02, 1.5 + k * 0.36, 0)
      o.cil('acero', 0.34, 3, -3.4, 5, 0.6, { lados: 14 }).cil('grisMaquina', 0.75, 2.8, -1.6, 6, 0.6, { eje: 'x', lados: 18 }).cil('acero', 0.26, 2.6, 0.2, 6, 0.6, { lados: 12 })
    })
  }
  o.cil('blanco', 1.7, 8, -13, 2.6, 0, { eje: 'z', lados: 24 }).caja('hormigon', 1, 1.4, 6, -13, 0.3, 0).cano('rojoMaquina', [[-11.4, 1.6, 2], [-8, 1.6, 2]], 0.14, false)
  o.letrero(codigo, 1.3, 4.6, 2.2, 6.56).letrero('Diésel', 0.8, -11.24, 2.4, 0, { giro: 90, fondo: '#f0efea', letra: '#b8402e' }).baranda([[-16.6, 0.3, 10.6], [16.6, 0.3, 10.6]]).persona(0, 0.3, 8.6, 200)
  return {
    grupo: o.listo(codigo),
    caja: { w: 32, h: 10, d: 18, y: 3 },
    vista: { azimut: 30, altura: 24, distancia: 50 },
    partes: [
      { nombre: 'Generador', texto: 'Parte solo si se corta la luz, en menos de 15 segundos.', en: [0, 5, 5.6] },
      { nombre: 'Silenciador', texto: 'Baja el ruido del motor: los dormitorios quedan cerca.', en: [-1.6, 6.8, 5.2] },
      { nombre: 'Estanque de diésel', texto: 'Para un día completo de respaldo.', en: [-13, 4.4, 2] },
    ],
  }
}

export function aguaPotable(codigo: string): Modelo {
  const o = new Obra()
  o.caja('loza', 46, 5, 26, 0, -4.7, 0)
  for (const x of [-16, -5]) o.cil('azulClaro', 4.4, 7.6, x, 0.3, -5, { lados: 34 }).cil('blanco', 4.5, 0.9, x, 7.9, -5, { r2: 0.6, lados: 34 }).escala([x + 6.6, 0.3, -0.4], [x + 3.2, 7.6, -1.6], 0.8)
  // los bastidores de ósmosis inversa
  o.en({ x: 11, z: -3 }, () => {
    for (const x of [-7, 0, 7]) for (const z of [-2, 2]) o.viga('acero', [x, 0.3, z], [x, 4.8, z], 0.24)
    for (let j = 0; j < 5; j++) for (let k = 0; k < 4; k++) o.cil('blanco', 0.32, 13, 0, 1 + j * 0.86, -1.5 + k, { eje: 'x', lados: 14 }).cil('azulMaquina', 0.34, 0.3, 6.5, 1 + j * 0.86, -1.5 + k, { eje: 'x', lados: 14 })
    o.cano('azulClaro', [[8, 0.8, 2.4], [8, 4.6, 2.4]], 0.2, false)
  })
  o.bomba(6, 0.3, 6, 0.75).bomba(13, 0.3, 6, 0.75)
  o.cano('azulClaro', [[-16, 1.4, -0.6], [-16, 1.4, 3], [18, 1.4, 3]], 0.3).letrero(codigo, 1.3, -5, 3, -0.55, { fondo: '#2f7fae' }).persona(0, 0.3, 7.6, 190)
  return {
    grupo: o.listo(codigo),
    caja: { w: 44, h: 10, d: 20, y: 3 },
    vista: { azimut: 26, altura: 24, distancia: 56 },
    partes: [
      { nombre: 'Membranas', texto: 'Filtran las sales a alta presión: ósmosis inversa.', en: [11, 5, -1.4] },
      { nombre: 'Bombas', texto: 'Empujan el agua hasta los comedores y los dormitorios.', en: [6, 2, 6] },
      { nombre: 'Estanques', texto: 'Guardan el agua para el campamento.', en: [-16, 8.6, -3] },
    ],
  }
}
