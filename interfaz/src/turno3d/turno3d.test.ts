// Que el 3D muestre lo que dice la simulación: cada camión en su lugar en cada minuto, sin saltos y sin pasar por encima de nadie.
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { cargando } from '../distrito/maniobras'
import { tallarRajos } from '../distrito/rajos'
import { DEF_RAJOS } from '../distrito/recursos'
import { cargarRelieve, cota, type Relieve } from '../distrito/relieve'
import type { EnTrayecto, Trayecto } from '../distrito/trayecto'
import { PARAMETROS, type Parametros, simular } from '../modelo/simulacion'
import { construirTurno } from './escenario'
import { FILA, Plan } from './plan'
import { CHANCADOR, PUESTOS, type Rutas, trazarRutas } from './puestos'
import { seTopan } from './trafico'

let r: Relieve
let bahias: ReturnType<typeof construirTurno>['bahias']
const rutas = new Map<number, Rutas>()
const rutasDe = (palas: number) => rutas.get(palas) ?? rutas.set(palas, trazarRutas(r, bahias, palas)).get(palas)!

beforeAll(async () => {
  vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync(`public/distrito/${url.split('/').pop()}`)))
  r = await cargarRelieve('./distrito/')
  vi.unstubAllGlobals()
  tallarRajos(r, DEF_RAJOS)
  bahias = construirTurno(r, () => 0).bahias
})

const turno = (p: Parametros, semilla = 1000) => {
  const { registro } = simular(p, semilla, true)
  return { registro: registro!, plan: new Plan(p, registro!, rutasDe(p.palas)) }
}
const CASOS: [camiones: number, palas: number, semilla: number][] = [[12, 2, 1000], [4, 1, 1003], [24, 2, 1001], [20, 3, 1002], [40, 8, 1005]]
const conCaso = ([camiones, palas]: (typeof CASOS)[number]): Parametros => ({ ...PARAMETROS, camiones, palas })
const puntos = (t: Trayecto, cada = 6) => {
  const sal: EnTrayecto[] = []
  for (let d = 0; d <= t.largo; d += cada) t.a(d, (sal[sal.length] = { x: 0, z: 0, rumbo: 0, rodado: 0 }))
  return sal
}

describe('las rutas del turno', () => {
  it('el camino llega al piso del rajo y al chancador, sin escalones', () => {
    const { puntos: p } = r.caminos!.find((c) => c.descarga === CHANCADOR)!
    p.slice(1).forEach(([x, z, c], i) => {
      const l = Math.hypot(x - p[i][0], z - p[i][1])
      expect(l).toBeLessThan(22)
      expect(Math.abs(c - p[i][2]) / Math.max(l, 6), `${Math.round(x)}, ${Math.round(z)}`).toBeLessThan(0.16)
    })
    const [x, z, c] = p[p.length - 1]
    expect(Math.abs(cota(r, x + 30, z) - c)).toBeLessThan(1.5)
  })

  it('ningún camión sube una pared: van por el camino o por el piso', () => {
    const { ida, vuelta, aLaPala, aLaBahia } = rutasDe(PUESTOS.length)
    for (const t of [...ida, ...vuelta.flat(), ...aLaPala, ...aLaBahia]) {
      const p = puntos(t)
      p.slice(2).forEach((b, i) => {
        const a = p[i]
        const sube = Math.abs(cota(r, b.x, b.z) - cota(r, a.x, a.z)) / 12
        // por dentro de una curva cerrada la pista es más corta que el eje: ahí la pendiente llega a un 21 %
        expect(sube, `en ${Math.round(a.x)}, ${Math.round(a.z)}`).toBeLessThan(0.22)
      })
    }
  })

  it('nadie pasa por encima de una pala', () => {
    const { ida, vuelta, aLaPala } = rutasDe(PUESTOS.length)
    PUESTOS.forEach((q, k) =>
      [...ida, ...vuelta.flat(), ...aLaPala].forEach((t) => {
        // la suya la tiene al lado; las demás, lejos
        for (const p of puntos(t)) expect(Math.hypot(p.x - q.x, p.z - q.z), `pala ${k + 1}, en ${Math.round(p.x)}, ${Math.round(p.z)}`).toBeGreaterThan(19)
      }),
    )
  })
})

