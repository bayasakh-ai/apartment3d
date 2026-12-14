// Sample buildings and the sample хотхон, expressed in the generic plan model.
import { buildUnitBoxes } from '../geometry/walls'
import type { BuildingSpec, ComplexSpec, Plan, PlanRoom, R } from '../plan/types'
import type { Placement, UnitType } from './types'
import { UNIT_TYPES } from './unitTypes'

const WALL_H = 2.8
const WALL_T = 0.15

function place(p: Placement, t: UnitType) {
  return (lx: number, ly: number): [number, number] =>
    p.rot === 0 ? [p.x + lx, p.y + ly] : [p.x + t.width - lx, p.y + t.depth - ly]
}
function rectOf(f: (x: number, y: number) => [number, number], x0: number, y0: number, x1: number, y1: number): R {
  const [ax, ay] = f(x0, y0)
  const [bx, by] = f(x1, y1)
  return { x0: Math.min(ax, bx), y0: Math.min(ay, by), x1: Math.max(ax, bx), y1: Math.max(ay, by) }
}

/** A section plan: units on both sides of a 2 m corridor at y 6–8, plus lift/stair cores. */
function planFromPlacements(placements: Placement[], width: number, cores: R[]): Plan {
  const plan: Plan = { walls: [], windows: [], solids: [...cores], rooms: [], units: [], furniture: [] }
  for (const p of placements) {
    const t = UNIT_TYPES[p.typeId]
    const f = place(p, t)
    plan.units.push({ slot: p.slot, name: t.name.split(' · ')[0] })
    for (const b of buildUnitBoxes(t, WALL_H)) {
      const r = rectOf(f, b.x - b.sx / 2, b.y - b.sy / 2, b.x + b.sx / 2, b.y + b.sy / 2)
      if (b.kind === 'glass') {
        const axis = r.x1 - r.x0 >= r.y1 - r.y0 ? 'h' : 'v'
        if (axis === 'h') {
          const c = (r.y0 + r.y1) / 2
          plan.windows.push({ ...r, y0: c - WALL_T / 2, y1: c + WALL_T / 2, axis })
        } else {
          const c = (r.x0 + r.x1) / 2
          plan.windows.push({ ...r, x0: c - WALL_T / 2, x1: c + WALL_T / 2, axis })
        }
      } else if (b.z - b.sz / 2 < 1e-6 && b.sz >= WALL_H - 1e-6) {
        plan.walls.push(r) // full-height pieces only; sills, heads and door headers are generated
      }
    }
    for (const room of t.plan) {
      const r = rectOf(f, room.x, room.y, room.x + room.w, room.y + room.d)
      plan.rooms.push({ id: `${p.slot}-${room.id}`, name: room.name, kind: room.kind, rects: [r], area: room.w * room.d, cx: (r.x0 + r.x1) / 2, cy: (r.y0 + r.y1) / 2, unit: p.slot })
    }
    for (const fu of t.furniture) {
      const r = rectOf(f, fu.x, fu.y, fu.x + fu.w, fu.y + fu.d)
      const cx = fu.x + fu.w / 2
      const cy = fu.y + fu.d / 2
      const room = t.plan.find((q) => cx >= q.x && cx <= q.x + q.w && cy >= q.y && cy <= q.y + q.d)
      plan.furniture.push({ ...r, kind: fu.kind, h: fu.h, room: `${p.slot}-${room?.id ?? ''}` })
    }
  }
  const corridor: PlanRoom = { id: 'corridor', name: 'Corridor', kind: 'corridor', rects: [{ x0: 0, y0: 6, x1: width, y1: 8 }], area: width * 2, cx: width / 2, cy: 7, unit: null }
  plan.rooms.push(corridor)
  plan.walls.push({ x0: -WALL_T / 2, y0: 6, x1: WALL_T / 2, y1: 8 }, { x0: width - WALL_T / 2, y0: 6, x1: width + WALL_T / 2, y1: 8 })
  return plan
}

/** 28 × 14 m block: 5 apartments per floor. */
export const LONG_PLAN = planFromPlacements(
  [
    { slot: '01', typeId: 'A', x: 0, y: 0, rot: 0 },
    { slot: '02', typeId: 'B', x: 8, y: 0, rot: 0 },
    { slot: '03', typeId: 'A', x: 20, y: 0, rot: 0 },
    { slot: '04', typeId: 'B', x: 0, y: 8, rot: 180 },
    { slot: '05', typeId: 'B', x: 16, y: 8, rot: 180 },
  ],
  28,
  [{ x0: 12, y0: 8, x1: 16, y1: 14 }],
)

