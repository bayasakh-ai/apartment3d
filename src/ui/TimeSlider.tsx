import { useMemo, useState } from 'react'
import { useT } from '../i18n'
import { daylight, type Season } from '../scene/solar'
import { useBuilding, useStore } from '../store'
import { renderedPlanFor } from '../scene/renderedPlan'

const SEASONS: Season[] = ['today', 'winter', 'spring', 'summer', 'autumn']
const fmt = (h: number) => {
  const hh = Math.floor(h)
  const mm = Math.round((h - hh) * 60)
  return `${String(mm === 60 ? hh + 1 : hh).padStart(2, '0')}:${String(mm === 60 ? 0 : mm).padStart(2, '0')}`
}

export function TimeSlider() {
  const t = useT()
  const hour = useStore((s) => s.hour)
  const season = useStore((s) => s.season)
  const setHour = useStore((s) => s.setHour)
  const setSeason = useStore((s) => s.setSeason)
  const day = useMemo(() => daylight(season), [season])
  const b = useBuilding()
  // on phones the bar would cover half of the 3D view, so it opens from a small button
  const [open, setOpen] = useState(false)
  const view = useStore((s) => s.view)
  const unitId = useStore((s) => s.unitId)
  // the rendered plan has its own baked daylight: the sun bar would change nothing there
  if (view === 'unit' && renderedPlanFor(b, b.findUnit(unitId))) return null

  return (
    <>
    <button className={`time-pill m-only glass-btn${open ? ' gone' : ''}`} onClick={() => setOpen(true)} aria-expanded={open} aria-label={t('timeOfDay')}>
      <span aria-hidden>{hour >= (day.rise ?? 7) && hour < (day.set ?? 19) ? '☀' : '☾'}</span> {fmt(hour)}
    </button>
    <div className={`time${open ? '' : ' shut'}`}>
      <div className="seasons">
        {SEASONS.map((x) => (
          <button key={x} className={season === x ? 'on' : ''} onClick={() => setSeason(x)}>
            {t(x)}
          </button>
        ))}
      </div>
      <div className="time-row">
        <span aria-hidden>☀</span>
        <input type="range" min={5} max={23} step={0.25} value={hour} onChange={(e) => setHour(+e.target.value)} aria-label={t('timeOfDay')} />
        <span aria-hidden>☾</span>
        <b>{fmt(hour)}</b>
        <button className="time-close m-only" onClick={() => setOpen(false)} aria-label={t('close')}>✕</button>
      </div>
      {day.rise !== null && day.set !== null && <small>{t('sunTimes', { r: fmt(day.rise), s: fmt(day.set) })}</small>}
    </div>
    </>
  )
}
