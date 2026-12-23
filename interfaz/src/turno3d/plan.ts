// Lo que pasa en el rajo en el minuto t del turno, a partir del registro de la simulación: dónde va cada camión, cuánto lleva,
// cómo avanza su fila, y en qué parte de su ciclo está cada pala. No dibuja nada.
import type { CamionDibujado } from '../distrito/camiones'
import type { Parametros, Registro, Tramo } from '../modelo/simulacion'
import type { Rutas } from './puestos'
import { Adelantos, conPausa, type Corrimiento, type Pausa, seTopan, suave, type Viaje } from './trafico'
import type { EnTrayecto, Trayecto } from '../distrito/trayecto'

/** Lo que ocupa un camión en la fila, con su espacio, en metros. El segundo espera más atrás: deja lugar para dar la vuelta. */
export const FILA = 30
const SEGUNDO = 50
/** Cuánto se demora la fila en avanzar un lugar, en minutos del turno. */
const AVANCE = 0.35
/** Las baldadas con que se llena un camión. */
export const BALDADAS = 4
/** Qué parte de la descarga es retroceder hasta la bahía. */
const A_LA_BAHIA = 0.42
/** Hasta cuántos metros avanza el que sale de la pala antes de ceder el paso: ya dejó libre el lugar. */
const ALTO = 60

export type Haciendo = 'vacio' | 'cargado' | 'en-cola' | 'cargando' | 'vaciando'

export interface CamionEnTurno extends CamionDibujado {
  haciendo: Haciendo
}

export interface PalaEnTurno {
  /** El reloj de su ciclo, en los segundos del modelo 3D (cavar, girar, vaciar y volver). */
  ciclo: number
  /** En reparación: no se mueve. */
  detenida: boolean
}

/** Alguien que se atiende en una fila, en orden: cuándo le toca, cuándo deja libre el primer lugar y cuándo termina. Si el turno
 * cierra antes, nunca. */
interface Atendido {
  inicio: number
  deja: number
  fin: number
}

interface Paso {
  tipo: Tramo['tipo']
  inicio: number
  fin: number
  ruta: Trayecto
  /** A cuántos metros termina: en un viaje, al final de la fila que haya cuando llegue. */
  hasta: number
  fila: Atendido[]
  lugar: number
  /** En la fila de una pala: desde qué lugar se salta un cruce, y cuántos metros. */
  salta?: readonly [lugar: number, metros: number]
  /** En un viaje: dónde cede el paso, si tiene que hacerlo. */
  pausa?: Pausa
  /** Al arrimarse a la pala o a la bahía: cuánto toma, y cuánto de eso espera a que el anterior salga. */
  maniobra: number
  espera: number
}

/** El último de una lista (ordenada por `inicio`) que ya empezó en el minuto t; -1 si ninguno. */
function ultimoEn(lista: { inicio: number }[], t: number) {
  let bajo = 0
  let alto = lista.length - 1
  let encontrado = -1
  while (bajo <= alto) {
    const medio = (bajo + alto) >> 1
    if (lista[medio].inicio <= t) {
      encontrado = medio
      bajo = medio + 1
    } else alto = medio - 1
  }
  return encontrado
}

/** Cuántos tiene adelante en la fila; mientras avanza un lugar, un número con decimales. */
function adelante(fila: Atendido[], lugar: number, t: number) {
  let n = 0
  for (let i = lugar - 1; i >= 0 && fila[i].deja > t - AVANCE; i--) n += 1 - suave((t - fila[i].deja) / AVANCE)
  return n
}

/** A cuántos metros del primer lugar espera quien tiene `n` camiones adelante. */
const atras = (n: number, salta?: Paso['salta']) => Math.min(n, 1) * SEGUNDO + Math.max(0, n - 1) * FILA + (salta ? suave(n - salta[0] + 1) * salta[1] : 0)

/** Cuántos metros de su trayecto lleva en el minuto t. */
function metros(s: Paso, t: number) {
  switch (s.tipo) {
    case 'acarreo':
    case 'retorno':
      return s.ruta.avance(((s.pausa ? conPausa(t, s.pausa) : t) - s.inicio) / (s.fin - s.inicio), s.hasta)
    case 'carga':
    case 'descarga':
      return s.ruta.avance((t - s.inicio - s.espera) / (s.maniobra - s.espera), s.hasta)
    default:
      return Math.max(0, s.ruta.largo - atras(adelante(s.fila, s.lugar, t), s.salta))
  }
}

