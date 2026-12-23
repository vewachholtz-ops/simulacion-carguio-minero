// El distrito: los datos DEMO son siempre los mismos y cuadran entre vistas, el paso de coordenadas a la escena es el que
// usan los scripts del relieve, y cada equipo tiene su lugar, sus partes y su explicación.
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import { CORTE, DISTRITO, EQUIPO, estadoDe, generarDistrito, NOVEDADES } from './demo'
import { construirEquipo } from './equipos'
import { construirInstalaciones } from './instalaciones'
import lugares from './lugares.json'
import { Montaje } from './montaje'
import { ALREDEDORES, PLANTAS } from './plantas'
import { unidadesDelPuerto } from './puerto'
import puerto from './puerto.json'
import { ALTO_BANCO, cortarEnBancos, type DefRajo, enBancos, tallarRajos } from './rajos'
import { RECORRIDO } from './recorrido'
import { aEscena, bilineal, cargarRelieve, cota, FINURA_GRILLA, type Relieve } from './relieve'
import { SABER } from './saber'
import { SECTORES } from './sectores'
import { matrizDe, TAMANO, tipoDe, unidades } from './unidades'
import { CADA, chocan } from './vueltas'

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

const ENCUADRE = { mina: lugares.encuadre, puerto: puerto.encuadre }

/** Un relieve plano con el encuadre de cada lugar: alcanza para saber dónde queda cada cosa. */
function plano(lugar: 'mina' | 'puerto'): Relieve {
  const e = ENCUADRE[lugar]
  return {
    centro: { lat: e.lat, lon: e.lon },
    ladoX: e.mitadKmX * 2000,
    ladoZ: e.mitadKmZ * 2000,
    nx: 2,
    nz: 2,
    cotaMin: 0,
    cotaMax: 1,
    exageracion: e.exageracion,
    alturas: new Float32Array(4),
  }
}

describe('ubicaciones', () => {
  it('cada sector tiene su lugar dentro del encuadre de su relieve', () => {
    for (const s of SECTORES) {
      const r = plano(s.lugar)
      const { x, z } = aEscena(r, s.lon, s.lat)
      expect(Math.abs(x)).toBeLessThan(r.ladoX / 2)
      expect(Math.abs(z)).toBeLessThan(r.ladoZ / 2)
    }
    expect(SECTORES.filter((s) => s.lugar === 'puerto').map((s) => s.id)).toEqual(['puerto-coloso'])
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
    caminos: [{ sector: 'x', camiones: 1, descarga: 'CH-01', carga: 'PA-01', puntos: Array.from({ length: 60 }, (_, i) => [1050 - i * 12, 0, 2990 - i * 2]) }],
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
    const en = (x: number, z: number) => rajo.pared[Math.round((z - t.z0) / t.dz) * t.nx + Math.round((x - t.x0) / t.dx)]
    expect(en(-600, 0)).toBeGreaterThan(0.95)
    expect(en(0, 600)).toBeGreaterThan(0.95)
    expect(en(-1200, 0)).toBe(0)
    expect(en(700, 0)).toBeLessThan(0.05)
  })

  it('un banco es una berma plana y una cara que sube los 15 m', () => {
    // dentro de la berma la altura no cambia; de un banco al siguiente sube justo un banco
    expect(enBancos(3001)).toBeCloseTo(enBancos(3008), 9)
    expect(enBancos(3001 + ALTO_BANCO) - enBancos(3001)).toBeCloseTo(ALTO_BANCO, 9)
    // y en ninguna parte se aleja del terreno liso más de medio banco
    for (let c = 2600; c < 3000; c += 0.7) expect(Math.abs(enBancos(c) - c)).toBeLessThan(ALTO_BANCO / 2)
  })

  it('al cortar los bancos no queda ningún hueco ni un triángulo dado vuelta', () => {
    const pasos = cortarEnBancos(rajo, r.cotaMin, r.exageracion)
    let q = pasos.next()
    while (!q.done) q = pasos.next()
    const p = q.value.posicion
    expect(p.length).toBe(q.value.banco.length)
    expect(p.every(Number.isFinite)).toBe(true)
    // vistos desde arriba, los triángulos cubren la grilla completa una sola vez
    let area = 0
    let alReves = 0
    for (let i = 0; i < p.length; i += 9) {
      const a = ((p[i + 3] - p[i]) * (p[i + 8] - p[i + 2]) - (p[i + 6] - p[i]) * (p[i + 5] - p[i + 2])) / -2
      area += a
      if (a < -1e-2) alReves++
    }
    const lados = (t.nx - 1) * t.dx * (t.nz - 1) * t.dz
    expect(alReves).toBe(0)
    expect(Math.abs(area / lados - 1)).toBeLessThan(1e-4)
  })

  it('el suelo del camino es la cota del camino', () => {
    for (const [x, z, c] of r.caminos![0].puntos) expect(Math.abs(cota(r, x, z) - c)).toBeLessThan(1)
  })
})

