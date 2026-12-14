// The original sample building, expressed in the generic plan model.
import { buildUnitBoxes } from '../geometry/walls'
import type { BuildingSpec, Plan, PlanRoom, R } from '../plan/types'
import type { Placement, UnitType } from './types'
import { UNIT_TYPES } from './unitTypes'

const PLACEMENTS: Placement[] = [
  { slot: '01', typeId: 'A', x: 0, y: 0, rot: 0 },
  { slot: '02', typeId: 'B', x: 8, y: 0, rot: 0 },
  { slot: '03', typeId: 'A', x: 20, y: 0, rot: 0 },
  { slot: '04', typeId: 'B', x: 0, y: 8, rot: 180 },
  { slot: '05', typeId: 'B', x: 16, y: 8, rot: 180 },
]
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

function samplePlan(): Plan {
  const plan: Plan = { walls: [], windows: [], solids: [{ x0: 12, y0: 8, x1: 16, y1: 14 }], rooms: [], units: [], furniture: [] }
  for (const p of PLACEMENTS) {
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
      plan.rooms.push({
        id: `${p.slot}-${room.id}`,
        name: room.name,
        kind: room.kind,
        rects: [r],
        area: room.w * room.d,
        cx: (r.x0 + r.x1) / 2,
        cy: (r.y0 + r.y1) / 2,
        unit: p.slot,
      })
    }
    for (const fu of t.furniture) {
      const r = rectOf(f, fu.x, fu.y, fu.x + fu.w, fu.y + fu.d)
      const cx = (fu.x + fu.w / 2)
      const cy = (fu.y + fu.d / 2)
      const room = t.plan.find((q) => cx >= q.x && cx <= q.x + q.w && cy >= q.y && cy <= q.y + q.d)
      plan.furniture.push({ ...r, kind: fu.kind, h: fu.h, room: `${p.slot}-${room?.id ?? ''}` })
    }
  }
  const corridor: PlanRoom = { id: 'corridor', name: 'Corridor', kind: 'corridor', rects: [{ x0: 0, y0: 6, x1: 28, y1: 8 }], area: 56, cx: 14, cy: 7, unit: null }
  plan.rooms.push(corridor)
  // outer walls of the corridor ends
  plan.walls.push({ x0: -WALL_T / 2, y0: 6, x1: WALL_T / 2, y1: 8 }, { x0: 28 - WALL_T / 2, y0: 6, x1: 28 + WALL_T / 2, y1: 8 })
  return plan
}

export const SAMPLE_SPEC: BuildingSpec = {
  name: 'Sample Residence',
  address: 'Ulaanbaatar · sample data',
  floors: 12,
  groundIsLobby: true,
  floorHeight: 3,
  wallHeight: WALL_H,
  basePricePerM2: 4_500_000,
  northAngle: 180, // sample windows on the top edge face south
  facade: { style: 'metal', color: '#b5653c' },
  plan: samplePlan(),
}
