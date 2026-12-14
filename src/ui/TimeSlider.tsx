import { useStore } from '../store'

export function TimeSlider() {
  const hour = useStore((s) => s.hour)
  const setHour = useStore((s) => s.setHour)
  const hh = Math.floor(hour)
  const mm = Math.round((hour - hh) * 60)
  return (
    <div className="time">
      <span aria-hidden>☀</span>
      <input type="range" min={6} max={22} step={0.25} value={hour} onChange={(e) => setHour(+e.target.value)} aria-label="Time of day" />
      <span aria-hidden>☾</span>
      <b>
        {String(hh).padStart(2, '0')}:{String(mm).padStart(2, '0')}
      </b>
    </div>
  )
}
