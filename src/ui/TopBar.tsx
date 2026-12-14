import { COMPLEX, MULTI, STATUS_COLOR } from '../data/building'
import { useName, useT } from '../i18n'
import { useBuilding, useStore } from '../store'

export function TopBar() {
  const s = useStore()
  const t = useT()
  const nm = useName()
  const b = useBuilding()
  const unit = b.findUnit(s.unitId)
  const room = unit?.rooms.find((r) => r.id === s.roomId)

  const crumbs: { label: string; go?: () => void }[] = MULTI
    ? [{ label: COMPLEX.name, go: s.view !== 'site' ? s.goSite : undefined }]
    : [{ label: COMPLEX.name, go: s.view !== 'building' ? () => s.goBuilding() : undefined }]
  if (MULTI && s.view !== 'site') crumbs.push({ label: t('buildingN', { n: b.label }), go: s.view !== 'building' ? () => s.goBuilding() : undefined })
  if (s.floor !== null) crumbs.push({ label: t('floorN', { n: s.floor }), go: s.view !== 'floor' ? () => s.goFloor(s.floor!) : undefined })
  if (unit) crumbs.push({ label: t('unitN', { n: unit.id }), go: s.view === 'room' ? () => s.goUnit(unit.id, unit.floor) : undefined })
  if (room) crumbs.push({ label: nm(room.name) })

  return (
    <header className="topbar">
      {s.view !== (MULTI ? 'site' : 'building') && (
        <button className="back" onClick={s.back} aria-label={t('back')}>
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
            {t(k)}
          </span>
        ))}
      </div>
      <div className="lang">
        {(['mn', 'en'] as const).map((l) => (
          <button key={l} className={s.lang === l ? 'on' : ''} onClick={() => s.setLang(l)}>
            {l.toUpperCase()}
          </button>
        ))}
      </div>
    </header>
  )
}
