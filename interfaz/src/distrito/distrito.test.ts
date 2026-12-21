// El distrito: los datos DEMO son siempre los mismos y cuadran entre vistas, y el paso de coordenadas a la escena es
// el que usa scripts/relieve.py.
import { describe, expect, it } from 'vitest'
import { CORTE, DISTRITO, estadoDe, generarDistrito } from './demo'
import lugares from './lugares.json'
import { PLANTAS } from './plantas'
import { ALTO_BANCO, tallarRajos } from './rajos'
import { aEscena, bilineal, cota, type Relieve } from './relieve'
import { SECTORES } from './sectores'

describe('datos DEMO del distrito', () => {
  it('salen siempre iguales de la misma semilla', () => {
    expect(generarDistrito(2026)).toEqual(DISTRITO)
    expect(generarDistrito(7)).not.toEqual(DISTRITO)
  })

  it('cada sector abre con el cumplimiento y el estado que se le fijaron', () => {
    for (const s of DISTRITO.sectores) {
      expect(s.kpi.cumplimiento).toBeCloseTo(s.def.cumplimientoCorte, 9)
      expect(s.kpi.estado).toBe(estadoDe(s.def.cumplimientoCorte))
    }
    expect(estadoDe(0.98)).toBe('en-plan')
    expect(estadoDe(0.9799)).toBe('atencion')
    expect(estadoDe(0.95)).toBe('atencion')
    expect(estadoDe(0.9499)).toBe('bajo-plan')
  })

  it('diciembre va hasta el corte y el año suma los meses', () => {
    for (const s of DISTRITO.sectores) {
      const k = s.kpi
      expect(k.meses).toHaveLength(12)
      expect(k.meses.filter((m) => m.parcial).map((m) => m.mes)).toEqual(['dic'])
      if (k.forma === 'acumulado') {
        expect(k.planAnio).toBeCloseTo(
          k.meses.reduce((a, m) => a + m.plan, 0),
          6,
        )
        // el plan de diciembre a la fecha es la parte del mes que ya pasó (diciembre tiene un plan 2 % más alto)
        expect(k.planMes).toBeCloseTo((k.meses[0].plan / 31) * CORTE.dia * 1.02, 6)
      }
    }
  })

  it('cada equipo tiene un código único y las novedades son de equipos de su sector', () => {
    const codigos = DISTRITO.sectores.flatMap((s) => s.equipos.map((e) => e.codigo))
    expect(new Set(codigos).size).toBe(codigos.length)
    for (const s of DISTRITO.sectores) {
      for (const e of s.equipos) expect(e.sector).toBe(s.def.id)
      for (const a of s.alertas) expect(s.equipos.some((e) => e.codigo === a.equipo)).toBe(true)
    }
  })

  it('el cobre fino del distrito sigue a las plantas y a los cátodos', () => {
    const c = DISTRITO.cobreFino
    expect(c.cumplimiento).toBeGreaterThan(0.93)
    expect(c.cumplimiento).toBeLessThan(0.98)
    expect(c.estado).toBe('atencion')
  })
})

describe('ubicaciones', () => {
  it('cada sector tiene su lugar dentro del encuadre del relieve', () => {
    const r = { centro: { lat: lugares.encuadre.lat, lon: lugares.encuadre.lon } }
    for (const s of SECTORES) {
      const { x, z } = aEscena(r, s.lon, s.lat)
      expect(Math.abs(x)).toBeLessThan(lugares.encuadre.mitadKmX * 1000)
      expect(Math.abs(z)).toBeLessThan(lugares.encuadre.mitadKmZ * 1000)
    }
  })

  it('pasa de grados a metros como el script del relieve', () => {
    const r = { centro: { lat: -24.27, lon: -69.1 } }
    const { x, z } = aEscena(r, -69.09, -24.28)
    expect(x).toBeCloseTo(0.01 * 111_320 * Math.cos((-24.27 * Math.PI) / 180), 6)
    expect(z).toBeCloseTo(0.01 * 110_574, 6)
  })

  it('interpola la altura entre los puntos de la grilla', () => {
    const r: Relieve = {
      centro: { lat: 0, lon: 0 },
      ladoX: 100,
      ladoZ: 100,
      nx: 3,
      nz: 3,
      cotaMin: 0,
      cotaMax: 40,
      exageracion: 1,
      alturas: new Float32Array([0, 10, 20, 0, 10, 20, 40, 40, 40]),
    }
    expect(cota(r, -50, -50)).toBe(0)
    expect(cota(r, 0, -50)).toBe(10)
    expect(cota(r, 25, -50)).toBe(15)
    expect(cota(r, -50, 25)).toBe(20)
    // fuera del encuadre, la del borde
    expect(cota(r, 500, -500)).toBe(20)
  })
})

