// Los últimos 7 días, hora por hora: se arrastra o se le da play, y todo el proceso muestra cómo estaba en ese momento. Las
// marcas son las novedades de los equipos.
import { Pause, Play } from 'lucide-react'
import { useEffect, useState } from 'react'
import { EQUIPO, ESTADOS_EQUIPO, NOVEDADES } from '../distrito/demo'
import { COLOR_EQUIPO } from '../distrito/ui'
import { desdeHora, HORA_CORTE, momento } from './datos'

const MARCAS = NOVEDADES.map((n) => ({ ...n, h: desdeHora(n.codigo) })).sort((a, b) => a.h - b.h)
const DIAS = Array.from({ length: HORA_CORTE + 1 }, (_, h) => ({ h, ...momento(h) })).filter((m) => m.hora === '00:00')

export function LineaDeTiempo({ h, alMover }: { h: number; alMover: (h: number | ((antes: number) => number)) => void }) {
  const [anda, setAnda] = useState(false)
  useEffect(() => {
    if (!anda) return
    const t = setInterval(() => alMover((x) => Math.min(HORA_CORTE, x + 1)), 110)
    return () => clearInterval(t)
  }, [anda, alMover])
  useEffect(() => {
    if (h >= HORA_CORTE) setAnda(false)
  }, [h])
  const m = momento(h)
  const enCorte = h === HORA_CORTE
  return (
    <div className="flex items-center gap-3 border-b px-3 py-2.5 sm:px-4">
      <button
        type="button"
        onClick={() => {
          if (!anda && enCorte) alMover(0)
          setAnda(!anda)
        }}
        aria-label={anda ? 'Pausar' : 'Ver pasar los últimos 7 días'}
        title={anda ? 'Pausar' : 'Ver pasar los últimos 7 días'}
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-acento text-sobre-acento hover:brightness-110"
      >
        {anda ? <Pause className="size-4" aria-hidden /> : <Play className="ml-0.5 size-4" aria-hidden />}
      </button>
      <div className="relative min-w-0 flex-1 pt-3.5 pb-4">
        {MARCAS.map((n) => (
          <button
            key={n.codigo}
            type="button"
            tabIndex={-1}
            title={`${EQUIPO.get(n.codigo)?.corto}: ${n.nota}`}
            onClick={() => alMover(Math.min(HORA_CORTE, Math.ceil(n.h)))}
            className="absolute top-0 grid size-4 -translate-x-1/2 place-items-center"
            style={{ left: `calc(8px + (100% - 16px) * ${n.h / HORA_CORTE})` }}
          >
            <span className="block size-2 rotate-45 rounded-[1.5px]" style={{ background: n.estado === 'operativo' ? 'var(--alerta)' : COLOR_EQUIPO[n.estado], opacity: h >= n.h ? 1 : 0.35 }} />
            <span className="sr-only">
              {EQUIPO.get(n.codigo)?.corto}, {ESTADOS_EQUIPO[n.estado]}
            </span>
          </button>
        ))}
        <input
          type="range"
          min={0}
          max={HORA_CORTE}
          value={h}
          onChange={(e) => {
            setAnda(false)
            alMover(Number(e.target.value))
          }}
          aria-label="Hora que se mira"
          aria-valuetext={`${m.semana} ${m.dia} de diciembre, ${m.hora}`}
          className="block h-4 w-full"
        />
        {DIAS.map((d) => (
          <span key={d.h} aria-hidden className="absolute bottom-0 -translate-x-1/2 text-[10.5px] whitespace-nowrap text-tinta-tenue" style={{ left: `calc(8px + (100% - 16px) * ${(d.h + 12) / HORA_CORTE})`, display: d.h + 12 > HORA_CORTE ? 'none' : undefined }}>
            {d.semana} <span className="hidden sm:inline">{d.dia}</span>
          </span>
        ))}
      </div>
      <p className="w-[6.4rem] shrink-0 text-right leading-tight">
        <span className="cifras block text-[14px] font-semibold">
          {m.semana} {m.dia}, {m.hora}
        </span>
        {enCorte ? (
          <span className="text-[11.5px] text-tinta-tenue">hora del corte</span>
        ) : (
          <button type="button" onClick={() => (setAnda(false), alMover(HORA_CORTE))} className="text-[11.5px] font-medium text-acento hover:underline">
            ir al corte
          </button>
        )}
      </p>
    </div>
  )
}
