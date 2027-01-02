import { NORTH_ANGLE, type BuildingData, type Unit } from '../data/building'
import { localName, type Lang } from '../i18n'
import type { R } from '../plan/types'

const UNIT_TINTS = ['#f3d9b1', '#cfe3f3', '#d7ecd2', '#ecd6ec', '#f6e7b0', '#cdeeee', '#f5d3d3', '#e3e3c8']

type Props = {
  b: BuildingData
  /** highlight one apartment (its rooms get names); others are drawn light */
  highlight?: Unit | null
  /** label every apartment with its unit number on this floor */
  floorUnits?: Unit[]
  interactive?: { selected: string; href: (u: Unit) => string }
  lang: Lang
  className?: string
}

const rect = (r: R, key: string | number, fill: string, stroke?: string) => (
  <rect key={key} x={r.x0} y={r.y0} width={r.x1 - r.x0} height={r.y1 - r.y0} fill={fill} stroke={stroke} strokeWidth={stroke ? 0.03 : 0} />
)

/** Clean 2D floor plan in metres (SVG), for brochures and the QR cards. */
export function PlanSvg({ b, highlight, floorUnits, interactive, lang, className }: Props) {
  const BOUNDS = b.bounds
  // the plan of the floor being shown (lower floors can differ from the typical one)
  const floor = highlight?.floor ?? floorUnits?.[0]?.floor
  const PLAN = floor ? b.planOf(floor) : b.plan
  const pad = 1.2
  const vb = `${BOUNDS.x0 - pad} ${BOUNDS.y0 - pad} ${BOUNDS.x1 - BOUNDS.x0 + pad * 2} ${BOUNDS.y1 - BOUNDS.y0 + pad * 2}`
  const slots = PLAN.units.map((u) => u.slot)
  const north = NORTH_ANGLE
  const size = Math.max(BOUNDS.x1 - BOUNDS.x0, BOUNDS.y1 - BOUNDS.y0)
  const fs = size / 55 // font size in metres, scales with the plan

  return (
    <svg className={className} viewBox={vb} xmlns="http://www.w3.org/2000/svg">
      <rect x={BOUNDS.x0 - pad} y={BOUNDS.y0 - pad} width={BOUNDS.x1 - BOUNDS.x0 + pad * 2} height={BOUNDS.y1 - BOUNDS.y0 + pad * 2} fill="#fff" />
      {PLAN.rooms.flatMap((room) => {
        let fill = '#f4f3f0'
        const unit = interactive && floorUnits?.find(u => u.slot === room.unit)
        if (unit && interactive) fill = unit.id === interactive.selected ? '#ecb48d' : unit.status === 'available' ? '#d5e2da' : unit.status === 'reserved' ? '#ecddae' : '#c9c4bc'
        else if (highlight) fill = room.unit === highlight.slot ? '#f1d6a6' : room.unit ? '#ebeae6' : '#f6f5f2'
        else if (room.unit) fill = UNIT_TINTS[slots.indexOf(room.unit) % UNIT_TINTS.length]
        const shapes = room.rects.map((q, i) => rect(q, `${room.id}-${i}`, fill))
        return interactive && unit ? <a key={room.id} href={interactive.href(unit)} tabIndex={-1} aria-hidden="true">{shapes}</a> : shapes
      })}
      {PLAN.walls.map((w, i) => rect(w, `w${i}`, '#23272b'))}
      {PLAN.solids.map((w, i) => rect(w, `s${i}`, '#8d8a85'))}
      {PLAN.windows.map((w, i) => rect(w, `g${i}`, '#cfe8f7', '#3b8fd0'))}

      {highlight &&
        highlight.rooms.map((r) => {
          const name = localName(r.name, lang)
          const main = [...r.rects].sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0))[0]
          const width = main ? main.x1 - main.x0 : 3
          // shrink the label to fit narrow rooms (≈0.58 em per character)
          const f1 = Math.min(fs, (width * 0.9) / Math.max(4, name.length * 0.58))
          return (
            <g key={r.id} fontFamily="Inter, system-ui, sans-serif" textAnchor="middle">
              <text x={r.cx} y={r.cy} fontSize={f1} fontWeight={700} fill="#222">
                {name}
              </text>
              <text x={r.cx} y={r.cy + f1 * 1.3} fontSize={f1 * 0.85} fill="#555">
                {r.area.toFixed(1)} м²
              </text>
            </g>
          )
        })}
      {interactive && floorUnits?.map(u => (
        <a href={interactive.href(u)} key={u.id} aria-label={u.id} className="ex-dot">
          <circle cx={u.cx} cy={u.cy} r={size/21} fill={u.id===interactive.selected ? '#94452a' : u.status==='available' ? '#375b50' : '#605b54'}/>
          <text x={u.cx} y={u.cy} dy=".34em" textAnchor="middle" fontSize={size/27} fontWeight="bold" fill="white">{u.id}</text>
        </a>
      ))}
      {!interactive && floorUnits?.map((u) => (
        <g key={u.id} fontFamily="Inter, system-ui, sans-serif" textAnchor="middle">
          <text x={u.cx} y={u.cy} fontSize={fs * 1.5} fontWeight={800} fill="#222">
            {u.id}
          </text>
          <text x={u.cx} y={u.cy + fs * 1.5} fontSize={fs} fill="#444">
            {u.roomCount} {lang === 'mn' ? 'өрөө' : 'room'} · {u.area} м²
          </text>
        </g>
      ))}

      {/* north arrow */}
      <g transform={`translate(${BOUNDS.x1 + pad * 0.1 - fs * 1.6} ${BOUNDS.y0 - pad * 0.1 + fs * 2.2}) rotate(${north})`}>
        <path d={`M0 ${-fs * 1.6} L${fs * 0.7} ${fs * 0.8} L0 ${fs * 0.3} L${-fs * 0.7} ${fs * 0.8} Z`} fill="#23272b" />
        <text y={-fs * 1.9} fontSize={fs} textAnchor="middle" fontWeight={700} fill="#23272b" fontFamily="Inter, system-ui, sans-serif">
          N
        </text>
      </g>
    </svg>
  )
}
