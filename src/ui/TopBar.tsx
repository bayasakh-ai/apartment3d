import { BUILDING, STATUS_COLOR, findUnit } from '../data/building'
import { useStore } from '../store'

export function TopBar() {
  const s = useStore()
  const unit = findUnit(s.unitId)
  const room = unit?.type.plan.find((r) => r.id === s.roomId)

  const crumbs: { label: string; go?: () => void }[] = [{ label: BUILDING.name, go: s.view !== 'building' ? s.goBuilding : undefined }]
  if (s.floor !== null) crumbs.push({ label: `Floor ${s.floor}`, go: s.view !== 'floor' ? () => s.goFloor(s.floor!) : undefined })
  if (unit) crumbs.push({ label: `Unit ${unit.id}`, go: s.view === 'room' ? () => s.goUnit(unit.id, unit.floor) : undefined })
  if (room) crumbs.push({ label: room.name })

  return (
    <header className="topbar">
      {s.view !== 'building' && (
        <button className="back" onClick={s.back} aria-label="Back">
          ←
        </button>
      )}
      <nav className="crumbs">
        {crumbs.map((c, i) => (
          <span key={i}>
            {i > 0 && <span className="sep">›</span>}
            {c.go ? <button onClick={c.go}>{c.label}</button> : <b>{c.label}</b>}
          </span>
        ))}
      </nav>
      <div className="legend">
        {(['available', 'reserved', 'sold'] as const).map((k) => (
          <span key={k}>
            <i style={{ background: STATUS_COLOR[k] }} />
            {k}
          </span>
        ))}
      </div>
    </header>
  )
}