// ---- el ciclo del modelo de la pala (26 s): a los 9 tiene el balde arriba, lleno; a los 14 vacía; a los 16,5 empieza a volver
const CICLO = 26
const LISTA = 9
const VACIA = 14.2
const TERMINA = 16

/** El minuto en que un viaje lleva `d` metros. */
function llegaA(s: Paso, d: number) {
  let [a, b] = [s.inicio, s.fin]
  for (let i = 0; i < 16; i++) {
    const m = (a + b) / 2
    if (metros(s, m) < d) a = m
    else b = m
  }
  return b
}

const [UNO, OTRO] = [{}, {}] as [EnTrayecto, EnTrayecto]
/** ¿Va libre desde el minuto `t`, hasta llevar `lejos` metros o llegar a `fin`? Con `aire` metros entre un camión y otro. */
function libre(s: Paso, t: number, lejos: number, fin: number, otros: Paso[], aire: number) {
  for (; t < fin; t += 0.04) {
    const d = metros(s, t)
    if (d > lejos) return true
    s.ruta.a(d, UNO)
    for (const o of otros) {
      if (t < o.inicio || t > (o.maniobra ? o.inicio + o.maniobra : o.fin)) continue
      o.ruta.a(metros(o, t), OTRO)
      if (seTopan(UNO, OTRO, aire)) return false
    }
  }
  return true
}

export class Plan {
  readonly camiones: CamionEnTurno[]
  readonly palas: PalaEnTurno[]
  private pasos: Paso[][]
  /** Las cargas de cada pala, en orden. */
  private cargas: Atendido[][]
  private adelantos: Adelantos
  private corre: Corrimiento[]

  constructor(
    private p: Parametros,
    private registro: Registro,
    rutas: Rutas,
  ) {
    this.camiones = registro.camiones.map(() => ({ x: 0, y: 0, z: 0, rumbo: 0, rodado: 0, tolva: 0, carga: 0, haciendo: 'vacio' }))
    this.palas = Array.from({ length: p.palas }, () => ({ ciclo: LISTA, detenida: false }))
    this.corre = registro.camiones.map(() => ({ largo: 0, lado: 0, giro: 0 }))

    // ---- el orden en que se atiende a cada uno en cada fila
    type Lugar = { i: number; fila: Atendido[] }
    const lugares = new Map<Tramo, Lugar>()
    const ordenar = (esperas: { cola: Tramo; atencion?: Tramo }[]) => {
      const orden = [...esperas].sort((a, b) => (a.atencion?.inicio ?? Infinity) - (b.atencion?.inicio ?? Infinity) || a.cola.inicio - b.cola.inicio)
      const fila = orden.map(({ atencion: a }): Atendido => (a ? { inicio: a.inicio, deja: a.inicio + this.maniobra(a), fin: a.fin } : { inicio: Infinity, deja: Infinity, fin: Infinity }))
      orden.forEach(({ cola, atencion }, i) => {
        lugares.set(cola, { i, fila })
        if (atencion) lugares.set(atencion, { i, fila })
      })
      return fila
    }
    const enFila = (tipo: Tramo['tipo'], pala?: number) =>
      registro.camiones.flatMap((tramos) => tramos.flatMap((cola, i) => (cola.tipo === tipo && (pala === undefined || cola.pala === pala) ? [{ cola, atencion: tramos[i + 1] as Tramo | undefined }] : [])))
    this.cargas = Array.from({ length: p.palas }, (_, k) => ordenar(enFila('cola_pala', k)))
    const vaciados = ordenar(enFila('cola_chancador'))

    // ---- cada tramo, con su trayecto
    this.pasos = registro.camiones.map((tramos) => {
      let bahia = 0
      return tramos.map((t, i): Paso => {
        const suyo = lugares.get(t)
        /** De un viaje: el final de la fila que haya cuando llegue. */
        const alFinal = (ruta: Trayecto, llega: Lugar, salta?: Paso['salta']): Paso => {
          const { fila, i: lugar } = llega
          return { tipo: t.tipo, inicio: t.inicio, fin: t.fin, ruta, fila, lugar, salta, hasta: Math.max(0, ruta.largo - atras(adelante(fila, lugar, t.fin), salta)), maniobra: 0, espera: 0 }
        }
        switch (t.tipo) {
          case 'cola_pala':
            return alFinal(rutas.vuelta[bahia][t.pala], suyo!, rutas.salta[t.pala])
          case 'acarreo':
          case 'cola_chancador':
            return alFinal(rutas.ida[t.pala], (t.tipo === 'acarreo' ? lugares.get(tramos[i + 1]) : suyo) ?? { fila: vaciados, i: vaciados.length })
          case 'retorno': {
            const k = t.hacia ?? t.pala
            return alFinal(rutas.vuelta[bahia][k], lugares.get(tramos[i + 1]) ?? { fila: this.cargas[k], i: this.cargas[k].length }, rutas.salta[k])
          }
          case 'carga':
          case 'descarga': {
            if (t.tipo === 'descarga') bahia = suyo!.i % rutas.aLaBahia.length
            const ruta = t.tipo === 'carga' ? rutas.aLaPala[t.pala] : rutas.aLaBahia[bahia]
            return { tipo: t.tipo, inicio: t.inicio, fin: t.fin, ruta, hasta: ruta.largo, fila: suyo!.fila, lugar: suyo!.i, maniobra: this.maniobra(t), espera: 0 }
          }
        }
      })
    })
    this.cederElPaso()

    // ---- los que van por el camino en el mismo sentido
    const viajes = (tipo: Tramo['tipo']) =>
      this.pasos.flatMap((pasos, camion) => pasos.flatMap((s): Viaje[] => (s.tipo === tipo ? [{ camion, inicio: s.inicio, fin: s.fin, ruta: s.ruta, hasta: s.hasta, metros: (t) => metros(s, t) }] : [])))
    this.adelantos = new Adelantos([viajes('acarreo'), viajes('retorno')], rutas.comun)
    this.poner(0)
  }

