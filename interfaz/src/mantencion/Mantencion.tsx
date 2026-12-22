// El marco de las tres vistas de mantención, con su filtro por área. Todo DEMO, con los mismos equipos que el distrito 3D y
// el proceso.
import { useCallback, useMemo, useState } from 'react'
import { CORTE } from '../distrito/demo'
import { AREAS, type Area } from '../distrito/sectores'
import { Calendario } from './Calendario'
import { Costos } from './Costos'
import { OTS, PERSONAS } from './datos'
import { Personas } from './Personas'

export type VistaMantencion = 'calendario' | 'personas' | 'costos'

const TITULOS: Record<VistaMantencion, { titulo: string; cuenta: string }> = {
  calendario: { titulo: 'Calendario de mantención', cuenta: 'Qué se hizo y qué falta en cada equipo, día por día. Toca un día para ver por qué se ve así, y una orden para abrirla.' },
  personas: { titulo: 'Las personas de mantención', cuenta: 'Quién hace cada trabajo, cuánta carga tiene y qué competencias se le vencen. Son ficticias: todas llevan «DEMO» en el nombre.' },
  costos: { titulo: 'Los costos de mantención', cuenta: 'Cuánto se ha gastado contra el presupuesto, por mes, por sector y por equipo.' },
}

export function Mantencion({ vista }: { vista: VistaMantencion }) {
  const [area, setArea] = useState<Area | 'todas'>('todas')
  const ots = useMemo(() => (area === 'todas' ? OTS : OTS.filter((o) => o.area === area)), [area])
  const gente = useMemo(() => (area === 'todas' ? PERSONAS : PERSONAS.filter((p) => p.area === area)), [area])
  const quitarArea = useCallback(() => setArea('todas'), [])
  const { titulo, cuenta } = TITULOS[vista]

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div className="max-w-[72ch]">
          <h2 id="mantencion-titulo" className="ancha text-[1.6rem] leading-tight font-bold tracking-[-0.01em] sm:text-[1.9rem]">
            {titulo}
          </h2>
          <p className="mt-1 text-[14.5px] leading-relaxed text-tinta-suave">{cuenta}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-[13px] text-tinta-suave">
            Área
            <select value={area} onChange={(e) => setArea(e.target.value as Area | 'todas')} className="h-8 rounded-md border bg-superficie px-2 text-[13px] text-tinta">
              <option value="todas">Todo el distrito</option>
              {AREAS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre}
                </option>
              ))}
            </select>
          </label>
          <p className="inline-flex items-center gap-2 rounded-md border border-alerta/40 bg-alerta-tinte px-2.5 py-1.5 text-[12.5px] text-tinta-suave">
            <span className="font-bold tracking-[0.08em] text-alerta">DEMO</span>
            Corte {CORTE.texto}
          </p>
        </div>
      </div>

      {vista === 'calendario' && <Calendario ots={ots} alQuitarArea={quitarArea} />}
      {vista === 'personas' && <Personas gente={gente} ots={ots} />}
      {vista === 'costos' && <Costos ots={ots} />}
    </div>
  )
}
