import { useMemo } from 'react'
import { useT } from '../i18n'
import { daylight, type Season } from '../scene/solar'
import { useStore } from '../store'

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

  return (
    <div className="time">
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
      </div>
      {day.rise !== null && day.set !== null && <small>{t('sunTimes', { r: fmt(day.rise), s: fmt(day.set) })}</small>}
    </div>
  )
}