  /** Cuánto toma ponerse en su lugar. En la pala es el posicionamiento, sin que se vea ni eterno ni de un salto. */
  private maniobra({ tipo, inicio, fin }: Tramo) {
    const dura = fin - inicio
    return tipo === 'descarga' ? A_LA_BAHIA * dura : Math.min(0.45 * dura, Math.max(0.16 * dura, this.p.posicionamiento))
  }

  /** El que sale espera a los que vienen llegando, y el que se arrima a la pala, a que el anterior salga. */
  private cederElPaso() {
    const de = (tipo: Tramo['tipo']) => this.pasos.flatMap((pasos) => pasos.filter((s) => s.tipo === tipo)).sort((a, b) => a.inicio - b.inicio)
    const [idas, vueltas, descargas] = [de('acarreo'), de('retorno'), de('descarga')]
    // los que esperan más atrás del cruce lo pasan cuando su fila avanza
    const atrasados = de('cola_pala').filter((s) => s.salta && adelante(s.fila, s.lugar, s.inicio) > s.salta[0] - 1)
    const ceder = (s: Paso, alto: number, lejos: number, otros: Paso[]) => {
      if (!otros.length) return
      const dura = s.fin - s.inicio
      const en = alto ? llegaA(s, alto) : s.inicio
      // con holgura; si no hay cómo, por lo menos sin rozarse
      for (const aire of [3, 0.6])
        for (let espera = 0; espera < Math.min(1.6, dura * 0.2); espera += 0.1) {
          s.pausa = espera ? { en, dura: espera, vuelve: Math.min(3, (dura - espera) * 0.6) } : undefined
          if (libre(s, en - 0.1, lejos, s.fin, otros, aire)) return
        }
      s.pausa = undefined
    }
    for (const s of vueltas) ceder(s, 0, 90, descargas.filter((o) => Math.abs(o.inicio - s.inicio) < 2.5))
    idas.forEach((s, i) => {
      const [llegan, salieron] = [vueltas.filter((o) => o.fin > s.inicio && o.fin < s.inicio + 4), idas.slice(Math.max(0, i - 12), i).filter((o) => o.inicio > s.inicio - 2.5)]
      const cruzan = atrasados.filter((o) => o.inicio < s.inicio + 3 && o.fin > s.inicio)
      ceder(s, ALTO, s.ruta.via[0] + 20, [...llegan, ...salieron, ...cruzan])
    })
    // quién cargó antes que cada uno, y su salida
    const salidas = new Map<Atendido, Paso>()
    for (const pasos of this.pasos) pasos.forEach((s, i) => s.tipo === 'acarreo' && salidas.set(pasos[i - 1].fila[pasos[i - 1].lugar], s))
    for (const s of de('carga')) {
      const sale = salidas.get(s.fila[s.lugar - 1])
      if (!sale || s.inicio - sale.inicio > 1.5) continue
      const tope = 0.6 * s.maniobra
      for (s.espera = 0; s.espera < tope && !libre(s, s.inicio, Infinity, s.inicio + s.maniobra, [sale], 2); ) s.espera += 0.03
    }
  }

