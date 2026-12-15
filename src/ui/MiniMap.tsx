import { BUILDINGS, COMPLEX, MULTI, NORTH_ANGLE, SITE } from '../data/building'
import GROUND from '../data/real/site_ground.json'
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
        <defs>
          <clipPath id="mm-site">
            <rect x={SITE.x0 - pad} y={SITE.y0 - pad} width={w} height={h} rx={3} />
          </clipPath>
        </defs>
        <image href="/img/site-ground.jpg" x={GROUND.x0} y={GROUND.y0} width={GROUND.x1 - GROUND.x0} height={GROUND.y1 - GROUND.y0} preserveAspectRatio="none" clipPath="url(#mm-site)" />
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
                {b.spec.use === 'service' ? '🛍' : b.spec.use === 'daycare' ? '🧸' : cb.label}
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
