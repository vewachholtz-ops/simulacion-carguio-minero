// El distrito: los datos DEMO son siempre los mismos y cuadran entre vistas, y el paso de coordenadas a la escena es
// el que usa scripts/relieve.py.
import { describe, expect, it } from 'vitest'
import { CORTE, DISTRITO, estadoDe, generarDistrito } from './demo'
import lugares from './lugares.json'
import { ALREDEDORES, PLANTAS } from './plantas'
import { tallarRajos } from './rajos'
import { aEscena, bilineal, cota, FINURA_GRILLA, type Relieve } from './relieve'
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

describe('rajos', () => {
  // un rajo de juguete: un cono de 400 m de hondo y 1 km de radio en un llano a 3.000 m, en una grilla de 50 m
  const n = 81
  const lado = 4000
  const cono = (x: number, z: number) => 3000 - Math.max(0, 400 * (1 - Math.hypot(x, z) / 1000))
  const alturas = Float32Array.from({ length: n * n }, (_, k) => cono(-lado / 2 + (k % n) * 50, -lado / 2 + Math.floor(k / n) * 50))
  const centro = { lat: -24, lon: -69 }
  const [desde, hasta] = [15, 65]
  const m = (hasta - desde) * FINURA_GRILLA + 1
  const enGrilla = (i: number) => -lado / 2 + (desde + i / FINURA_GRILLA) * 50
  const r: Relieve = {
    centro,
    ladoX: lado,
    ladoZ: lado,
    nx: n,
    nz: n,
    cotaMin: 2550,
    cotaMax: 3000,
    exageracion: 1.5,
    alturas,
    rajos: [
      {
        nombre: 'Rajo de prueba',
        columnas: [desde, hasta],
        filas: [desde, hasta],
        alturas: Float32Array.from({ length: m * m }, (_, k) => cono(enGrilla(k % m), enGrilla(Math.floor(k / m)))),
      },
    ],
    // un camino recto que entra por el este y baja más suave que la pared
    caminos: [{ sector: 'x', camiones: 1, puntos: Array.from({ length: 60 }, (_, i) => [1050 - i * 12, 0, 2990 - i * 2]) }],
  }
  const aGrados = (x: number, z: number): [number, number] => [
    centro.lon + x / (111_320 * Math.cos((centro.lat * Math.PI) / 180)),
    centro.lat - z / 110_574,
  ]
  const poligono = Array.from({ length: 24 }, (_, k) => aGrados(Math.cos((k / 24) * Math.PI * 2) * 1050, Math.sin((k / 24) * Math.PI * 2) * 1050))
  const [rajo] = tallarRajos(r, [{ nombre: 'Rajo de prueba', poligono }, { nombre: 'Uno sin grilla', poligono }])
  const t = rajo.talla

  it('calza con el terreno grueso en todo su borde', () => {
    const fina = (t.nx - 1) / (t.i1 - t.i0)
    for (let b = 0; b < t.nz; b++)
      for (let a = 0; a < t.nx; a++) {
        if (a > 0 && b > 0 && a < t.nx - 1 && b < t.nz - 1) continue
        const grueso = bilineal(alturas, n, n, t.i0 + a / fina, t.j0 + b / fina)
        expect(Math.abs(t.alturas[b * t.nx + a] - grueso)).toBeLessThan(0.01)
      }
    // y la cota de la escena sale de la malla fina donde la hay
    expect(cota(r, 0, 0)).toBeCloseTo(t.alturas[Math.floor(t.nz / 2) * t.nx + Math.floor(t.nx / 2)], 0)
  })

  it('marca bancos en las paredes, y no en el llano ni en el camino', () => {
    const en = (x: number, z: number) => rajo.banco[(Math.round((z - t.z0) / t.dz) * t.nx + Math.round((x - t.x0) / t.dx)) * 2]
    expect(en(-600, 0)).toBeGreaterThan(0.95)
    expect(en(0, 600)).toBeGreaterThan(0.95)
    expect(en(-1200, 0)).toBe(0)
    expect(en(700, 0)).toBeLessThan(0.05)
  })

  it('el suelo del camino es la cota del camino', () => {
    for (const [x, z, c] of r.caminos![0].puntos) expect(Math.abs(cota(r, x, z) - c)).toBeLessThan(1)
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

  it('los camiones no pasan por debajo de una correa ni por dentro de un edificio', () => {
    type Punto = [x: number, z: number]
    const enMetros = (puntos: number[][]) =>
      puntos.map(([lon, lat]): Punto => {
        const { x, z } = aEscena(r, lon, lat)
        return [x, z]
      })
    const alTramo = ([x, z]: Punto, [ax, az]: Punto, [bx, bz]: Punto) => {
      const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)))
      return Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z)
    }
    const conPuntos = (tipo: string) => lugares.instalaciones.flatMap((d) => (d.tipo === tipo && 'puntos' in d && d.puntos ? [enMetros(d.puntos)] : []))
    const correas = conPuntos('correa').flatMap((p) => p.slice(1).map((b, i) => [p[i], b] as const))
    const edificios = [...Object.values(PLANTAS), ALREDEDORES].flatMap((p) =>
      [...(p.naves ?? []), ...(p.molienda ?? [])].map(([[px, py], , d]) => ({ c: [px * 10 - mx, py * 10 - mz] as Punto, radio: Math.hypot(d.w, d.d) / 2 })),
    )
    for (const camino of conPuntos('camino'))
      camino.slice(1).forEach((b, i) => {
        const a = camino[i]
        const pasos = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 20)
        for (let k = 0; k <= pasos; k++) {
          const p: Punto = [a[0] + ((b[0] - a[0]) * k) / pasos, a[1] + ((b[1] - a[1]) * k) / pasos]
          for (const [c, d] of correas) expect(alTramo(p, c, d)).toBeGreaterThan(25)
          for (const e of edificios) expect(Math.hypot(p[0] - e.c[0], p[1] - e.c[1])).toBeGreaterThan(e.radio + 15)
        }
      })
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