  /** Deja a cada camión y a cada pala como están en el minuto t. */
  poner(t: number) {
    for (const c of this.corre) c.largo = c.lado = c.giro = 0
    this.adelantos.correr(t, this.corre)
    this.pasos.forEach((pasos, j) => this.camion(j, pasos, t))
    this.palas.forEach((pala, k) => {
      pala.detenida = this.registro.reparaciones[k].some((r) => r.inicio <= t && t < r.fin)
      if (!pala.detenida) pala.ciclo = this.ciclo(k, t)
    })
  }

  private camion(j: number, pasos: Paso[], t: number) {
    const e = this.camiones[j]
    // antes de su salida ya está en la fila de su primera pala
    const s = pasos[Math.max(0, ultimoEn(pasos, t))]
    e.tolva = 0
    if (!s) return
    const { largo, lado, giro } = this.corre[j]
    s.ruta.a(metros(s, t) + largo, e)
    // hacia la izquierda de quien maneja
    e.x -= Math.sin(e.rumbo) * lado
    e.z -= Math.cos(e.rumbo) * lado
    e.rumbo += giro
    const [dura, va] = [s.fin - s.inicio, t - s.inicio]
    switch (s.tipo) {
      case 'cola_pala':
      case 'cola_chancador':
        e.carga = s.tipo === 'cola_pala' ? 0 : 1
        e.haciendo = 'en-cola'
        return
      case 'acarreo':
      case 'retorno':
        e.carga = s.tipo === 'acarreo' ? 1 : 0
        e.haciendo = s.tipo === 'acarreo' ? 'cargado' : 'vacio'
        return
      case 'carga': {
        // sube de a baldadas, cuando la pala vacía
        const c = LISTA + Math.max(0, (va - s.maniobra) / (dura - s.maniobra)) * (CICLO * (BALDADAS - 1) + TERMINA - LISTA)
        const n = Math.floor((c - VACIA) / CICLO)
        e.carga = c < VACIA ? 0 : Math.min(1, (n + suave((c - VACIA - n * CICLO) / 0.8)) / BALDADAS)
        e.haciendo = 'cargando'
        return
      }
      case 'descarga': {
        const f = va / dura
        e.tolva = suave((f - 0.46) / 0.16) * (1 - suave((f - 0.8) / 0.18))
        e.carga = 1 - suave((f - 0.54) / 0.18)
        e.haciendo = 'vaciando'
      }
    }
  }

  /** En qué va la pala: cavando para el que viene, o llenando al que está al lado. */
  private ciclo(k: number, t: number) {
    const cargas = this.cargas[k]
    const i = ultimoEn(cargas, t)
    if (i < 0) return LISTA
    const { inicio, fin } = cargas[i]
    const m = this.maniobra({ tipo: 'carga', inicio, fin } as Tramo)
    const ultima = CICLO * (BALDADAS - 1) + TERMINA
    if (t >= fin) return ultima + (CICLO - TERMINA + LISTA) * suave((t - fin) / 0.5)
    if (t >= inicio + m) return LISTA + ((t - inicio - m) / (fin - inicio - m)) * (ultima - LISTA)
    // mientras el camión se acomoda, termina de llenar el balde que venía cavando
    const antes = i ? cargas[i - 1].fin : -Infinity
    return ultima + (CICLO - TERMINA + LISTA) * suave((t - antes) / Math.min(0.5, m))
  }
}