describe('lugares de la foto', () => {
  const r = { centro: { lat: lugares.encuadre.lat, lon: lugares.encuadre.lon } }
  const mx = lugares.encuadre.mitadKmX * 1000
  const mz = lugares.encuadre.mitadKmZ * 1000

  const enMina = unidades(plano('mina'))
  const enPuerto = unidadesDelPuerto(plano('puerto'))
  const codigos = (lista: typeof enMina) => lista.flatMap((u) => u.equipos.flatMap((e) => (e.codigo ? [e.codigo] : [])))

  it('cada equipo (menos las flotas) tiene un solo lugar, en el relieve de su sector', () => {
    for (const [lugar, lista] of [['mina', enMina], ['puerto', enPuerto]] as const) {
      const delDemo = DISTRITO.sectores.filter((s) => s.def.lugar === lugar).flatMap((s) => s.equipos.filter((e) => !e.flota).map((e) => e.codigo))
      const puestos = codigos(lista)
      expect(new Set(puestos).size).toBe(puestos.length)
      expect([...puestos].sort()).toEqual([...delDemo].sort())
    }
  })

  it('las plantas quedan sobre su sector', () => {
    for (const [lugar, lista] of [['mina', enMina], ['puerto', enPuerto]] as const)
      for (const u of lista) {
        const s = SECTORES.find((x) => x.id === u.sector)!
        expect(s.lugar).toBe(lugar)
        const { x, z } = aEscena(plano(lugar), s.lon, s.lat)
        // las correas y los equipos de mina se reparten más allá del centro de su sector
        const deMina = ['mina'].includes(s.area)
        if (!deMina) expect(Math.hypot(u.x - x, u.z - z)).toBeLessThan(s.radioM * 1.1)
      }
  })

  it('dos equipos no ocupan el mismo suelo', () => {
    for (const lista of [enMina, enPuerto])
      lista.forEach((u, i) =>
        lista.slice(i + 1).forEach((v) => {
          const radio = (q: typeof u) => (Math.min(q.suelo[0], q.suelo[1]) / 2) * q.escala
          expect(Math.hypot(u.x - v.x, u.z - v.z), `${codigos([u])} y ${codigos([v])}`).toBeGreaterThan((radio(u) + radio(v)) * 0.8)
        }),
      )
  })

  it('la posición de un equipo dentro de su edificio gira con él', () => {
    const u = enMina.find((x) => x.equipos.some((e) => e.codigo === 'MS-02'))!
    const e = u.equipos.find((x) => x.codigo === 'MS-02')!
    const m = matrizDe(u, 0, e).elements
    expect(Math.hypot(m[12] - u.x, m[14] - u.z)).toBeCloseTo(Math.hypot(e.x!, e.z!), 6)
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
    const edificios = [
      ...[...Object.values(PLANTAS), ALREDEDORES].flatMap((p) => (p.naves ?? []).map(([[px, py], , d]) => ({ c: [px * 10 - mx, py * 10 - mz] as Punto, radio: Math.hypot(d.w, d.d) / 2 }))),
      ...enMina.flatMap((u) => (u.nave ? [{ c: [u.x, u.z] as Punto, radio: Math.hypot(...u.suelo) / 2 }] : [])),
    ]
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

describe('los camiones', () => {
  it('dos nunca ocupan el mismo lugar, ni en la pala ni en los cruces', async () => {
    // el relieve de verdad, con sus caminos
    vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync(`public/distrito/${url.split('/').pop()}`)))
    const r = await cargarRelieve('./distrito/')
    vi.unstubAllGlobals()
    tallarRajos(r, lugares.areas.filter((a) => a.tipo === 'rajo') as unknown as DefRajo[])
    const { camiones } = construirInstalaciones(r, DISTRITO.sectores.filter((s) => s.def.lugar === 'mina').flatMap((s) => s.equipos))
    const e = camiones!.estados
    expect(e.length).toBeGreaterThan(15)
    // todas las rutas despachan al mismo ritmo: con un ciclo basta
    for (let t = 0; t < CADA; t++) {
      camiones!.mover(t, new THREE.Vector3(1e6, 1e6, 1e6))
      e.forEach((a, i) => e.slice(i + 1).forEach((b) => expect(chocan(a, b), `${t} s: ${a.sector} y ${b.sector} en ${Math.round(a.x)}, ${Math.round(a.z)}`).toBe(false)))
    }
  })

  it('no pasan por encima de una pala, de su frente ni de otra máquina, y nunca giran en el lugar', async () => {
    vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync(`public/distrito/${url.split('/').pop()}`)))
    const r = await cargarRelieve('./distrito/')
    vi.unstubAllGlobals()
    const { camiones, montaje } = construirInstalaciones(r, DISTRITO.sectores.filter((s) => s.def.lugar === 'mina').flatMap((s) => s.equipos))
    const maquinas = [...montaje.equipos.values()].filter((e) => ['PA', 'PE', 'CF', 'BU'].includes(e.tipo))
    expect(maquinas.length).toBeGreaterThan(15)
    const e = camiones!.estados
    const antes = e.map((c) => ({ ...c }))
    const p = new THREE.Vector3()
    // en una vuelta completa, cada camión pasa por todo su recorrido
    for (let t = 0; t < 1200; t += 0.5) {
      camiones!.mover(t, new THREE.Vector3(1e6, 1e6, 1e6))
      e.forEach((c, i) => {
        const donde = `${t} s, en ${Math.round(c.x)}, ${Math.round(c.z)}`
        for (const m of maquinas) {
          p.set(m.matriz.elements[12], 0, m.matriz.elements[14])
          const [dx, dz] = [c.x - p.x, c.z - p.z]
          if (Math.abs(dx) > 60 || Math.abs(dz) > 60) continue
          expect(Math.hypot(dx, dz), `${m.codigo}, ${donde}`).toBeGreaterThan(m.tipo === 'CF' ? 17.5 : 19)
          // el montón que está cavando, por delante
          const [adelante, alLado] = [dx * Math.cos(m.giro) - dz * Math.sin(m.giro), dx * Math.sin(m.giro) + dz * Math.cos(m.giro)]
          if (m.tipo === 'PA') expect(adelante > 0 && adelante < 55 && Math.abs(alLado) < 26, `el frente de ${m.codigo}, ${donde}`).toBe(false)
        }
        const [anda, gira] = [Math.hypot(c.x - antes[i].x, c.z - antes[i].z), Math.abs(Math.sin(c.rumbo - antes[i].rumbo))]
        if (t && gira > 0.05) expect(anda / gira, `radio de giro, ${donde}`).toBeGreaterThan(8)
        antes[i] = { ...c }
      })
    }
  })
})