describe('el plan del turno', () => {
  it('los camiones no saltan: entre un momento y el siguiente avanzan lo que da su velocidad', () => {
    const PASO = 0.02
    for (const caso of CASOS) {
      const { plan } = turno(conCaso(caso), caso[2])
      plan.poner(0)
      let antes = plan.camiones.map(({ x, z }) => ({ x, z }))
      for (let t = PASO; t < 720; t += PASO) {
        plan.poner(t)
        plan.camiones.forEach((c, j) => {
          const d = Math.hypot(c.x - antes[j].x, c.z - antes[j].z)
          // el viaje más apurado del modelo no pasa de unos 30 m en este paso
          if (d > 34) throw new Error(`${caso}: el camión ${j + 1} saltó ${Math.round(d)} m en el minuto ${t.toFixed(2)} (${c.haciendo})`)
          antes[j].x = c.x
          antes[j].z = c.z
        })
      }
      antes = []
    }
  }, 60_000)

  it('cuando termina de cargar está al lado de su pala, y cuando termina de vaciar, en una bahía vacío', () => {
    for (const caso of CASOS) {
      const { registro, plan } = turno(conCaso(caso), caso[2])
      registro.camiones.forEach((tramos, j) => {
        for (const s of tramos) {
          if (s.fin > 720 || (s.tipo !== 'carga' && s.tipo !== 'descarga')) continue
          plan.poner(s.fin - 1e-6)
          const c = plan.camiones[j]
          const lugares = s.tipo === 'carga' ? [cargando(PUESTOS[s.pala])] : bahias
          expect(Math.min(...lugares.map((l) => Math.hypot(l.x - c.x, l.z - c.z)))).toBeLessThan(1)
          expect(c.carga).toBeCloseTo(s.tipo === 'carga' ? 1 : 0, 2)
        }
      })
    }
  })

  it('en una fila quieta cada uno espera detrás del otro', () => {
    const { registro, plan } = turno(conCaso([24, 2, 1001]), 1001)
    let filas = 0
    for (let t = 100; t < 700; t += 7.3) {
      plan.poner(t)
      for (let k = 0; k < 2; k++) {
        const enFila = registro.camiones.flatMap((tramos, j) => (tramos.some((s) => s.tipo === 'cola_pala' && s.pala === k && s.inicio + 0.5 < t && t < s.fin) ? [plan.camiones[j]] : []))
        // mientras el primero se arrima a la pala, la fila se está moviendo
        if (registro.camiones.some((tramos) => tramos.some((s) => s.tipo === 'carga' && s.pala === k && t - s.inicio < 1.4 && t > s.inicio))) continue
        enFila.forEach((a, i) => enFila.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(FILA * 0.6)))
        filas += Number(enFila.length > 1)
      }
    }
    expect(filas).toBeGreaterThan(20)
  })

  it('no se atraviesan: ni en la pala, ni en el chancador, ni al adelantarse en el camino', () => {
    for (const [camiones, palas, semilla] of [[8, 1, 1006], [12, 2, 1000], [13, 2, 1002], [14, 3, 1003], [20, 3, 1002], [24, 2, 1001]] as typeof CASOS) {
      const { plan } = turno(conCaso([camiones, palas, semilla]), semilla)
      const PASO = 0.05
      const roces = { arrimandose: 0, andando: 0 }
      // el turno parte con todos en las palas: los primeros minutos la fila puede no caber en el piso
      for (let t = 5; t < 720; t += PASO) {
        plan.poner(t)
        plan.camiones.forEach((a, i) => {
          for (const b of plan.camiones.slice(i + 1)) {
            if (!seTopan(a, b, -0.3)) continue
            roces[/cargando|vaciando/.test(a.haciendo + b.haciendo) ? 'arrimandose' : 'andando'] += PASO
          }
        })
      }
      // de 720 minutos. Lo que queda es algún adelantamiento con otro de frente, cuando el camino va lleno
      expect(roces.arrimandose, `${camiones} camiones y ${palas} palas, al arrimarse`).toBeLessThan(0.16)
      expect(roces.andando, `${camiones} camiones y ${palas} palas, andando`).toBeLessThan(1.2)
    }
  })

  it('la pala no se mueve mientras la reparan, y vacía cuatro baldadas por camión', () => {
    const p = { ...conCaso([12, 2, 1000]), mtbfPala: 120 }
    const { registro, plan } = turno(p, 1004)
    const rota = registro.reparaciones[0][0]
    expect(rota).toBeDefined()
    plan.poner((rota.inicio + Math.min(720, rota.fin)) / 2)
    expect(plan.palas[0].detenida).toBe(true)
    const carga = registro.camiones.flat().find((s) => s.tipo === 'carga' && s.pala === 1 && s.inicio > 100)!
    const j = registro.camiones.findIndex((tramos) => tramos.includes(carga))
    const niveles = new Set<number>()
    for (let t = carga.inicio; t < carga.fin; t += 0.01) {
      plan.poner(t)
      niveles.add(Math.round(plan.camiones[j].carga * 100))
    }
    for (const n of [0, 25, 50, 75, 100]) expect(niveles, `${n} %`).toContain(n)
  })
})