/** 16 × 14 m section: 3 apartments per floor around a lift core. */
export const SECTION_PLAN = planFromPlacements(
  [
    { slot: '01', typeId: 'A', x: 0, y: 0, rot: 0 },
    { slot: '02', typeId: 'A', x: 8, y: 0, rot: 0 },
    { slot: '03', typeId: 'B', x: 4, y: 8, rot: 180 },
  ],
  16,
  [{ x0: 0, y0: 8, x1: 4, y1: 14 }],
)

const shift = (r: R, dx: number, dy: number): R => ({ x0: r.x0 + dx, y0: r.y0 + dy, x1: r.x1 + dx, y1: r.y1 + dy })

/** Join sections into one building plan (stepped buildings); apartments are renumbered 01, 02, … */
export function mergePlans(parts: { plan: Plan; dx: number; dy: number }[]): Plan {
  const out: Plan = { walls: [], windows: [], solids: [], rooms: [], units: [], furniture: [] }
  let n = 0
  parts.forEach(({ plan, dx, dy }, si) => {
    const slotMap = new Map<string, string>()
    for (const u of plan.units) {
      const slot = String(++n).padStart(2, '0')
      slotMap.set(u.slot, slot)
      out.units.push({ ...u, slot })
    }
    const rid = (id: string) => `s${si}-${id}`
    out.walls.push(...plan.walls.map((r) => shift(r, dx, dy)))
    out.windows.push(...plan.windows.map((w) => ({ ...shift(w, dx, dy), axis: w.axis })))
    out.solids.push(...plan.solids.map((r) => shift(r, dx, dy)))
    out.rooms.push(
      ...plan.rooms.map((r) => ({
        ...r,
        id: rid(r.id),
        rects: r.rects.map((q) => shift(q, dx, dy)),
        cx: r.cx + dx,
        cy: r.cy + dy,
        unit: r.unit ? slotMap.get(r.unit) ?? null : null,
      })),
    )
    out.furniture.push(...plan.furniture.map((f) => ({ ...shift(f, dx, dy), kind: f.kind, h: f.h, room: rid(f.room) })))
  })
  return out
}

const base = {
  address: 'Ulaanbaatar · sample data',
  groundIsLobby: true,
  floorHeight: 3,
  wallHeight: WALL_H,
  basePricePerM2: 4_500_000,
  northAngle: 0,
  facade: { style: 'metal' as const, color: '#b5653c' },
}

/** Single sample building (kept for the importer and older links). */
export const SAMPLE_SPEC: BuildingSpec = { ...base, name: 'Sample Residence', floors: 12, northAngle: 180, plan: LONG_PLAN }

// ---------- the sample хотхон (from the site scheme: 6 buildings around courtyard 7) ----------
// Stepped buildings = two 16 × 14 m sections offset by 6.9 m. Site units are metres, y down.
const OFF = 6.9
const stepped = (dir: 'down-left' | 'down-right' | 'up-left' | 'up-right') => {
  const dx = dir.endsWith('left') ? -16 : 16
  const dy = dir.startsWith('down') ? OFF : -OFF
  // the second section is placed relative to the first; normalise so the plan starts at 0,0
  const parts = [
    { plan: SECTION_PLAN, dx: 0, dy: 0 },
    { plan: SECTION_PLAN, dx, dy },
  ]
  const minX = Math.min(0, dx)
  const minY = Math.min(0, dy)
  return { plan: mergePlans(parts.map((p) => ({ ...p, dx: p.dx - minX, dy: p.dy - minY }))), minX, minY }
}
function steppedBuilding(id: string, x: number, y: number, dir: Parameters<typeof stepped>[0], floors: number) {
  const s = stepped(dir)
  return { id, label: id, x: x + s.minX, y: y + s.minY, spec: { ...base, name: `${id}`, floors, plan: s.plan } }
}

export const SAMPLE_COMPLEX: ComplexSpec = {
  name: 'Жишээ хотхон',
  address: 'Ulaanbaatar · sample data',
  northAngle: 0,
  buildings: [
    steppedBuilding('1', 72.9, 64.0, 'up-right', 12),
    steppedBuilding('2', 22.6, 64.0, 'up-left', 12),
    steppedBuilding('3', 22.6, 19.0, 'down-left', 12),
    steppedBuilding('4', 72.9, 19.0, 'down-right', 12),
    { id: '5', label: '5', x: 41.7, y: 64.0, spec: { ...base, name: '5', floors: 9, plan: LONG_PLAN } },
    { id: '6', label: '6', x: 41.7, y: 19.0, spec: { ...base, name: '6', floors: 9, plan: LONG_PLAN } },
  ],
  // area 7: the shared courtyard (to be landscaped)
  courtyard: [
    { x0: 30.6, y0: 37.0, x1: 80.9, y1: 60.8 },
    { x0: 13.2, y0: 44.4, x1: 98.3, y1: 53.4 },
  ],
}