describe('rajos tallados', () => {
  // un rajo de juguete: un cono de 400 m de hondo y 1 km de radio en un llano a 3.000 m, en una grilla de 50 m
  const n = 81
  const lado = 4000
  const alturas = new Float32Array(n * n)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(-lado / 2 + i * 50, -lado / 2 + j * 50)
      alturas[j * n + i] = 3000 - Math.max(0, 400 * (1 - d / 1000))
    }
  const centro = { lat: -24, lon: -69 }
  const r: Relieve = { centro, ladoX: lado, ladoZ: lado, nx: n, nz: n, cotaMin: 2550, cotaMax: 3000, exageracion: 1.5, alturas }
  const aGrados = (x: number, z: number): [number, number] => [
    centro.lon + x / (111_320 * Math.cos((centro.lat * Math.PI) / 180)),
    centro.lat - z / 110_574,
  ]
  const poligono = Array.from({ length: 24 }, (_, k) => aGrados(Math.cos((k / 24) * Math.PI * 2) * 1050, Math.sin((k / 24) * Math.PI * 2) * 1050))
  const [rajo] = tallarRajos(r, [{ nombre: 'Rajo de prueba', poligono }])
  const t = rajo.talla

  it('calza con el terreno grueso en todo su borde', () => {
    const fina = 6
    for (let b = 0; b < t.nz; b++)
      for (let a = 0; a < t.nx; a++) {
        if (a > 0 && b > 0 && a < t.nx - 1 && b < t.nz - 1) continue
        const grueso = bilineal(alturas, n, n, t.i0 + a / fina, t.j0 + b / fina)
        expect(Math.abs(t.alturas[b * t.nx + a] - grueso)).toBeLessThan(0.01)
      }
    // y la cota de la escena sale de la malla fina donde la hay
    expect(cota(r, 0, 0)).toBeCloseTo(t.alturas[Math.floor(t.nz / 2) * t.nx + Math.floor(t.nx / 2)], 0)
  })

  it('talla bancos de 15 m en las paredes', () => {
    let pared = 0
    let enBerma = 0
    for (let k = 0; k < t.nx * t.nz; k++) {
      if (rajo.banco[k * 2] < 0.99) continue
      pared++
      const resto = (((t.alturas[k] - rajo.fondo) % ALTO_BANCO) + ALTO_BANCO) % ALTO_BANCO
      if (resto < 0.5 || resto > ALTO_BANCO - 0.5) enBerma++
    }
    expect(pared).toBeGreaterThan(1000)
    // la mayor parte de la pared queda en las bermas, a una cota exacta de banco
    expect(enBerma / pared).toBeGreaterThan(0.5)
  })
})

describe('lugares de la foto', () => {
  const r = { centro: { lat: lugares.encuadre.lat, lon: lugares.encuadre.lon } }
  const mx = lugares.encuadre.mitadKmX * 1000
  const mz = lugares.encuadre.mitadKmZ * 1000

  it('cada equipo (menos la flota) tiene su lugar, y ninguno sobra', () => {
    const conLugar = [
      ...Object.values(PLANTAS).flatMap((p) => Object.keys(p.equipos)),
      ...lugares.instalaciones.flatMap((d) => ('codigo' in d && d.codigo ? [d.codigo] : [])),
    ]
    const chancadores = lugares.instalaciones.filter((d) => d.tipo === 'chancador').length
    const delDemo = DISTRITO.sectores.flatMap((s) => s.equipos.map((e) => e.codigo)).filter((c) => !c.startsWith('CA'))
    expect(new Set(conLugar).size).toBe(conLugar.length)
    expect([...conLugar].sort()).toEqual(delDemo.filter((c) => !c.startsWith('CH')).sort())
    expect(delDemo.filter((c) => c.startsWith('CH'))).toHaveLength(chancadores)
  })

  it('las plantas quedan sobre su sector', () => {
    for (const [id, p] of Object.entries(PLANTAS)) {
      const s = SECTORES.find((x) => x.id === id)!
      const { x, z } = aEscena(r, s.lon, s.lat)
      for (const [[px, py]] of Object.values(p.equipos)) expect(Math.hypot(px * 10 - mx - x, py * 10 - mz - z)).toBeLessThan(s.radioM)
    }
  })

  it('los caminos y las correas no se salen del encuadre', () => {
    for (const d of lugares.instalaciones) {
      if (!('puntos' in d) || !d.puntos) continue
      for (const [lon, lat] of d.puntos) {
        const { x, z } = aEscena(r, lon, lat)
        expect(Math.abs(x)).toBeLessThan(mx)
        expect(Math.abs(z)).toBeLessThan(mz)
      }
    }
  })
})