describe('los equipos de cerca', () => {
  const tipos = [...new Set([...EQUIPO.keys()].map((c) => c.split('-')[0]))]

  it('cada tipo se arma, con sus partes nombradas y sus medidas', () => {
    for (const tipo of tipos) {
      const codigo = [...EQUIPO.keys()].find((c) => c.split('-')[0] === tipo)!
      for (const estado of ['operativo', 'mantencion', 'falla'] as const) {
        const m = construirEquipo({ codigo, estado })
        expect(m.grupo.children.length, codigo).toBeGreaterThan(0)
        expect(m.vista.distancia).toBeGreaterThan(10)
        expect(() => m.animar?.(3.2)).not.toThrow()
        if (tipo === 'CA') continue
        expect(m.partes.length, codigo).toBeGreaterThanOrEqual(3)
        for (const p of m.partes) {
          expect(p.nombre && p.texto, `${codigo}: ${p.nombre}`).toBeTruthy()
          // cada parte queda sobre el equipo o pegada a él, también las que se mueven
          m.grupo.updateMatrixWorld(true)
          const en = new THREE.Vector3(...p.en)
          if (p.sigue) p.sigue.localToWorld(en)
          const { w, h, d, x = 0, z = 0 } = m.caja
          expect(Math.abs(en.x - x), `${codigo}: ${p.nombre}`).toBeLessThan(w * 0.75 + 16)
          expect(Math.abs(en.z - z), `${codigo}: ${p.nombre}`).toBeLessThan(d * 0.75 + 6)
          expect(en.y, `${codigo}: ${p.nombre}`).toBeLessThan(h * 1.2 + 6)
          expect(en.y, `${codigo}: ${p.nombre}`).toBeGreaterThan(-30)
        }
      }
    }
  })

  it('la etiqueta de una parte que se mueve la acompaña', () => {
    for (const codigo of ['PA-01', 'PE-01', 'BU-01', 'MO-01', 'CF-01', 'AP-01', 'EW-01']) {
      const m = construirEquipo({ codigo, estado: 'operativo' })
      const p = m.partes.find((x) => x.sigue)!
      const en = (t: number) => {
        m.animar!(t)
        return p.sigue!.localToWorld(new THREE.Vector3(...p.en))
      }
      expect(en(0).distanceTo(en(6)), `${codigo}: ${p.nombre}`).toBeGreaterThan(0.4)
    }
  })

  it('los pilares que quedan entre la cámara y lo que se mira se esconden, y vuelven', () => {
    const u = unidades(plano('mina')).find((x) => x.equipos.some((e) => e.codigo === 'CI-02'))!
    const montaje = new Montaje([u], plano('mina'), EQUIPO, new Set(), new Set(), 0)
    const puesto = montaje.detallar('CI-02')!
    const adentro = puesto.centro.clone().applyMatrix4(puesto.matriz)
    const seVen = (z: number) => {
      montaje.acercar(new THREE.Vector3(0, 20, z).applyMatrix4(matrizDe(u, 0)), adentro)
      const filas: Record<string, boolean> = {}
      montaje.grupo.traverse((fila) => {
        if (fila.userData.fila === undefined) return
        fila.traverse((x) => x instanceof THREE.Mesh && (filas[fila.userData.fila > 0 ? 'delante' : 'atras'] = x.material.colorWrite))
      })
      return filas
    }
    expect(seVen(120)).toEqual({ delante: false, atras: true })
    expect(seVen(-120)).toEqual({ delante: true, atras: false })
    expect(seVen(0)).toEqual({ delante: true, atras: true })
  })

  it('todos tienen su medida y su explicación en palabras simples', () => {
    for (const tipo of tipos) {
      expect(TAMANO[tipo], tipo).toBeDefined()
      expect(SABER[tipo]?.hace, tipo).toBeTruthy()
    }
    for (const e of EQUIPO.values()) expect(e.corto).not.toMatch(/undefined|#|NaN/)
    expect(tipoDe({ codigo: 'MS-02' })).toBe('MS')
  })

  it('las novedades son de equipos que existen, y caen dentro de los últimos 7 días', () => {
    for (const n of NOVEDADES) {
      expect(EQUIPO.has(n.codigo)).toBe(true)
      expect(n.desde).toBeGreaterThan(0)
      expect(n.desde).toBeLessThan(168)
    }
  })

  it('el recorrido pasa por equipos que existen, en su sector', () => {
    expect(new Set(RECORRIDO.map((p) => p.id)).size).toBe(RECORRIDO.length)
    for (const p of RECORRIDO) {
      if (p.equipo) expect(EQUIPO.get(p.equipo)?.sector, p.id).toBe(p.sector)
      else expect(p.vista, p.id).toBeDefined()
    }
  })
})
