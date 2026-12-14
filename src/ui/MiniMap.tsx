import { BUILDINGS, COMPLEX, MULTI, NORTH_ANGLE, SITE } from '../data/building'
import { useT } from '../i18n'
import { useStore } from '../store'

/** Small site plan of the хотхон: tap a building to jump to it. */
export function MiniMap() {
  const t = useT()
  const active = useStore((s) => s.buildingId)
  const view = useStore((s) => s.view)
  const hover = useStore((s) => s.hoverBuilding)
  const { goBuilding, setHoverBuilding } = useStore.getState()
  if (!MULTI || view === 'site') return null

  const pad = 4
  const w = SITE.x1 - SITE.x0 + pad * 2
  const h = SITE.y1 - SITE.y0 + pad * 2
  const fs = Math.max(w, h) / 14

  return (
    <div className="minimap" aria-label={t('complexTitle')}>
      <svg viewBox={`${SITE.x0 - pad} ${SITE.y0 - pad} ${w} ${h}`}>
        {(COMPLEX.courtyard ?? []).map((r, i) => (
          <rect key={i} x={r.x0} y={r.y0} width={r.x1 - r.x0} height={r.y1 - r.y0} fill="#5f7d4a" opacity={0.7} />
        ))}
        {COMPLEX.courtyard && (
          <text x={(COMPLEX.courtyard[0].x0 + COMPLEX.courtyard[0].x1) / 2} y={(COMPLEX.courtyard[0].y0 + COMPLEX.courtyard[0].y1) / 2 + fs * 0.35} fontSize={fs} textAnchor="middle" fill="#dfe8d6">
            7
          </text>
        )}
        {COMPLEX.buildings.map((cb) => {
          const b = BUILDINGS.find((x) => x.id === cb.id)!
          const on = cb.id === active
          const hv = hover === cb.id
          const fill = on ? '#e8d2a6' : hv ? '#3fb27f' : '#8a8f98'
          const rects = [...b.plan.rooms.flatMap((r) => r.rects), ...b.plan.walls, ...b.plan.solids]
          const cx = (b.bounds.x0 + b.bounds.x1) / 2 + cb.x
          const cy = (b.bounds.y0 + b.bounds.y1) / 2 + cb.y
          return (
            <g
              key={cb.id}
              className="mm-building"
              onClick={() => goBuilding(cb.id)}
              onMouseEnter={() => setHoverBuilding(cb.id)}
              onMouseLeave={() => setHoverBuilding(null)}
            >
              {rects.map((r, i) => (
                <rect key={i} x={r.x0 + cb.x} y={r.y0 + cb.y} width={r.x1 - r.x0} height={r.y1 - r.y0} fill={fill} />
              ))}
              <text x={cx} y={cy + fs * 0.35} fontSize={fs} textAnchor="middle" fontWeight={800} fill={on ? '#1b1a17' : '#fff'}>
                {cb.label}
              </text>
            </g>
          )
        })}
        <g transform={`translate(${SITE.x1 - fs * 0.4} ${SITE.y0 + fs * 0.6}) rotate(${NORTH_ANGLE})`}>
          <path d={`M0 ${-fs * 0.9} L${fs * 0.4} ${fs * 0.5} L0 ${fs * 0.2} L${-fs * 0.4} ${fs * 0.5} Z`} fill="#e8d2a6" />
        </g>
      </svg>
    </div>
  )
}
